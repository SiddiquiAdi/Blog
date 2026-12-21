const mongoose = require("mongoose");

const likeSchema = new mongoose.Schema(
  {
    blog: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Blog",
      required: [true, "Blog reference is required"],
    },
    visitorId: {
      type: String,
      required: [true, "Visitor identifier is required"],
      trim: true,
      maxlength: [120, "Visitor identifier is too long"],
    },
  },
  {
    timestamps: true,
  }
);

// Prevent the same anonymous visitor from liking the same blog twice
likeSchema.index({ blog: 1, visitorId: 1 }, { unique: true });

module.exports = mongoose.model("Like", likeSchema);
