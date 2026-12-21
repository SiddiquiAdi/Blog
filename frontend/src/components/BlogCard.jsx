import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, Heart, Images, MessageCircle } from "lucide-react";
import { getBlogThumbnail } from "../utils/media";

const formatDate = (dateString) => {
  if (!dateString) return "";
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const getExcerpt = (text = "", maxLength = 125) => {
  const clean = text.trim();
  if (clean.length <= maxLength) return clean;
  return `${clean.slice(0, maxLength).trim()}...`;
};

function BlogCard({ blog }) {
  const thumbnail = getBlogThumbnail(blog);

  return (
    <article className="blog-card">
      <Link to={`/blog/${blog._id}`} className="card-media">
        {thumbnail?.kind === "video" && thumbnail.src ? (
          <video src={thumbnail.src} muted playsInline preload="metadata" />
        ) : thumbnail?.kind === "image" && thumbnail.src ? (
          <img src={thumbnail.src} alt={blog.title} loading="lazy" />
        ) : thumbnail?.kind === "external" ? (
          <div className="media-placeholder">External media</div>
        ) : (
          <div className="media-placeholder">No media</div>
        )}

        {thumbnail && thumbnail.totalCount > 1 && (
          <span className="media-count-badge" title={`${thumbnail.totalCount} media items`}>
            <Images size={12} />
            {thumbnail.totalCount}
          </span>
        )}
      </Link>

      <div className="card-info">
        <div className="card-meta-row">
          <span className="card-date">
            <CalendarDays size={13} />
            {formatDate(blog.publishedAt || blog.createdAt)}
          </span>

          <div className="card-counts">
            <span title="Likes">
              <Heart size={13} />
              {blog.likeCount ?? 0}
            </span>
            <span title="Comments">
              <MessageCircle size={13} />
              {blog.commentCount ?? 0}
            </span>
          </div>
        </div>

        <h2>
          <Link to={`/blog/${blog._id}`}>{blog.title}</Link>
        </h2>

        <p>{getExcerpt(blog.subtitle || blog.description)}</p>

        <Link to={`/blog/${blog._id}`} className="read-more">
          Read article
          <ArrowRight size={14} />
        </Link>
      </div>
    </article>
  );
}

export default BlogCard;
