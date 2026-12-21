const Blog = require("../models/blog.model");
const Like = require("../models/like.model");
const ApiError = require("../utils/ApiError");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");

// Read anonymous browser/user identifier from header, body, or query
const extractVisitorId = (req) => {
  const raw =
    req.headers["x-visitor-id"] ||
    (req.body && req.body.visitorId) ||
    req.query.visitorId ||
    "";

  return typeof raw === "string" ? raw.trim() : "";
};

// GET /api/blogs/:id/likes
const getLikeInfo = asyncHandler(async (req, res) => {
  const blogId = req.params.id;
  const visitorId = extractVisitorId(req);

  const blogExists = await Blog.exists({ _id: blogId });
  if (!blogExists) {
    throw new ApiError(404, "Blog not found.");
  }

  const [likeCount, existingLike] = await Promise.all([
    Like.countDocuments({ blog: blogId }),
    visitorId
      ? Like.exists({ blog: blogId, visitorId })
      : Promise.resolve(null),
  ]);

  res.status(200).json(
    new ApiResponse(
      200,
      {
        likeCount,
        liked: Boolean(existingLike),
      },
      "Like info fetched successfully."
    )
  );
});

// POST /api/blogs/:id/like
const likeBlog = asyncHandler(async (req, res) => {
  const blogId = req.params.id;
  const visitorId = extractVisitorId(req);

  if (!visitorId || visitorId.length < 4 || visitorId.length > 120) {
    throw new ApiError(
      400,
      "A valid visitor identifier (x-visitor-id header) is required to like a blog."
    );
  }

  const blogExists = await Blog.exists({ _id: blogId });
  if (!blogExists) {
    throw new ApiError(404, "Blog not found.");
  }

  try {
    await Like.create({ blog: blogId, visitorId });
  } catch (error) {
    // Unique compound index (blog + visitorId) blocked a duplicate like
    if (error.code === 11000) {
      const likeCount = await Like.countDocuments({ blog: blogId });
      return res.status(409).json({
        success: false,
        message: "You have already liked this blog.",
        data: { likeCount, liked: true },
      });
    }
    throw error;
  }

  const likeCount = await Like.countDocuments({ blog: blogId });

  res.status(201).json(
    new ApiResponse(
      201,
      { likeCount, liked: true },
      "Blog liked successfully."
    )
  );
});

// DELETE /api/blogs/:id/like
const unlikeBlog = asyncHandler(async (req, res) => {
  const blogId = req.params.id;
  const visitorId = extractVisitorId(req);

  if (!visitorId) {
    throw new ApiError(
      400,
      "A visitor identifier (x-visitor-id header) is required to unlike a blog."
    );
  }

  const blogExists = await Blog.exists({ _id: blogId });
  if (!blogExists) {
    throw new ApiError(404, "Blog not found.");
  }

  await Like.findOneAndDelete({ blog: blogId, visitorId });
  const likeCount = await Like.countDocuments({ blog: blogId });

  res.status(200).json(
    new ApiResponse(
      200,
      { likeCount, liked: false },
      "Blog unliked successfully."
    )
  );
});

module.exports = {
  getLikeInfo,
  likeBlog,
  unlikeBlog,
};
