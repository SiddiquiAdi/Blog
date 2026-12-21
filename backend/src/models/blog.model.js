const mongoose = require("mongoose");

const mediaItemSchema = new mongoose.Schema(
  {
    mediaUrl: { type: String, trim: true, required: true },
    mediaType: {
      type: String,
      enum: ["image", "gif", "video", "external"],
      default: "image",
    },
    publicId: { type: String, trim: true, default: "" },
    originalName: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const embeddedMediaSchema = new mongoose.Schema(
  {
    url: { type: String, trim: true, required: true },
    publicId: { type: String, trim: true, default: "" },
    mediaType: {
      type: String,
      enum: ["image", "gif", "video"],
      default: "image",
    },
  },
  { _id: false }
);

const blogSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Blog title is required"],
      trim: true,
      minlength: [3, "Title must be at least 3 characters"],
      maxlength: [200, "Title cannot exceed 200 characters"],
    },
    // Short subtitle / summary shown on cards and below the title
    subtitle: {
      type: String,
      trim: true,
      maxlength: [320, "Subtitle cannot exceed 320 characters"],
      default: "",
    },
    // Kept for backward compatibility with existing blogs & simple API clients
    description: {
      type: String,
      trim: true,
      default: "",
    },
    // Sanitized HTML produced by the Rich Text Editor
    content: {
      type: String,
      default: "",
    },
    // Array of multiple media items (images, GIFs, videos, external URLs) in display order
    media: {
      type: [mediaItemSchema],
      default: [],
    },
    // Legacy single-media fields kept for backward compatibility with old blog documents
    mediaUrl: {
      type: String,
      trim: true,
      default: "",
    },
    mediaPublicId: {
      type: String,
      trim: true,
      default: "",
    },
    mediaType: {
      type: String,
      enum: ["image", "gif", "video", "external", "none"],
      default: "none",
    },
    // Tracks Cloudinary images inserted inside rich-text content for cleanup
    embeddedMedia: {
      type: [embeddedMediaSchema],
      default: [],
    },
    // Draft vs Published workflow (default "published" keeps legacy blogs visible)
    status: {
      type: String,
      enum: ["draft", "published"],
      default: "published",
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for fast listing, filtering by status, and searching by title
blogSchema.index({ createdAt: -1 });
blogSchema.index({ status: 1, publishedAt: -1, createdAt: -1 });
blogSchema.index({ title: 1 });

module.exports = mongoose.model("Blog", blogSchema);
