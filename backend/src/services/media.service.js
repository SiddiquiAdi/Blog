const {
  cloudinary,
  configureCloudinary,
  isCloudinaryConfigured,
} = require("../config/cloudinary");
const ApiError = require("../utils/ApiError");

const MAX_IMAGE_SIZE_MB = parseInt(process.env.MAX_IMAGE_SIZE_MB, 10) || 10;
const MAX_VIDEO_SIZE_MB = parseInt(process.env.MAX_VIDEO_SIZE_MB, 10) || 25;

// Determine mediaType from uploaded file's MIME type
const detectMediaTypeFromMime = (mimetype = "") => {
  if (mimetype === "image/gif") return "gif";
  if (mimetype.startsWith("video/")) return "video";
  if (mimetype.startsWith("image/")) return "image";
  return "image";
};

// Determine mediaType from an external media URL
const detectMediaTypeFromUrl = (url = "") => {
  const lower = url.toLowerCase();
  const cleanUrl = lower.split("?")[0];

  if (cleanUrl.endsWith(".gif")) return "gif";
  if (
    cleanUrl.endsWith(".mp4") ||
    cleanUrl.endsWith(".webm") ||
    cleanUrl.endsWith(".mov") ||
    cleanUrl.endsWith(".ogg")
  ) {
    return "video";
  }
  if (
    cleanUrl.endsWith(".jpg") ||
    cleanUrl.endsWith(".jpeg") ||
    cleanUrl.endsWith(".png") ||
    cleanUrl.endsWith(".webp") ||
    cleanUrl.endsWith(".avif") ||
    cleanUrl.endsWith(".svg")
  ) {
    return "image";
  }

  // Known embeddable external video platforms (YouTube, Vimeo, etc.)
  if (
    lower.includes("youtube.com") ||
    lower.includes("youtu.be") ||
    lower.includes("vimeo.com")
  ) {
    return "external";
  }

  return "external";
};

// Convert raw Cloudinary errors into clear, safe user-facing ApiErrors
const formatCloudinaryError = (error) => {
  const status = error?.http_code || error?.error?.http_code || 500;
  const rawMessage = error?.message || error?.error?.message || "Unknown error";

  // Log exact technical details on backend only (never log API secrets!)
  console.error("Cloudinary upload error details:", {
    http_code: status,
    name: error?.name || "CloudinaryError",
    message: rawMessage,
  });

  if (
    status === 401 ||
    /api_secret mismatch|invalid signature|invalid api_key|must supply api_key|unknown api key/i.test(
      rawMessage
    )
  ) {
    return new ApiError(
      500,
      "Cloudinary authentication failed. Please verify CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in backend/.env."
    );
  }

  if (/invalid image file|unsupported/i.test(rawMessage)) {
    return new ApiError(
      400,
      "Unsupported or corrupted media file. Please upload a valid image, GIF, or video."
    );
  }

  if (/file size too large/i.test(rawMessage)) {
    return new ApiError(
      400,
      "File exceeds the maximum allowed size for Cloudinary upload."
    );
  }

  return new ApiError(
    500,
    "Failed to upload media to Cloudinary. Check the server terminal for details."
  );
};

// Upload a single Multer memory buffer directly to Cloudinary
const uploadToCloudinary = (file) => {
  if (!isCloudinaryConfigured() || !configureCloudinary()) {
    throw new ApiError(
      500,
      "Cloudinary is not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to backend/.env or use external media URLs."
    );
  }

  if (!file || !file.buffer || file.buffer.length === 0) {
    throw new ApiError(400, `Uploaded file "${file?.originalname || ""}" is empty or unreadable.`);
  }

  const detectedType = detectMediaTypeFromMime(file.mimetype);
  const resourceType = detectedType === "video" ? "video" : "image";

  const maxImageBytes = MAX_IMAGE_SIZE_MB * 1024 * 1024;
  const maxVideoBytes = MAX_VIDEO_SIZE_MB * 1024 * 1024;

  if (resourceType === "image" && file.size > maxImageBytes) {
    throw new ApiError(
      400,
      `"${file.originalname}" is too large. Images and GIFs must be ${MAX_IMAGE_SIZE_MB} MB or smaller.`
    );
  }

  if (resourceType === "video" && file.size > maxVideoBytes) {
    throw new ApiError(
      400,
      `"${file.originalname}" is too large. Videos must be ${MAX_VIDEO_SIZE_MB} MB or smaller.`
    );
  }

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: "mern-blog-platform",
        resource_type: resourceType,
      },
      (error, result) => {
        if (error) {
          return reject(formatCloudinaryError(error));
        }

        if (!result || !result.secure_url) {
          console.error("Cloudinary returned an empty upload result.");
          return reject(
            new ApiError(500, "Cloudinary did not return a valid media URL.")
          );
        }

        resolve({
          url: result.secure_url,
          mediaUrl: result.secure_url,
          publicId: result.public_id,
          mediaType: detectedType,
          originalName: file.originalname || "",
        });
      }
    );

    uploadStream.on("error", (streamError) => {
      reject(formatCloudinaryError(streamError));
    });

    uploadStream.end(file.buffer);
  });
};

// Upload multiple files; rolls back any successful uploads if one fails
const uploadMultipleToCloudinary = async (files = []) => {
  if (!Array.isArray(files) || files.length === 0) {
    return [];
  }

  const settled = await Promise.allSettled(
    files.map((file) => uploadToCloudinary(file))
  );

  const succeeded = [];
  let firstError = null;

  for (const result of settled) {
    if (result.status === "fulfilled") {
      succeeded.push(result.value);
    } else if (!firstError) {
      firstError = result.reason;
    }
  }

  // If ANY upload failed, clean up the ones that succeeded to avoid orphans
  if (firstError) {
    if (succeeded.length > 0) {
      await deleteMultipleFromCloudinary(succeeded);
    }
    throw firstError;
  }

  return succeeded;
};

// Delete a single media asset from Cloudinary
const deleteFromCloudinary = async (publicId, mediaType = "image") => {
  if (!publicId || !configureCloudinary()) {
    return;
  }

  const resourceType = mediaType === "video" ? "video" : "image";

  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
  } catch (error) {
    // Log warning without breaking blog update/delete flow
    console.warn(`Cloudinary cleanup failed for ${publicId}:`, error.message);
  }
};

// Delete multiple Cloudinary assets safely (deduplicated by publicId)
const deleteMultipleFromCloudinary = async (mediaItems = []) => {
  if (!Array.isArray(mediaItems) || mediaItems.length === 0) return;

  const seen = new Set();
  const uniqueItems = mediaItems.filter((item) => {
    const id = item?.publicId;
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });

  await Promise.all(
    uniqueItems.map((item) =>
      deleteFromCloudinary(item.publicId, item.mediaType || "image")
    )
  );
};

module.exports = {
  uploadToCloudinary,
  uploadMultipleToCloudinary,
  deleteFromCloudinary,
  deleteMultipleFromCloudinary,
  detectMediaTypeFromUrl,
};
