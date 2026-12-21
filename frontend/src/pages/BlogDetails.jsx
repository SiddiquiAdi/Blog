import { useEffect, useState, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  Heart,
  MessageCircle,
  Share2,
  User,
} from "lucide-react";

import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import BlogContent from "../components/BlogContent";
import MediaGallery from "../components/MediaGallery";
import CommentSection from "../components/CommentSection";
import api from "../services/api";
import { getBlogMediaList } from "../utils/media";

function BlogDetails() {
  const { id } = useParams();

  const [blog, setBlog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [commentCount, setCommentCount] = useState(0);
  const [likeBusy, setLikeBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchBlog = async () => {
      try {
        setLoading(true);
        setError("");
        const response = await api.get(`/blogs/${id}`);
        const fetched = response.data?.data?.blog;

        if (!fetched) {
          setError("Article not found.");
          return;
        }

        setBlog(fetched);
        setLiked(Boolean(fetched.liked));
        setLikeCount(fetched.likeCount ?? 0);
        setCommentCount(fetched.commentCount ?? 0);
      } catch (err) {
        console.error(err);
        setError(
          err.response?.data?.message || "Unable to load this article."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchBlog();
  }, [id]);

  const handleLike = async () => {
    if (likeBusy) return;

    try {
      setLikeBusy(true);
      setActionMessage("");

      if (liked) {
        const res = await api.delete(`/blogs/${id}/like`);
        setLiked(false);
        setLikeCount(res.data?.data?.likeCount ?? Math.max(likeCount - 1, 0));
      } else {
        const res = await api.post(`/blogs/${id}/like`);
        setLiked(true);
        setLikeCount(res.data?.data?.likeCount ?? likeCount + 1);
      }
    } catch (err) {
      if (err.response?.status === 409) {
        setLiked(true);
        setLikeCount(err.response?.data?.data?.likeCount ?? likeCount);
        setActionMessage("You have already liked this article.");
      } else {
        setActionMessage(
          err.response?.data?.message || "Unable to update like."
        );
      }
    } finally {
      setLikeBusy(false);
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setActionMessage("Blog link copied to clipboard.");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setActionMessage(`Copy this URL: ${shareUrl}`);
    }
  };

  const handleCommentCountChange = useCallback((count) => {
    setCommentCount(count);
  }, []);

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="container page-status">Loading article...</div>
        <Footer />
      </>
    );
  }

  if (error || !blog) {
    return (
      <>
        <Navbar />
        <div className="container page-status">
          <h2>{error || "Article not found."}</h2>
          <Link to="/" className="text-link">
            <ArrowLeft size={15} /> Back to articles
          </Link>
        </div>
        <Footer />
      </>
    );
  }

  const isDraft = blog.status === "draft";
  const mediaList = getBlogMediaList(blog);

  return (
    <>
      <Navbar />

      <main className="container blog-details">
        <Link to="/" className="back-link">
          <ArrowLeft size={15} />
          Back to articles
        </Link>

        {isDraft && (
          <div className="draft-preview-banner">
            Draft Preview — This article is not yet published and is only visible to admins.
          </div>
        )}

        <div className="blog-details-header">
          <span className="eyebrow">THE JOURNAL</span>

          <h1>{blog.title}</h1>

          {blog.subtitle && <p className="blog-subtitle">{blog.subtitle}</p>}

          <div className="blog-details-meta">
            <span>
              <CalendarDays size={15} />
              {new Date(blog.publishedAt || blog.createdAt).toLocaleDateString(
                "en-US",
                {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                }
              )}
            </span>

            {blog.admin?.name && (
              <span>
                <User size={15} />
                {blog.admin.name}
              </span>
            )}
          </div>
        </div>

        <MediaGallery media={mediaList} title={blog.title} />

        <BlogContent content={blog.content} description={blog.description} />

        {!isDraft && (
          <>
            <div className="blog-actions">
              <button
                type="button"
                onClick={handleLike}
                disabled={likeBusy}
                className={liked ? "action-btn active" : "action-btn"}
              >
                <Heart size={17} fill={liked ? "currentColor" : "none"} />
                {liked ? "Liked" : "Like"} ({likeCount})
              </button>

              <a href="#comments" className="action-btn">
                <MessageCircle size={17} />
                Comments ({commentCount})
              </a>

              <button
                type="button"
                onClick={handleShare}
                className="action-btn"
              >
                {copied ? <Check size={17} /> : <Share2 size={17} />}
                {copied ? "Copied!" : "Share"}
              </button>
            </div>

            {actionMessage && (
              <p className="action-feedback">{actionMessage}</p>
            )}

            <CommentSection
              blogId={id}
              onCountChange={handleCommentCountChange}
            />
          </>
        )}
      </main>

      <Footer />
    </>
  );
}

export default BlogDetails;
