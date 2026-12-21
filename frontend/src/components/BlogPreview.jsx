import { CalendarDays, CheckCircle2, Eye, User, X } from "lucide-react";
import BlogContent from "./BlogContent";
import MediaGallery from "./MediaGallery";

function BlogPreview({
  title,
  subtitle,
  content,
  description,
  media = [],
  mediaUrl,
  mediaType,
  authorName,
  publishedDate,
  status = "draft",
  onClose,
  onPublish,
  publishing = false,
}) {
  const displayDate = publishedDate
    ? new Date(publishedDate).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : new Date().toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });

  const galleryItems =
    Array.isArray(media) && media.length > 0
      ? media
      : mediaUrl
      ? [{ mediaUrl, mediaType: mediaType || "image", originalName: title }]
      : [];

  return (
    <div className="preview-overlay" role="dialog" aria-modal="true" aria-label="Blog preview">
      <div className="preview-modal">
        <div className="preview-topbar">
          <div className="preview-badge-row">
            <Eye size={16} />
            <strong>Reader Preview</strong>
            <span className={status === "published" ? "status-pill published" : "status-pill draft"}>
              {status === "published" ? "Published" : "Draft — Not visible to public"}
            </span>
          </div>

          <div className="preview-topbar-actions">
            {onPublish && status !== "published" && (
              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={onPublish}
                disabled={publishing}
              >
                <CheckCircle2 size={14} />
                {publishing ? "Publishing..." : "Publish Blog"}
              </button>
            )}
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={onClose}
            >
              <X size={14} />
              Close Preview
            </button>
          </div>
        </div>

        <div className="preview-scroll">
          <main className="container blog-details preview-article">
            <div className="blog-details-header">
              <span className="eyebrow">THE JOURNAL</span>
              <h1>{title?.trim() || "Untitled Blog Post"}</h1>
              {subtitle?.trim() && (
                <p className="blog-subtitle">{subtitle.trim()}</p>
              )}

              <div className="blog-details-meta">
                <span>
                  <CalendarDays size={15} />
                  {displayDate}
                </span>
                {authorName && (
                  <span>
                    <User size={15} />
                    {authorName}
                  </span>
                )}
              </div>
            </div>

            <MediaGallery media={galleryItems} title={title} />

            <BlogContent content={content} description={description} />
          </main>
        </div>
      </div>
    </div>
  );
}

export default BlogPreview;
