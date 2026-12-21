const Blog = require("../models/blog.model");
const Like = require("../models/like.model");
const Comment = require("../models/comment.model");
const ApiError = require("../utils/ApiError");
const { sanitizeBlogHtml, stripHtmlTags } = require("../utils/sanitizeHtml");
const {
  uploadMultipleToCloudinary,
  deleteMultipleFromCloudinary,
  detectMediaTypeFromUrl,
} = require("./media.service");

// Escape regex special characters so user search text cannot break MongoDB queries
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Safely parse JSON array sent inside multipart FormData
const parseJsonArray = (raw) => {
  if (!raw) return null;
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
  return null;
};

// Normalize embedded rich-text media items
const normalizeEmbeddedMedia = (raw) => {
  const list = parseJsonArray(raw) || [];
  return list
    .filter((item) => item && typeof item.url === "string" && item.url.trim())
    .map((item) => ({
      url: item.url.trim(),
      publicId: typeof item.publicId === "string" ? item.publicId.trim() : "",
      mediaType: ["image", "gif", "video"].includes(item.mediaType)
        ? item.mediaType
        : "image",
    }));
};

// Normalize external media items added by URL
const normalizeExternalMedia = (raw) => {
  const list = parseJsonArray(raw) || [];
  return list
    .map((item) => {
      const url =
        typeof item === "string" ? item.trim() : (item?.mediaUrl || "").trim();
      if (!url) return null;

      const requestedType =
        typeof item === "object" && item?.mediaType
          ? String(item.mediaType).toLowerCase()
          : "auto";

      const resolvedType =
        requestedType === "auto" ||
        !["image", "gif", "video", "external"].includes(requestedType)
          ? detectMediaTypeFromUrl(url)
          : requestedType;

      return {
        mediaUrl: url,
        mediaType: resolvedType,
        publicId: "",
        originalName:
          typeof item === "object" && item?.originalName
            ? String(item.originalName).trim()
            : "",
      };
    })
    .filter(Boolean);
};

// Normalize kept existing media items sent during edit
const normalizeExistingMedia = (raw) => {
  const list = parseJsonArray(raw);
  if (list === null) return null;

  return list
    .filter((item) => item && typeof item.mediaUrl === "string" && item.mediaUrl.trim())
    .map((item) => ({
      mediaUrl: item.mediaUrl.trim(),
      mediaType: ["image", "gif", "video", "external"].includes(item.mediaType)
        ? item.mediaType
        : detectMediaTypeFromUrl(item.mediaUrl),
      publicId: typeof item.publicId === "string" ? item.publicId.trim() : "",
      originalName:
        typeof item.originalName === "string" ? item.originalName.trim() : "",
    }));
};

// Arrange existing, uploaded files, and external URLs in admin-selected order
const mergeOrderedMedia = ({ existing = [], uploaded = [], external = [], orderRaw }) => {
  const order = parseJsonArray(orderRaw);

  if (!order || order.length === 0) {
    return [...existing, ...uploaded, ...external];
  }

  const buckets = { existing, file: uploaded, external };
  const merged = [];
  const used = new Set();

  for (const entry of order) {
    if (!entry || !buckets[entry.kind]) continue;
    const idx = Number(entry.index);
    const key = `${entry.kind}:${idx}`;
    if (Number.isInteger(idx) && buckets[entry.kind][idx] && !used.has(key)) {
      merged.push(buckets[entry.kind][idx]);
      used.add(key);
    }
  }

  // Append any items omitted from mediaOrder so nothing is silently lost
  for (const kind of ["existing", "file", "external"]) {
    buckets[kind].forEach((item, idx) => {
      if (!used.has(`${kind}:${idx}`)) {
        merged.push(item);
      }
    });
  }

  return merged;
};

// Keep legacy top-level fields synced to the first media item (thumbnail)
const syncLegacyMediaFields = (mediaArray = []) => {
  if (mediaArray.length === 0) {
    return { mediaUrl: "", mediaPublicId: "", mediaType: "none" };
  }
  const first = mediaArray[0];
  return {
    mediaUrl: first.mediaUrl,
    mediaPublicId: first.publicId || "",
    mediaType: first.mediaType || "image",
  };
};

// Backward-compatibility helper: ensures old single-media docs expose media[]
const normalizeBlogMedia = (blog) => {
  if (!blog) return blog;
  const plain = typeof blog.toObject === "function" ? blog.toObject() : { ...blog };

  const hasMediaArray = Array.isArray(plain.media) && plain.media.length > 0;
  if (!hasMediaArray && plain.mediaUrl) {
    plain.media = [
      {
        mediaUrl: plain.mediaUrl,
        mediaType: plain.mediaType && plain.mediaType !== "none" ? plain.mediaType : "image",
        publicId: plain.mediaPublicId || "",
        originalName: "",
      },
    ];
  } else if (!Array.isArray(plain.media)) {
    plain.media = [];
  }

  // Ensure top-level mediaUrl mirrors first item if missing
  if (!plain.mediaUrl && plain.media.length > 0) {
    plain.mediaUrl = plain.media[0].mediaUrl;
    plain.mediaType = plain.media[0].mediaType;
  }

  return plain;
};

// Derive short plain-text description for cards & legacy API compatibility
const buildDescription = ({ description, subtitle, content }) => {
  if (typeof description === "string" && description.trim()) {
    return description.trim();
  }
  if (typeof subtitle === "string" && subtitle.trim()) {
    return subtitle.trim();
  }
  const plain = stripHtmlTags(content || "");
  return plain.length > 300 ? `${plain.slice(0, 300).trim()}...` : plain;
};

// Fetch like and comment counts for a list of blog IDs
const attachInteractionCounts = async (blogs) => {
  if (!blogs.length) return [];

  const blogIds = blogs.map((blog) => blog._id);

  const [likeAgg, commentAgg] = await Promise.all([
    Like.aggregate([
      { $match: { blog: { $in: blogIds } } },
      { $group: { _id: "$blog", count: { $sum: 1 } } },
    ]),
    Comment.aggregate([
      { $match: { blog: { $in: blogIds } } },
      { $group: { _id: "$blog", count: { $sum: 1 } } },
    ]),
  ]);

  const likeMap = new Map(likeAgg.map((item) => [String(item._id), item.count]));
  const commentMap = new Map(
    commentAgg.map((item) => [String(item._id), item.count])
  );

  return blogs.map((blog) => ({
    ...normalizeBlogMedia(blog),
    likeCount: likeMap.get(String(blog._id)) || 0,
    commentCount: commentMap.get(String(blog._id)) || 0,
  }));
};

const createBlog = async ({
  title,
  subtitle = "",
  description = "",
  content = "",
  status = "draft",
  mediaUrl = "",
  mediaType = "",
  externalMedia = null,
  mediaOrder = null,
  embeddedMedia = [],
  files = [],
  adminId,
}) => {
  const uploadedItems = await uploadMultipleToCloudinary(files);

  // Build external media items (supports both new externalMedia[] and legacy mediaUrl)
  const externalItems = normalizeExternalMedia(externalMedia);
  if (externalItems.length === 0 && mediaUrl && mediaUrl.trim()) {
    externalItems.push({
      mediaUrl: mediaUrl.trim(),
      mediaType:
        mediaType && mediaType !== "none"
          ? mediaType
          : detectMediaTypeFromUrl(mediaUrl.trim()),
      publicId: "",
      originalName: "",
    });
  }

  const finalMedia = mergeOrderedMedia({
    existing: [],
    uploaded: uploadedItems.map((item) => ({
      mediaUrl: item.mediaUrl,
      mediaType: item.mediaType,
      publicId: item.publicId,
      originalName: item.originalName,
    })),
    external: externalItems,
    orderRaw: mediaOrder,
  });

  const legacyFields = syncLegacyMediaFields(finalMedia);
  const sanitizedContent = sanitizeBlogHtml(content);
  const finalStatus = status === "published" ? "published" : "draft";
  const finalDescription = buildDescription({
    description,
    subtitle,
    content: sanitizedContent,
  });

  try {
    const blog = await Blog.create({
      title: title.trim(),
      subtitle: typeof subtitle === "string" ? subtitle.trim() : "",
      description: finalDescription,
      content: sanitizedContent,
      media: finalMedia,
      ...legacyFields,
      embeddedMedia: normalizeEmbeddedMedia(embeddedMedia),
      status: finalStatus,
      publishedAt: finalStatus === "published" ? new Date() : null,
      admin: adminId,
    });

    await blog.populate("admin", "name email");
    return normalizeBlogMedia(blog);
  } catch (dbError) {
    // Roll back uploaded Cloudinary assets so DB failures don't leave orphaned files
    if (uploadedItems.length > 0) {
      await deleteMultipleFromCloudinary(uploadedItems);
    }
    throw dbError;
  }
};

const queryBlogs = async ({
  page = 1,
  limit = 6,
  search = "",
  sort = "newest",
  statusFilter = null,
}) => {
  const safePage = Math.max(parseInt(page, 10) || 1, 1);
  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 6, 1), 100);
  const skip = (safePage - 1) * safeLimit;

  const filter = {};
  if (statusFilter === "published") {
    filter.status = { $ne: "draft" };
  } else if (statusFilter === "draft") {
    filter.status = "draft";
  }

  if (search && search.trim()) {
    filter.title = { $regex: escapeRegex(search.trim()), $options: "i" };
  }

  let sortOption = { createdAt: -1 };
  if (sort === "oldest") {
    sortOption = { createdAt: 1 };
  } else if (sort === "title") {
    sortOption = { title: 1 };
  } else if (statusFilter === "published") {
    sortOption = { publishedAt: -1, createdAt: -1 };
  }

  const [rawBlogs, totalBlogs] = await Promise.all([
    Blog.find(filter)
      .populate("admin", "name")
      .sort(sortOption)
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Blog.countDocuments(filter),
  ]);

  const blogs = await attachInteractionCounts(rawBlogs);
  const totalPages = Math.max(Math.ceil(totalBlogs / safeLimit), 1);

  return {
    blogs,
    pagination: {
      currentPage: safePage,
      limit: safeLimit,
      totalBlogs,
      totalPages,
      hasNextPage: safePage < totalPages,
      hasPrevPage: safePage > 1,
    },
  };
};

// Public listing: only published blogs (and legacy blogs without status field)
const getAllBlogs = (params) =>
  queryBlogs({ ...params, statusFilter: "published" });

// Admin listing: shows both drafts and published blogs
const getAdminBlogs = (params) => {
  const requested = params.status;
  const statusFilter =
    requested === "draft" || requested === "published" ? requested : null;
  return queryBlogs({ ...params, statusFilter });
};

const getBlogById = async (blogId, visitorId = "", isAdmin = false) => {
  const blog = await Blog.findById(blogId).populate("admin", "name").lean();

  if (!blog) {
    throw new ApiError(404, "Blog not found.");
  }

  if (blog.status === "draft" && !isAdmin) {
    throw new ApiError(404, "Blog not found.");
  }

  const [likeCount, commentCount, existingLike] = await Promise.all([
    Like.countDocuments({ blog: blogId }),
    Comment.countDocuments({ blog: blogId }),
    visitorId
      ? Like.exists({ blog: blogId, visitorId: visitorId.trim() })
      : Promise.resolve(null),
  ]);

  return {
    ...normalizeBlogMedia(blog),
    likeCount,
    commentCount,
    liked: Boolean(existingLike),
  };
};

const updateBlog = async (blogId, payload, files = []) => {
  const blog = await Blog.findById(blogId);

  if (!blog) {
    throw new ApiError(404, "Blog not found.");
  }

  // Snapshot all previously saved Cloudinary media for cleanup diff
  const previousNormalized = normalizeBlogMedia(blog);
  const previousMedia = previousNormalized.media || [];

  if (payload.title !== undefined) {
    blog.title = payload.title.trim();
  }

  if (payload.subtitle !== undefined) {
    blog.subtitle =
      typeof payload.subtitle === "string" ? payload.subtitle.trim() : "";
  }

  if (payload.content !== undefined) {
    blog.content = sanitizeBlogHtml(payload.content);
  }

  if (
    payload.description !== undefined ||
    payload.content !== undefined ||
    payload.subtitle !== undefined
  ) {
    blog.description = buildDescription({
      description:
        payload.description !== undefined ? payload.description : blog.description,
      subtitle: blog.subtitle,
      content: blog.content,
    });
  }

  if (payload.embeddedMedia !== undefined) {
    blog.embeddedMedia = normalizeEmbeddedMedia(payload.embeddedMedia);
  }

  if (payload.status === "published" || payload.status === "draft") {
    const wasDraft = blog.status === "draft";
    blog.status = payload.status;

    if (payload.status === "published") {
      const textLen = Math.max(
        stripHtmlTags(blog.content || "").length,
        (blog.description || "").trim().length
      );
      if (textLen < 10) {
        throw new ApiError(
          400,
          "Blog content must be at least 10 characters before publishing."
        );
      }

      if (wasDraft || !blog.publishedAt) {
        blog.publishedAt = new Date();
      }
    }
  }

  const uploadedItems = await uploadMultipleToCloudinary(files);
  const formattedUploads = uploadedItems.map((item) => ({
    mediaUrl: item.mediaUrl,
    mediaType: item.mediaType,
    publicId: item.publicId,
    originalName: item.originalName,
  }));

  const hasMultiMediaPayload =
    payload.existingMedia !== undefined ||
    payload.externalMedia !== undefined ||
    payload.mediaOrder !== undefined ||
    formattedUploads.length > 0;

  let nextMedia = previousMedia;

  if (hasMultiMediaPayload) {
    const keptExisting =
      payload.existingMedia !== undefined
        ? normalizeExistingMedia(payload.existingMedia) || []
        : previousMedia;

    const newExternal = normalizeExternalMedia(payload.externalMedia);

    nextMedia = mergeOrderedMedia({
      existing: keptExisting,
      uploaded: formattedUploads,
      external: newExternal,
      orderRaw: payload.mediaOrder,
    });
  } else if (payload.removeMedia === "true" || payload.removeMedia === true) {
    nextMedia = [];
  } else if (payload.mediaUrl !== undefined) {
    // Legacy single-URL update compatibility
    const nextUrl = payload.mediaUrl.trim();
    nextMedia = nextUrl
      ? [
          {
            mediaUrl: nextUrl,
            mediaType:
              payload.mediaType && payload.mediaType !== "none"
                ? payload.mediaType
                : detectMediaTypeFromUrl(nextUrl),
            publicId: "",
            originalName: "",
          },
        ]
      : [];
  }

  blog.media = nextMedia;
  const legacyFields = syncLegacyMediaFields(nextMedia);
  blog.mediaUrl = legacyFields.mediaUrl;
  blog.mediaPublicId = legacyFields.mediaPublicId;
  blog.mediaType = legacyFields.mediaType;

  try {
    await blog.save();
  } catch (dbError) {
    // Roll back newly uploaded Cloudinary assets if DB save fails
    if (uploadedItems.length > 0) {
      await deleteMultipleFromCloudinary(uploadedItems);
    }
    throw dbError;
  }

  // Delete Cloudinary assets that were removed by the admin during this edit
  const keptPublicIds = new Set(
    nextMedia.map((item) => item.publicId).filter(Boolean)
  );
  const removedAssets = previousMedia.filter(
    (item) => item.publicId && !keptPublicIds.has(item.publicId)
  );
  if (removedAssets.length > 0) {
    await deleteMultipleFromCloudinary(removedAssets);
  }

  await blog.populate("admin", "name email");
  return normalizeBlogMedia(blog);
};

const publishBlog = async (blogId) => {
  const blog = await Blog.findById(blogId);

  if (!blog) {
    throw new ApiError(404, "Blog not found.");
  }

  const textLen = Math.max(
    stripHtmlTags(blog.content || "").length,
    (blog.description || "").trim().length
  );
  if (textLen < 10) {
    throw new ApiError(
      400,
      "Blog content must be at least 10 characters before publishing."
    );
  }

  blog.status = "published";
  blog.publishedAt = blog.publishedAt || new Date();
  await blog.save();

  await blog.populate("admin", "name email");
  return normalizeBlogMedia(blog);
};

const deleteBlog = async (blogId) => {
  const blog = await Blog.findById(blogId);

  if (!blog) {
    throw new ApiError(404, "Blog not found.");
  }

  // Collect every Cloudinary publicId (media[], legacy mediaPublicId, and embeddedMedia[])
  const assetsToDelete = [];

  if (Array.isArray(blog.media)) {
    blog.media.forEach((item) => {
      if (item.publicId) {
        assetsToDelete.push({
          publicId: item.publicId,
          mediaType: item.mediaType,
        });
      }
    });
  }

  if (blog.mediaPublicId) {
    assetsToDelete.push({
      publicId: blog.mediaPublicId,
      mediaType: blog.mediaType,
    });
  }

  if (Array.isArray(blog.embeddedMedia)) {
    blog.embeddedMedia.forEach((item) => {
      if (item.publicId) {
        assetsToDelete.push({
          publicId: item.publicId,
          mediaType: item.mediaType,
        });
      }
    });
  }

  await deleteMultipleFromCloudinary(assetsToDelete);

  await Promise.all([
    Like.deleteMany({ blog: blogId }),
    Comment.deleteMany({ blog: blogId }),
    Blog.findByIdAndDelete(blogId),
  ]);

  return { deletedBlogId: blogId };
};

module.exports = {
  createBlog,
  getAllBlogs,
  getAdminBlogs,
  getBlogById,
  updateBlog,
  publishBlog,
  deleteBlog,
  normalizeBlogMedia,
};
