const blogService = require("../services/blog.service");
const { uploadToCloudinary } = require("../services/media.service");
const ApiError = require("../utils/ApiError");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");

// POST /api/blogs/media/upload (Admin only — inline rich-text editor upload)
const uploadInlineMedia = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, "Please select a media file to upload.");
  }

  const uploaded = await uploadToCloudinary(req.file);

  res
    .status(201)
    .json(new ApiResponse(201, uploaded, "Media uploaded successfully."));
});

// POST /api/blogs (Admin only — supports multiple files & external URLs)
const createBlog = asyncHandler(async (req, res) => {
  const files = Array.isArray(req.files)
    ? req.files
    : req.file
    ? [req.file]
    : [];

  const blog = await blogService.createBlog({
    title: req.body.title,
    subtitle: req.body.subtitle,
    description: req.body.description,
    content: req.body.content,
    status: req.body.status,
    mediaUrl: req.body.mediaUrl,
    mediaType: req.body.mediaType,
    externalMedia: req.body.externalMedia,
    mediaOrder: req.body.mediaOrder,
    embeddedMedia: req.body.embeddedMedia,
    files,
    adminId: req.admin._id,
  });

  res
    .status(201)
    .json(
      new ApiResponse(
        201,
        { blog },
        blog.status === "draft"
          ? "Draft saved successfully."
          : "Blog published successfully."
      )
    );
});

// GET /api/blogs (Public: published blogs only)
const getBlogs = asyncHandler(async (req, res) => {
  const result = await blogService.getAllBlogs({
    page: req.query.page,
    limit: req.query.limit,
    search: req.query.search,
    sort: req.query.sort,
  });

  res
    .status(200)
    .json(new ApiResponse(200, result, "Blogs fetched successfully."));
});

// GET /api/blogs/admin/all (Admin only: drafts + published)
const getAdminBlogs = asyncHandler(async (req, res) => {
  const result = await blogService.getAdminBlogs({
    page: req.query.page,
    limit: req.query.limit,
    search: req.query.search,
    sort: req.query.sort,
    status: req.query.status,
  });

  res
    .status(200)
    .json(new ApiResponse(200, result, "Admin blogs fetched successfully."));
});

// GET /api/blogs/:id (Public for published; Admin can preview drafts)
const getBlogById = asyncHandler(async (req, res) => {
  const visitorId =
    req.headers["x-visitor-id"] || req.query.visitorId || "";
  const isAdmin = Boolean(req.admin);
  const blog = await blogService.getBlogById(req.params.id, visitorId, isAdmin);

  res
    .status(200)
    .json(new ApiResponse(200, { blog }, "Blog fetched successfully."));
});

// PUT /api/blogs/:id (Admin only — supports adding, removing, reordering multiple media)
const updateBlog = asyncHandler(async (req, res) => {
  const files = Array.isArray(req.files)
    ? req.files
    : req.file
    ? [req.file]
    : [];

  const blog = await blogService.updateBlog(req.params.id, req.body, files);

  res
    .status(200)
    .json(new ApiResponse(200, { blog }, "Blog updated successfully."));
});

// PATCH /api/blogs/:id/publish (Admin only)
const publishBlog = asyncHandler(async (req, res) => {
  const blog = await blogService.publishBlog(req.params.id);

  res
    .status(200)
    .json(new ApiResponse(200, { blog }, "Blog published successfully."));
});

// DELETE /api/blogs/:id (Admin only)
const deleteBlog = asyncHandler(async (req, res) => {
  const result = await blogService.deleteBlog(req.params.id);

  res
    .status(200)
    .json(new ApiResponse(200, result, "Blog deleted successfully."));
});

module.exports = {
  uploadInlineMedia,
  createBlog,
  getBlogs,
  getAdminBlogs,
  getBlogById,
  updateBlog,
  publishBlog,
  deleteBlog,
};
