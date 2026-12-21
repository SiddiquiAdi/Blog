const Blog = require("../models/blog.model");
const Comment = require("../models/comment.model");
const ApiError = require("../utils/ApiError");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");

// GET /api/blogs/:id/comments
const getComments = asyncHandler(async (req, res) => {
  const blogId = req.params.id;

  const blogExists = await Blog.exists({ _id: blogId });
  if (!blogExists) {
    throw new ApiError(404, "Blog not found.");
  }

  const comments = await Comment.find({ blog: blogId })
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json(
    new ApiResponse(
      200,
      { comments, totalComments: comments.length },
      "Comments fetched successfully."
    )
  );
});

// POST /api/blogs/:id/comments
const addComment = asyncHandler(async (req, res) => {
  const blogId = req.params.id;

  const blogExists = await Blog.exists({ _id: blogId });
  if (!blogExists) {
    throw new ApiError(404, "Blog not found.");
  }

  const comment = await Comment.create({
    blog: blogId,
    name: req.body.name.trim(),
    content: req.body.content.trim(),
  });

  res
    .status(201)
    .json(new ApiResponse(201, { comment }, "Comment added successfully."));
});

// DELETE /api/blogs/:id/comments/:commentId (Admin only)
const deleteComment = asyncHandler(async (req, res) => {
  const { id: blogId, commentId } = req.params;

  const deleted = await Comment.findOneAndDelete({
    _id: commentId,
    blog: blogId,
  });

  if (!deleted) {
    throw new ApiError(404, "Comment not found for this blog.");
  }

  res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { deletedCommentId: commentId },
        "Comment deleted successfully."
      )
    );
});

module.exports = {
  getComments,
  addComment,
  deleteComment,
};
