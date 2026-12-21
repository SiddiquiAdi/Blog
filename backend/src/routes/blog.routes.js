const express = require("express");
const blogController = require("../controllers/blog.controller");
const {
  protect,
  requireAdmin,
  optionalAuth,
} = require("../middlewares/auth.middleware");
const {
  uploadSingleMedia,
  uploadMultipleMedia,
} = require("../middlewares/upload.middleware");
const {
  validateObjectId,
  validateBody,
} = require("../middlewares/validate.middleware");
const {
  validateCreateBlog,
  validateUpdateBlog,
} = require("../validators/blog.validator");

const router = express.Router();

// Admin utility routes (must be placed BEFORE /:id)
router.get("/admin/all", protect, requireAdmin, blogController.getAdminBlogs);
router.post(
  "/media/upload",
  protect,
  requireAdmin,
  uploadSingleMedia,
  blogController.uploadInlineMedia
);

// Public routes
router.get("/", blogController.getBlogs);
router.get("/:id", optionalAuth, validateObjectId("id"), blogController.getBlogById);

// Protected admin CRUD & publish routes (accept multiple media files under field "media")
router.post(
  "/",
  protect,
  requireAdmin,
  uploadMultipleMedia,
  validateBody(validateCreateBlog),
  blogController.createBlog
);

router.put(
  "/:id",
  protect,
  requireAdmin,
  validateObjectId("id"),
  uploadMultipleMedia,
  validateBody(validateUpdateBlog),
  blogController.updateBlog
);

router.patch(
  "/:id/publish",
  protect,
  requireAdmin,
  validateObjectId("id"),
  blogController.publishBlog
);

router.delete(
  "/:id",
  protect,
  requireAdmin,
  validateObjectId("id"),
  blogController.deleteBlog
);

module.exports = router;
