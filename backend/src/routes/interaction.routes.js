const express = require("express");
const rateLimit = require("express-rate-limit");
const likeController = require("../controllers/like.controller");
const commentController = require("../controllers/comment.controller");
const { protect, requireAdmin } = require("../middlewares/auth.middleware");
const {
  validateObjectId,
  validateBody,
} = require("../middlewares/validate.middleware");
const { validateComment } = require("../validators/comment.validator");

const router = express.Router();

// Rate limiter for public likes and comments to prevent spam
const interactionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please slow down and try again shortly.",
  },
});

// Likes
router.get("/:id/likes", validateObjectId("id"), likeController.getLikeInfo);
router.post(
  "/:id/like",
  validateObjectId("id"),
  interactionLimiter,
  likeController.likeBlog
);
router.delete(
  "/:id/like",
  validateObjectId("id"),
  interactionLimiter,
  likeController.unlikeBlog
);

// Comments
router.get(
  "/:id/comments",
  validateObjectId("id"),
  commentController.getComments
);
router.post(
  "/:id/comments",
  validateObjectId("id"),
  interactionLimiter,
  validateBody(validateComment),
  commentController.addComment
);
router.delete(
  "/:id/comments/:commentId",
  protect,
  requireAdmin,
  validateObjectId("id"),
  validateObjectId("commentId"),
  commentController.deleteComment
);

module.exports = router;
