const multer = require("multer");
const ApiError = require("../utils/ApiError");

// Configurable upload limits (can be overridden via backend/.env)
const MAX_MEDIA_FILES = parseInt(process.env.MAX_MEDIA_FILES, 10) || 12;
const MAX_IMAGE_SIZE_MB = parseInt(process.env.MAX_IMAGE_SIZE_MB, 10) || 10;
const MAX_VIDEO_SIZE_MB = parseInt(process.env.MAX_VIDEO_SIZE_MB, 10) || 25;

// Allowed MIME types for images, GIFs, and videos
const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
];

// Use memory storage because Vercel serverless has a read-only filesystem
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new ApiError(
        400,
        `Invalid file type for "${file.originalname}". Only JPG, PNG, WEBP, GIF, MP4, WEBM, and MOV files are allowed.`
      ),
      false
    );
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_VIDEO_SIZE_MB * 1024 * 1024, // Per-file upper limit
    files: MAX_MEDIA_FILES,
  },
});

// Convert Multer errors into clear user-friendly ApiErrors
const handleMulterError = (err, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return next(
        new ApiError(
          400,
          `One of the files is too large. Maximum size is ${MAX_VIDEO_SIZE_MB} MB per video and ${MAX_IMAGE_SIZE_MB} MB per image/GIF.`
        )
      );
    }
    if (err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE") {
      return next(
        new ApiError(
          400,
          `Too many files uploaded. Maximum allowed is ${MAX_MEDIA_FILES} media files per blog request.`
        )
      );
    }
    return next(new ApiError(400, `Upload error: ${err.message}`));
  }
  return next(err);
};

// Single file upload middleware (used by inline rich-text editor uploads)
const uploadSingleMedia = (req, res, next) => {
  upload.single("media")(req, res, (err) => {
    if (err) return handleMulterError(err, next);
    next();
  });
};

// Multiple file upload middleware (used by blog create/update endpoints)
const uploadMultipleMedia = (req, res, next) => {
  upload.array("media", MAX_MEDIA_FILES)(req, res, (err) => {
    if (err) return handleMulterError(err, next);
    next();
  });
};

module.exports = {
  uploadSingleMedia,
  uploadMultipleMedia,
  ALLOWED_MIME_TYPES,
  MAX_MEDIA_FILES,
  MAX_IMAGE_SIZE_MB,
  MAX_VIDEO_SIZE_MB,
};
