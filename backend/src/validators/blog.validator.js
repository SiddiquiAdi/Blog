const { stripHtmlTags } = require("../utils/sanitizeHtml");

const ALLOWED_MEDIA_TYPES = ["image", "gif", "video", "external", "none"];
const ALLOWED_STATUSES = ["draft", "published"];

const isValidHttpUrl = (value) => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

const getTextLength = (body = {}) => {
  const plainContent = stripHtmlTags(body.content || "");
  const plainDesc = typeof body.description === "string" ? body.description.trim() : "";
  return Math.max(plainContent.length, plainDesc.length);
};

// Validate optional externalMedia JSON string or array
const validateExternalMediaList = (raw, errors) => {
  if (raw === undefined || raw === null || raw === "") return;

  let list = raw;
  if (typeof raw === "string") {
    try {
      list = JSON.parse(raw);
    } catch {
      errors.push("externalMedia must be a valid JSON array.");
      return;
    }
  }

  if (!Array.isArray(list)) {
    errors.push("externalMedia must be an array.");
    return;
  }

  list.forEach((item, idx) => {
    const url = typeof item === "string" ? item.trim() : (item?.mediaUrl || "").trim();
    if (!url || !isValidHttpUrl(url)) {
      errors.push(`External media item #${idx + 1} must have a valid http or https URL.`);
    }
    if (item && typeof item === "object" && item.mediaType) {
      const type = String(item.mediaType).toLowerCase();
      if (!["image", "gif", "video", "external", "auto"].includes(type)) {
        errors.push(`External media item #${idx + 1} has an invalid mediaType.`);
      }
    }
  });
};

const validateCreateBlog = (body = {}) => {
  const errors = [];
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const subtitle = typeof body.subtitle === "string" ? body.subtitle.trim() : "";
  const mediaUrl = typeof body.mediaUrl === "string" ? body.mediaUrl.trim() : "";
  const mediaType =
    typeof body.mediaType === "string" ? body.mediaType.trim().toLowerCase() : "";
  const status =
    typeof body.status === "string" ? body.status.trim().toLowerCase() : "published";

  if (!title) {
    errors.push("Blog title is required.");
  } else if (title.length < 3 || title.length > 200) {
    errors.push("Title must be between 3 and 200 characters.");
  }

  if (subtitle.length > 320) {
    errors.push("Subtitle cannot exceed 320 characters.");
  }

  if (status && !ALLOWED_STATUSES.includes(status)) {
    errors.push("Status must be either 'draft' or 'published'.");
  }

  // Drafts can be saved early with just a title; published blogs require body text
  if (status !== "draft" && getTextLength(body) < 10) {
    errors.push("Blog content must be at least 10 characters before publishing.");
  }

  if (mediaUrl && !isValidHttpUrl(mediaUrl)) {
    errors.push("Media URL must be a valid http or https URL.");
  }

  if (mediaType && !ALLOWED_MEDIA_TYPES.includes(mediaType)) {
    errors.push("Media type must be one of: image, gif, video, external, none.");
  }

  validateExternalMediaList(body.externalMedia, errors);

  return errors;
};

const validateUpdateBlog = (body = {}) => {
  const errors = [];

  if (body.title !== undefined) {
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title || title.length < 3 || title.length > 200) {
      errors.push("Title must be between 3 and 200 characters.");
    }
  }

  if (body.subtitle !== undefined) {
    const subtitle = typeof body.subtitle === "string" ? body.subtitle.trim() : "";
    if (subtitle.length > 320) {
      errors.push("Subtitle cannot exceed 320 characters.");
    }
  }

  if (body.status !== undefined) {
    const status = typeof body.status === "string" ? body.status.trim().toLowerCase() : "";
    if (!ALLOWED_STATUSES.includes(status)) {
      errors.push("Status must be either 'draft' or 'published'.");
    }
  }

  const isPublishing = body.status === "published";
  if (isPublishing && (body.content !== undefined || body.description !== undefined)) {
    if (getTextLength(body) < 10) {
      errors.push("Blog content must be at least 10 characters before publishing.");
    }
  }

  if (body.mediaUrl !== undefined) {
    const mediaUrl = typeof body.mediaUrl === "string" ? body.mediaUrl.trim() : "";
    if (mediaUrl && !isValidHttpUrl(mediaUrl)) {
      errors.push("Media URL must be a valid http or https URL.");
    }
  }

  if (body.mediaType !== undefined) {
    const mediaType =
      typeof body.mediaType === "string" ? body.mediaType.trim().toLowerCase() : "";
    if (mediaType && !ALLOWED_MEDIA_TYPES.includes(mediaType)) {
      errors.push("Media type must be one of: image, gif, video, external, none.");
    }
  }

  validateExternalMediaList(body.externalMedia, errors);

  return errors;
};

module.exports = {
  validateCreateBlog,
  validateUpdateBlog,
  isValidHttpUrl,
};
