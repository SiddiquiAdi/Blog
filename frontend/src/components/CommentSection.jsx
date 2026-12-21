import { useEffect, useState, useCallback } from "react";
import { MessageCircle, Send, Trash2 } from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

function CommentSection({ blogId, onCountChange }) {
  const { isAuthenticated } = useAuth();

  const [comments, setComments] = useState([]);
  const [name, setName] = useState("");
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const fetchComments = useCallback(async () => {
    try {
      const response = await api.get(`/blogs/${blogId}/comments`);
      const list = response.data?.data?.comments ?? [];
      const safeList = Array.isArray(list) ? list : [];
      setComments(safeList);
      if (onCountChange) onCountChange(safeList.length);
    } catch (err) {
      console.error("Comments fetch failed:", err);
      setError("Unable to load comments.");
    } finally {
      setLoading(false);
    }
  }, [blogId, onCountChange]);

  useEffect(() => {
    let ignore = false;

    const loadComments = async () => {
      try {
        const response = await api.get(`/blogs/${blogId}/comments`);
        if (ignore) return;
        const list = response.data?.data?.comments ?? [];
        const safeList = Array.isArray(list) ? list : [];
        setComments(safeList);
        if (onCountChange) onCountChange(safeList.length);
      } catch (err) {
        if (ignore) return;
        console.error("Comments fetch failed:", err);
        setError("Unable to load comments.");
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    loadComments();
    return () => {
      ignore = true;
    };
  }, [blogId, onCountChange]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSuccessMsg("");

    const trimmedName = name.trim();
    const trimmedContent = content.trim();

    if (trimmedName.length < 2) {
      setError("Name must be at least 2 characters.");
      return;
    }

    if (trimmedContent.length < 2) {
      setError("Comment must be at least 2 characters.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");

      await api.post(`/blogs/${blogId}/comments`, {
        name: trimmedName,
        content: trimmedContent,
      });

      setContent("");
      setSuccessMsg("Comment posted.");
      await fetchComments();
    } catch (err) {
      console.error("Comment submission failed:", err);
      setError(err.response?.data?.message || "Unable to submit comment.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    const confirmed = window.confirm("Delete this comment?");
    if (!confirmed) return;

    try {
      setDeletingId(commentId);
      setError("");
      await api.delete(`/blogs/${blogId}/comments/${commentId}`);
      await fetchComments();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete comment.");
    } finally {
      setDeletingId("");
    }
  };

  return (
    <section className="comments-section" id="comments">
      <h2>
        <MessageCircle size={22} />
        Comments ({comments.length})
      </h2>

      <form onSubmit={handleSubmit} className="comment-form">
        <input
          type="text"
          placeholder="Your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          required
        />

        <textarea
          placeholder="Write your comment..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
          maxLength={1000}
          rows={4}
          required
        />

        {error && <p className="comment-error">{error}</p>}
        {successMsg && <p className="comment-success">{successMsg}</p>}

        <button type="submit" disabled={submitting}>
          <Send size={15} />
          {submitting ? "Submitting..." : "Post Comment"}
        </button>
      </form>

      <div className="comments-list">
        {loading ? (
          <p className="no-comments">Loading comments...</p>
        ) : comments.length === 0 ? (
          <p className="no-comments">No comments yet. Be the first to share a thought!</p>
        ) : (
          comments.map((comment) => (
            <article className="comment-item" key={comment._id}>
              <div className="comment-avatar">
                {(comment.name || "U").charAt(0).toUpperCase()}
              </div>

              <div className="comment-body">
                <div className="comment-head">
                  <h4>{comment.name || "Anonymous"}</h4>
                  {isAuthenticated && (
                    <button
                      type="button"
                      className="comment-delete-btn"
                      onClick={() => handleDeleteComment(comment._id)}
                      disabled={deletingId === comment._id}
                      title="Delete comment (Admin)"
                    >
                      <Trash2 size={14} />
                      {deletingId === comment._id ? "Deleting..." : "Delete"}
                    </button>
                  )}
                </div>

                <p>{comment.content}</p>

                {comment.createdAt && (
                  <span>
                    {new Date(comment.createdAt).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                )}
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  );
}

export default CommentSection;
