import { useEffect, useState, useCallback, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  Image as ImageIcon,
  LogOut,
  Pencil,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import RichTextEditor from "../components/RichTextEditor";
import BlogPreview from "../components/BlogPreview";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import {
  detectMediaTypeFromUrl,
  getBlogMediaList,
  getBlogThumbnail,
  isValidHttpUrl,
} from "../utils/media";

const EMPTY_FORM = {
  title: "",
  subtitle: "",
  content: "",
};

const MAX_FILES_PER_BLOG = 12;
const MAX_IMAGE_MB = 10;
const MAX_VIDEO_MB = 25;

const ALLOWED_FILE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
];

const stripHtml = (html = "") => {
  const temp = document.createElement("div");
  temp.innerHTML = html;
  return (temp.textContent || temp.innerText || "").trim();
};

const makeItemId = () =>
  `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

const detectFileType = (mime = "") => {
  if (mime === "image/gif") return "gif";
  if (mime.startsWith("video/")) return "video";
  return "image";
};

function AdminDashboard() {
  const { admin, logout } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [blogs, setBlogs] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all"); // "all" | "published" | "draft"
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState("");

  // Editor state
  const [showForm, setShowForm] = useState(false);
  const [editingBlog, setEditingBlog] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [embeddedMedia, setEmbeddedMedia] = useState([]);

  // Unified ordered list of media items: existing | file | external
  const [mediaItems, setMediaItems] = useState([]);
  const [extUrlInput, setExtUrlInput] = useState("");
  const [extTypeInput, setExtTypeInput] = useState("auto");
  const [extLabelInput, setExtLabelInput] = useState("");
  const [mediaError, setMediaError] = useState("");

  // Preview & confirmation dialog state
  const [previewBlogData, setPreviewBlogData] = useState(null);
  const [confirmPublishAction, setConfirmPublishAction] = useState(null);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [deletingId, setDeletingId] = useState("");

  const fetchBlogs = useCallback(async () => {
    try {
      setLoading(true);
      setListError("");
      const response = await api.get("/blogs/admin/all", {
        params: { page: 1, limit: 100, sort: "newest" },
      });
      setBlogs(response.data?.data?.blogs ?? []);
    } catch (err) {
      setListError(
        err.response?.data?.message || "Unable to fetch blog posts."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;

    const loadBlogs = async () => {
      try {
        const response = await api.get("/blogs/admin/all", {
          params: { page: 1, limit: 100, sort: "newest" },
        });
        if (ignore) return;
        setBlogs(response.data?.data?.blogs ?? []);
        setListError("");
      } catch (err) {
        if (ignore) return;
        setListError(
          err.response?.data?.message || "Unable to fetch blog posts."
        );
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    loadBlogs();
    return () => {
      ignore = true;
    };
  }, []);

  // Revoke any object URLs created for local file previews
  const revokeItemPreviews = (items = []) => {
    items.forEach((item) => {
      if (item.kind === "file" && item.previewUrl) {
        URL.revokeObjectURL(item.previewUrl);
      }
    });
  };

  const resetForm = () => {
    revokeItemPreviews(mediaItems);
    setForm(EMPTY_FORM);
    setEditingBlog(null);
    setEmbeddedMedia([]);
    setMediaItems([]);
    setExtUrlInput("");
    setExtTypeInput("auto");
    setExtLabelInput("");
    setMediaError("");
    setFormError("");
    setShowForm(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const openCreateForm = () => {
    resetForm();
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openEditForm = (blog) => {
    revokeItemPreviews(mediaItems);

    const initialContent =
      blog.content && blog.content.trim()
        ? blog.content
        : blog.description
        ? `<p>${blog.description.replace(/\n/g, "</p><p>")}</p>`
        : "";

    const existingList = getBlogMediaList(blog).map((item) => ({
      id: makeItemId(),
      kind: "existing",
      mediaUrl: item.mediaUrl,
      mediaType: item.mediaType || detectMediaTypeFromUrl(item.mediaUrl),
      publicId: item.publicId || "",
      originalName: item.originalName || "",
    }));

    setEditingBlog(blog);
    setForm({
      title: blog.title || "",
      subtitle: blog.subtitle || "",
      content: initialContent,
    });
    setEmbeddedMedia(
      Array.isArray(blog.embeddedMedia) ? blog.embeddedMedia : []
    );
    setMediaItems(existingList);
    setExtUrlInput("");
    setExtTypeInput("auto");
    setExtLabelInput("");
    setMediaError("");
    setFormError("");
    setShowForm(true);
    if (fileInputRef.current) fileInputRef.current.value = "";
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Add multiple images, GIFs, or videos at once
  const handleFilesSelected = (e) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length === 0) return;

    setMediaError("");
    const currentFileCount = mediaItems.filter((i) => i.kind === "file").length;

    if (currentFileCount + selectedFiles.length > MAX_FILES_PER_BLOG) {
      setMediaError(
        `You can upload up to ${MAX_FILES_PER_BLOG} new files per save.`
      );
      e.target.value = "";
      return;
    }

    const errors = [];
    const newItems = [];

    selectedFiles.forEach((file) => {
      if (!ALLOWED_FILE_TYPES.includes(file.type)) {
        errors.push(`"${file.name}" has an unsupported format.`);
        return;
      }

      const isVideo = file.type.startsWith("video/");
      const maxBytes = (isVideo ? MAX_VIDEO_MB : MAX_IMAGE_MB) * 1024 * 1024;
      if (file.size > maxBytes) {
        errors.push(
          `"${file.name}" exceeds ${isVideo ? MAX_VIDEO_MB : MAX_IMAGE_MB} MB.`
        );
        return;
      }

      newItems.push({
        id: makeItemId(),
        kind: "file",
        file,
        previewUrl: URL.createObjectURL(file),
        mediaType: detectFileType(file.type),
        originalName: file.name,
      });
    });

    if (newItems.length > 0) {
      setMediaItems((prev) => [...prev, ...newItems]);
    }
    if (errors.length > 0) {
      setMediaError(errors.join(" "));
    }

    // Reset input so re-selecting the same file later still triggers onChange
    e.target.value = "";
  };

  // Add an external media URL (image, GIF, video, YouTube/Vimeo, or link)
  const handleAddExternalUrl = () => {
    setMediaError("");
    const url = extUrlInput.trim();

    if (!url || !isValidHttpUrl(url)) {
      setMediaError("Please enter a valid http or https media URL.");
      return;
    }

    const resolvedType =
      extTypeInput === "auto" ? detectMediaTypeFromUrl(url) : extTypeInput;

    setMediaItems((prev) => [
      ...prev,
      {
        id: makeItemId(),
        kind: "external",
        mediaUrl: url,
        mediaType: resolvedType,
        originalName: extLabelInput.trim(),
      },
    ]);

    setExtUrlInput("");
    setExtTypeInput("auto");
    setExtLabelInput("");
  };

  // Remove a single media item (existing, newly picked file, or external URL)
  const handleRemoveMediaItem = (id) => {
    setMediaItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target?.kind === "file" && target.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((i) => i.id !== id);
    });
  };

  // Reorder media items left or right
  const handleMoveMediaItem = (index, direction) => {
    setMediaItems((prev) => {
      const targetIdx = index + direction;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[targetIdx];
      copy[targetIdx] = temp;
      return copy;
    });
  };

  const handleEmbeddedMediaAdded = useCallback((asset) => {
    setEmbeddedMedia((prev) => [...prev, asset]);
  }, []);

  // Build preview-ready media list preserving exact admin order
  const buildPreviewMediaList = () =>
    mediaItems.map((item) => ({
      mediaUrl: item.kind === "file" ? item.previewUrl : item.mediaUrl,
      mediaType: item.mediaType,
      originalName: item.originalName || "",
    }));

  const openEditorPreview = () => {
    setPreviewBlogData({
      title: form.title,
      subtitle: form.subtitle,
      content: form.content,
      description: form.subtitle,
      media: buildPreviewMediaList(),
      authorName: editingBlog?.admin?.name || admin?.name || "Admin",
      publishedDate: editingBlog?.publishedAt || editingBlog?.createdAt || null,
      status: editingBlog?.status || "draft",
      fromEditor: true,
    });
  };

  const openSavedPreview = (blog) => {
    setPreviewBlogData({
      _id: blog._id,
      title: blog.title,
      subtitle: blog.subtitle,
      content: blog.content,
      description: blog.description,
      media: getBlogMediaList(blog),
      authorName: blog.admin?.name || admin?.name || "Admin",
      publishedDate: blog.publishedAt || blog.createdAt,
      status: blog.status || "published",
      fromEditor: false,
    });
  };

  // Save Draft / Update Blog / Publish Blog
  const submitBlog = async (targetStatus) => {
    setFormError("");
    setStatusMessage("");

    const title = form.title.trim();
    const subtitle = form.subtitle.trim();
    const plainBody = stripHtml(form.content);

    if (title.length < 3) {
      setFormError("Title must be at least 3 characters.");
      return false;
    }

    if (targetStatus === "published" && plainBody.length < 10) {
      setFormError(
        "Please write at least 10 characters of blog content before publishing."
      );
      return false;
    }

    try {
      setSaving(true);

      const formData = new FormData();
      formData.append("title", title);
      formData.append("subtitle", subtitle);
      formData.append("content", form.content);
      formData.append("description", subtitle || plainBody.slice(0, 300));
      formData.append("status", targetStatus);
      formData.append("embeddedMedia", JSON.stringify(embeddedMedia));

      // Separate existing, new files, and external URLs while keeping EXACT display order
      const existingMedia = [];
      const externalMedia = [];
      const mediaOrder = [];
      let fileIdx = 0;

      mediaItems.forEach((item) => {
        if (item.kind === "existing") {
          mediaOrder.push({ kind: "existing", index: existingMedia.length });
          existingMedia.push({
            mediaUrl: item.mediaUrl,
            mediaType: item.mediaType,
            publicId: item.publicId || "",
            originalName: item.originalName || "",
          });
        } else if (item.kind === "external") {
          mediaOrder.push({ kind: "external", index: externalMedia.length });
          externalMedia.push({
            mediaUrl: item.mediaUrl,
            mediaType: item.mediaType,
            originalName: item.originalName || "",
          });
        } else if (item.kind === "file" && item.file) {
          mediaOrder.push({ kind: "file", index: fileIdx });
          formData.append("media", item.file);
          fileIdx += 1;
        }
      });

      formData.append("existingMedia", JSON.stringify(existingMedia));
      formData.append("externalMedia", JSON.stringify(externalMedia));
      formData.append("mediaOrder", JSON.stringify(mediaOrder));

      if (editingBlog) {
        await api.put(`/blogs/${editingBlog._id}`, formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        setStatusMessage(
          targetStatus === "published"
            ? editingBlog.status === "draft"
              ? "Blog published successfully!"
              : "Blog updated successfully."
            : "Draft updated successfully."
        );
      } else {
        await api.post("/blogs", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        setStatusMessage(
          targetStatus === "published"
            ? "New blog published successfully!"
            : "Draft saved successfully. You can preview or publish it anytime."
        );
      }

      setPreviewBlogData(null);
      resetForm();
      await fetchBlogs();
      return true;
    } catch (err) {
      setFormError(
        err.response?.data?.message ||
          "Failed to save blog. Please check your inputs and Cloudinary configuration."
      );
      return false;
    } finally {
      setSaving(false);
    }
  };

  const publishExistingDraft = async (blogId) => {
    try {
      setSaving(true);
      setStatusMessage("");
      setListError("");
      await api.patch(`/blogs/${blogId}/publish`);
      setStatusMessage("Blog published successfully!");
      setPreviewBlogData(null);
      await fetchBlogs();
    } catch (err) {
      setListError(
        err.response?.data?.message || "Unable to publish this draft."
      );
    } finally {
      setSaving(false);
    }
  };

  const requestPublishFromEditor = () => {
    const title = form.title.trim();
    const plainBody = stripHtml(form.content);

    if (title.length < 3) {
      setFormError("Title must be at least 3 characters.");
      return;
    }
    if (plainBody.length < 10) {
      setFormError(
        "Please write at least 10 characters of blog content before publishing."
      );
      return;
    }

    setConfirmPublishAction({
      title,
      onConfirm: async () => {
        setConfirmPublishAction(null);
        await submitBlog("published");
      },
    });
  };

  const requestPublishSavedDraft = (blog) => {
    setConfirmPublishAction({
      title: blog.title,
      onConfirm: async () => {
        setConfirmPublishAction(null);
        await publishExistingDraft(blog._id);
      },
    });
  };

  const handleDelete = async (blog) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${blog.title}"? This will remove all its media, comments, and likes.`
    );
    if (!confirmed) return;

    try {
      setDeletingId(blog._id);
      setStatusMessage("");
      await api.delete(`/blogs/${blog._id}`);
      setStatusMessage(`Deleted "${blog.title}".`);
      if (editingBlog?._id === blog._id) {
        resetForm();
      }
      await fetchBlogs();
    } catch (err) {
      setListError(err.response?.data?.message || "Unable to delete blog.");
    } finally {
      setDeletingId("");
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/admin/login", { replace: true });
  };

  const publishedCount = blogs.filter((b) => b.status !== "draft").length;
  const draftCount = blogs.filter((b) => b.status === "draft").length;
  const totalLikes = blogs.reduce((sum, item) => sum + (item.likeCount || 0), 0);
  const totalComments = blogs.reduce(
    (sum, item) => sum + (item.commentCount || 0),
    0
  );

  const filteredBlogs = blogs.filter((blog) => {
    if (statusFilter === "draft") return blog.status === "draft";
    if (statusFilter === "published") return blog.status !== "draft";
    return true;
  });

  const isEditingPublished = editingBlog && editingBlog.status !== "draft";

  return (
    <>
      <Navbar />

      <main className="container dashboard">
        <div className="dashboard-header">
          <div>
            <span className="eyebrow">ADMIN PANEL</span>
            <h1>Manage Articles</h1>
            <p className="dashboard-subtitle">
              Signed in as <strong>{admin?.name || admin?.email}</strong>
            </p>
          </div>

          <div className="dashboard-header-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={openCreateForm}
            >
              <Plus size={16} />
              New Blog
            </button>

            <Link to="/" className="btn-secondary">
              <ExternalLink size={15} />
              View Site
            </Link>

            <button
              type="button"
              className="btn-secondary"
              onClick={handleLogout}
            >
              <LogOut size={15} />
              Logout
            </button>
          </div>
        </div>

        {/* Summary Stats */}
        <section className="stats-grid stats-grid-4" aria-label="Blog statistics">
          <div className="stat-card">
            <span className="stat-label">Published</span>
            <strong className="stat-value">{publishedCount}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Drafts</span>
            <strong className="stat-value">{draftCount}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Total Likes</span>
            <strong className="stat-value">{totalLikes}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Total Comments</span>
            <strong className="stat-value">{totalComments}</strong>
          </div>
        </section>

        {statusMessage && <div className="status-banner">{statusMessage}</div>}

        {/* Blog Studio: Create / Edit Form */}
        {showForm && (
          <section className="editor-card studio-card">
            <div className="editor-header">
              <div>
                <h2>
                  {editingBlog
                    ? editingBlog.status === "draft"
                      ? "Edit Draft"
                      : "Edit Published Blog"
                    : "Write a New Blog"}
                </h2>
                <p className="editor-hint">
                  Drafts stay private until you click Publish Blog.
                </p>
              </div>

              <button
                type="button"
                className="icon-btn"
                onClick={resetForm}
                aria-label="Close editor"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitBlog(isEditingPublished ? "published" : "draft");
              }}
              className="editor-form"
            >
              {/* Title */}
              <div className="form-group">
                <label htmlFor="blog-title">Blog Title *</label>
                <input
                  id="blog-title"
                  type="text"
                  className="studio-title-input"
                  placeholder="Write a clear, memorable title..."
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  maxLength={200}
                  required
                />
              </div>

              {/* Subtitle */}
              <div className="form-group">
                <label htmlFor="blog-subtitle">
                  Subtitle / Short Description
                </label>
                <input
                  id="blog-subtitle"
                  type="text"
                  placeholder="A brief one-line summary shown under the title and on blog cards..."
                  value={form.subtitle}
                  onChange={(e) =>
                    setForm({ ...form, subtitle: e.target.value })
                  }
                  maxLength={320}
                />
              </div>

              {/* Multi-Media Gallery Manager */}
              <div className="form-group">
                <label>
                  Blog Media Gallery ({mediaItems.length} item
                  {mediaItems.length === 1 ? "" : "s"})
                </label>
                <p className="field-hint" style={{ marginTop: 0 }}>
                  Upload multiple images, GIFs, or videos together and add
                  external media URLs (YouTube, Vimeo, direct image/video links).
                  The first item is used as the homepage thumbnail.
                </p>

                <div className="multi-upload-panel">
                  <div className="upload-area">
                    <label className="upload-trigger">
                      <Upload size={16} />
                      <span>Select Images, GIFs, or Videos</span>
                      <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                        onChange={handleFilesSelected}
                        hidden
                      />
                    </label>
                    <p className="field-hint">
                      Up to {MAX_FILES_PER_BLOG} files per save. Max {MAX_IMAGE_MB} MB per image/GIF, {MAX_VIDEO_MB} MB per video. Uploading never auto-publishes.
                    </p>
                  </div>

                  {/* External URL Adder */}
                  <div className="external-url-adder">
                    <input
                      type="url"
                      placeholder="https://... (image, GIF, MP4, YouTube, or Vimeo URL)"
                      value={extUrlInput}
                      onChange={(e) => setExtUrlInput(e.target.value)}
                    />
                    <input
                      type="text"
                      placeholder="Label (optional)"
                      value={extLabelInput}
                      onChange={(e) => setExtLabelInput(e.target.value)}
                    />
                    <select
                      value={extTypeInput}
                      onChange={(e) => setExtTypeInput(e.target.value)}
                      aria-label="External media type"
                    >
                      <option value="auto">Auto detect</option>
                      <option value="image">Image</option>
                      <option value="gif">GIF</option>
                      <option value="video">Video</option>
                      <option value="external">External / Embed</option>
                    </select>
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={handleAddExternalUrl}
                    >
                      <ImageIcon size={14} />
                      Add URL
                    </button>
                  </div>

                  {mediaError && <p className="form-error">{mediaError}</p>}

                  {/* Ordered Media Preview Grid */}
                  {mediaItems.length > 0 && (
                    <div className="media-manager-grid">
                      {mediaItems.map((item, idx) => {
                        const previewSrc =
                          item.kind === "file" ? item.previewUrl : item.mediaUrl;
                        const label =
                          item.originalName ||
                          (item.kind === "external" ? item.mediaUrl : `Media #${idx + 1}`);

                        return (
                          <div key={item.id} className="media-manager-item">
                            <div className="media-manager-thumb">
                              {item.mediaType === "video" ? (
                                <video src={previewSrc} muted preload="metadata" />
                              ) : item.mediaType === "image" ||
                                item.mediaType === "gif" ? (
                                <img src={previewSrc} alt={label} />
                              ) : (
                                <div className="media-external-placeholder">
                                  <ExternalLink size={18} />
                                  <span>External</span>
                                </div>
                              )}
                              <span className="media-order-badge">#{idx + 1}</span>
                              <span className="media-type-chip">{item.mediaType}</span>
                            </div>

                            <p className="media-manager-name" title={label}>
                              {label}
                            </p>

                            <div className="media-manager-controls">
                              <button
                                type="button"
                                className="media-ctrl-btn"
                                onClick={() => handleMoveMediaItem(idx, -1)}
                                disabled={idx === 0}
                                title="Move left"
                                aria-label="Move media left"
                              >
                                <ArrowLeft size={13} />
                              </button>
                              <button
                                type="button"
                                className="media-ctrl-btn"
                                onClick={() => handleMoveMediaItem(idx, 1)}
                                disabled={idx === mediaItems.length - 1}
                                title="Move right"
                                aria-label="Move media right"
                              >
                                <ArrowRight size={13} />
                              </button>
                              <button
                                type="button"
                                className="media-ctrl-btn danger"
                                onClick={() => handleRemoveMediaItem(item.id)}
                                title="Remove media item"
                                aria-label="Remove media item"
                              >
                                <X size={13} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Rich Text Blog Content */}
              <div className="form-group">
                <label>Main Blog Content *</label>
                <p className="field-hint" style={{ marginTop: 0 }}>
                  Add headings, lists, quotes, multiple hyperlinks, and multiple
                  inline images with captions inside the same article.
                </p>
                <RichTextEditor
                  value={form.content}
                  onChange={(html) =>
                    setForm((prev) => ({ ...prev, content: html }))
                  }
                  onEmbeddedMediaAdded={handleEmbeddedMediaAdded}
                />
              </div>

              {formError && <p className="form-error">{formError}</p>}

              {/* Publishing Workflow Action Bar */}
              <div className="studio-action-bar">
                <div className="studio-actions-left">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={openEditorPreview}
                    disabled={saving}
                  >
                    <Eye size={15} />
                    Preview Blog
                  </button>

                  {!isEditingPublished && (
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => submitBlog("draft")}
                      disabled={saving}
                    >
                      <Save size={15} />
                      {saving ? "Saving..." : "Save Draft"}
                    </button>
                  )}

                  {editingBlog && (
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() =>
                        submitBlog(isEditingPublished ? "published" : "draft")
                      }
                      disabled={saving}
                    >
                      <FileText size={15} />
                      {saving ? "Updating..." : "Update Blog"}
                    </button>
                  )}
                </div>

                <div className="studio-actions-right">
                  {!isEditingPublished && (
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={requestPublishFromEditor}
                      disabled={saving}
                    >
                      <CheckCircle2 size={15} />
                      {saving ? "Publishing..." : "Publish Blog"}
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={resetForm}
                    disabled={saving}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </form>
          </section>
        )}

        {/* Filter Tabs */}
        <div
          className="dashboard-tabs"
          role="tablist"
          aria-label="Filter blogs by status"
        >
          <button
            type="button"
            className={statusFilter === "all" ? "tab-btn active" : "tab-btn"}
            onClick={() => setStatusFilter("all")}
          >
            All ({blogs.length})
          </button>
          <button
            type="button"
            className={
              statusFilter === "published" ? "tab-btn active" : "tab-btn"
            }
            onClick={() => setStatusFilter("published")}
          >
            Published ({publishedCount})
          </button>
          <button
            type="button"
            className={statusFilter === "draft" ? "tab-btn active" : "tab-btn"}
            onClick={() => setStatusFilter("draft")}
          >
            Drafts ({draftCount})
          </button>
        </div>

        {/* Blog Table */}
        <section className="dashboard-list-section">
          {loading ? (
            <div className="empty-state">Loading articles...</div>
          ) : listError ? (
            <div className="empty-state error-state">
              <h3>Could not load articles</h3>
              <p>{listError}</p>
            </div>
          ) : filteredBlogs.length === 0 ? (
            <div className="empty-state">
              <h3>No {statusFilter === "all" ? "" : statusFilter} blogs found</h3>
              <p>Click &quot;New Blog&quot; above to start writing your next article.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="blogs-table">
                <thead>
                  <tr>
                    <th>Article</th>
                    <th>Media</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th>Likes</th>
                    <th>Comments</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBlogs.map((blog) => {
                    const isDraft = blog.status === "draft";
                    const thumb = getBlogThumbnail(blog);
                    const count = getBlogMediaList(blog).length;

                    return (
                      <tr key={blog._id}>
                        <td>
                          <div className="table-article">
                            <div className="table-thumb">
                              {thumb?.kind === "video" && thumb.src ? (
                                <video src={thumb.src} muted />
                              ) : thumb?.kind === "image" && thumb.src ? (
                                <img src={thumb.src} alt={blog.title} />
                              ) : (
                                <span>—</span>
                              )}
                            </div>
                            <div>
                              <Link
                                to={`/blog/${blog._id}`}
                                className="table-title"
                              >
                                {blog.title}
                              </Link>
                              {blog.subtitle && (
                                <p className="table-subtitle">{blog.subtitle}</p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="badge">
                            {count} {count === 1 ? "item" : "items"}
                          </span>
                        </td>
                        <td>
                          <span
                            className={
                              isDraft
                                ? "status-pill draft"
                                : "status-pill published"
                            }
                          >
                            {isDraft ? "Draft" : "Published"}
                          </span>
                        </td>
                        <td>
                          {new Date(
                            blog.publishedAt || blog.createdAt
                          ).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </td>
                        <td>{blog.likeCount ?? 0}</td>
                        <td>{blog.commentCount ?? 0}</td>
                        <td>
                          <div className="table-actions">
                            <button
                              type="button"
                              className="action-icon-btn"
                              onClick={() => openSavedPreview(blog)}
                              title="Preview blog"
                            >
                              <Eye size={14} />
                              Preview
                            </button>

                            <button
                              type="button"
                              className="action-icon-btn"
                              onClick={() => openEditForm(blog)}
                              title="Edit blog"
                            >
                              <Pencil size={14} />
                              Edit
                            </button>

                            {isDraft && (
                              <button
                                type="button"
                                className="action-icon-btn publish"
                                onClick={() => requestPublishSavedDraft(blog)}
                                title="Publish draft"
                              >
                                <CheckCircle2 size={14} />
                                Publish
                              </button>
                            )}

                            <button
                              type="button"
                              className="action-icon-btn danger"
                              onClick={() => handleDelete(blog)}
                              disabled={deletingId === blog._id}
                              title="Delete blog"
                            >
                              <Trash2 size={14} />
                              {deletingId === blog._id ? "..." : "Delete"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {/* Full Reader Preview Modal */}
      {previewBlogData && (
        <BlogPreview
          title={previewBlogData.title}
          subtitle={previewBlogData.subtitle}
          content={previewBlogData.content}
          description={previewBlogData.description}
          media={previewBlogData.media}
          authorName={previewBlogData.authorName}
          publishedDate={previewBlogData.publishedDate}
          status={previewBlogData.status}
          publishing={saving}
          onClose={() => setPreviewBlogData(null)}
          onPublish={
            previewBlogData.status !== "published"
              ? () => {
                  if (previewBlogData.fromEditor) {
                    requestPublishFromEditor();
                  } else if (previewBlogData._id) {
                    requestPublishSavedDraft(previewBlogData);
                  }
                }
              : null
          }
        />
      )}

      {/* Confirmation Dialog before Publishing */}
      {confirmPublishAction && (
        <div
          className="confirm-overlay"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-publish-title"
        >
          <div className="confirm-card">
            <h3 id="confirm-publish-title">Publish this blog?</h3>
            <p>
              <strong>&quot;{confirmPublishAction.title}&quot;</strong> will
              become visible to all public readers immediately.
            </p>

            <div className="confirm-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setConfirmPublishAction(null)}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={confirmPublishAction.onConfirm}
                disabled={saving}
              >
                <CheckCircle2 size={15} />
                {saving ? "Publishing..." : "Yes, Publish Now"}
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </>
  );
}

export default AdminDashboard;
