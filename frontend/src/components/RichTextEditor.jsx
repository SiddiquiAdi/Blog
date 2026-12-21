import { useEffect, useState } from "react";
import { Node, mergeAttributes } from "@tiptap/core";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import TextAlign from "@tiptap/extension-text-align";
import Placeholder from "@tiptap/extension-placeholder";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Heading1,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Redo,
  Strikethrough,
  Underline as UnderlineIcon,
  Undo,
  Unlink,
  Upload,
  X,
} from "lucide-react";
import api from "../services/api";

// Custom TipTap block node for embedded images with alt text & caption
const FigureImage = Node.create({
  name: "figureImage",
  group: "block",
  draggable: true,
  atom: true,

  addAttributes() {
    return {
      src: { default: null },
      alt: { default: "" },
      caption: { default: "" },
      publicId: { default: "" },
    };
  },

  parseHTML() {
    return [
      {
        tag: "figure[data-type='figure-image']",
        getAttrs: (el) => {
          const img = el.querySelector("img");
          const cap = el.querySelector("figcaption");
          return {
            src: img?.getAttribute("src") || "",
            alt: img?.getAttribute("alt") || "",
            caption: cap?.textContent || img?.getAttribute("data-caption") || "",
            publicId: img?.getAttribute("data-public-id") || "",
          };
        },
      },
      {
        // Also parse plain <img> tags cleanly if pasted/loaded
        tag: "img[src]",
        getAttrs: (el) => ({
          src: el.getAttribute("src") || "",
          alt: el.getAttribute("alt") || "",
          caption: el.getAttribute("data-caption") || "",
          publicId: el.getAttribute("data-public-id") || "",
        }),
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const { src, alt, caption, publicId } = HTMLAttributes;
    const imgAttrs = mergeAttributes({
      src,
      alt: alt || caption || "Blog image",
      ...(caption ? { "data-caption": caption } : {}),
      ...(publicId ? { "data-public-id": publicId } : {}),
    });

    if (caption && caption.trim()) {
      return [
        "figure",
        { class: "blog-figure", "data-type": "figure-image" },
        ["img", imgAttrs],
        ["figcaption", { class: "blog-figcaption" }, caption.trim()],
      ];
    }

    return [
      "figure",
      { class: "blog-figure", "data-type": "figure-image" },
      ["img", imgAttrs],
    ];
  },
});

const isValidHttpUrl = (value) => {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

function RichTextEditor({ value = "", onChange, onEmbeddedMediaAdded }) {
  // Inline Link modal state
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkText, setLinkText] = useState("");
  const [linkError, setLinkError] = useState("");

  // Inline Image modal state
  const [showImageModal, setShowImageModal] = useState(false);
  const [imgMode, setImgMode] = useState("upload"); // "upload" | "url"
  const [imgUrl, setImgUrl] = useState("");
  const [imgAlt, setImgAlt] = useState("");
  const [imgCaption, setImgCaption] = useState("");
  const [imgFile, setImgFile] = useState(null);
  const [imgUploading, setImgUploading] = useState(false);
  const [imgError, setImgError] = useState("");

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        // Avoid duplicating Underline/Link since we configure them explicitly
        underline: false,
        link: false,
      }),
      Underline,
      Link.configure({
        openOnClick: false,
        autolink: true,
        HTMLAttributes: {
          target: "_blank",
          rel: "noopener noreferrer",
        },
      }),
      TextAlign.configure({
        types: ["heading", "paragraph", "blockquote"],
      }),
      Placeholder.configure({
        placeholder:
          "Write your story here... Use the toolbar to add headings, lists, blockquotes, links, and multiple images with captions.",
      }),
      FigureImage,
    ],
    content: value || "",
    onUpdate: ({ editor: currentEditor }) => {
      if (onChange) {
        onChange(currentEditor.getHTML());
      }
    },
  });

  // Keep editor synced when switching between Create New / Edit Blog
  useEffect(() => {
    if (!editor) return;
    const currentHtml = editor.getHTML();
    if (value !== currentHtml && !(value === "" && currentHtml === "<p></p>")) {
      editor.commands.setContent(value || "", { emitUpdate: false });
    }
  }, [value, editor]);

  if (!editor) {
    return <div className="editor-loading">Loading editor...</div>;
  }

  const openLinkDialog = () => {
    const previousUrl = editor.getAttributes("link").href || "";
    const { from, to } = editor.state.selection;
    const selectedText = editor.state.doc.textBetween(from, to, " ");
    setLinkUrl(previousUrl);
    setLinkText(selectedText);
    setLinkError("");
    setShowLinkModal(true);
    setShowImageModal(false);
  };

  const applyLink = () => {
    const trimmedUrl = linkUrl.trim();
    if (!trimmedUrl) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      setShowLinkModal(false);
      return;
    }

    const normalizedUrl = /^https?:\/\//i.test(trimmedUrl)
      ? trimmedUrl
      : `https://${trimmedUrl}`;

    if (!isValidHttpUrl(normalizedUrl)) {
      setLinkError("Please enter a valid http or https URL.");
      return;
    }

    const { from, to } = editor.state.selection;
    const hasSelection = to > from;

    if (hasSelection) {
      editor
        .chain()
        .focus()
        .extendMarkRange("link")
        .setLink({ href: normalizedUrl })
        .run();
    } else {
      const displayLabel = linkText.trim() || normalizedUrl;
      editor
        .chain()
        .focus()
        .insertContent({
          type: "text",
          text: displayLabel,
          marks: [{ type: "link", attrs: { href: normalizedUrl } }],
        })
        .run();
    }

    setShowLinkModal(false);
    setLinkUrl("");
    setLinkText("");
    setLinkError("");
  };

  const openImageDialog = () => {
    setImgMode("upload");
    setImgUrl("");
    setImgAlt("");
    setImgCaption("");
    setImgFile(null);
    setImgError("");
    setShowImageModal(true);
    setShowLinkModal(false);
  };

  const insertImageIntoContent = async () => {
    setImgError("");
    let finalUrl;
    let publicId = "";
    let mediaType;

    if (imgMode === "upload") {
      if (!imgFile) {
        setImgError("Please select an image or GIF file first.");
        return;
      }

      if (!imgFile.type.startsWith("image/")) {
        setImgError("Only JPG, PNG, WEBP, or GIF images can be inserted here.");
        return;
      }

      if (imgFile.size > 10 * 1024 * 1024) {
        setImgError("Inline images must be 10 MB or smaller.");
        return;
      }

      try {
        setImgUploading(true);
        const fd = new FormData();
        fd.append("media", imgFile);

        const res = await api.post("/blogs/media/upload", fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });

        finalUrl = res.data?.data?.url || "";
        publicId = res.data?.data?.publicId || "";
        mediaType = res.data?.data?.mediaType || "image";
      } catch (err) {
        setImgError(
          err.response?.data?.message ||
            "Image upload failed. Check your Cloudinary credentials."
        );
        return;
      } finally {
        setImgUploading(false);
      }
    } else {
      const trimmedUrl = imgUrl.trim();
      if (!trimmedUrl || !isValidHttpUrl(trimmedUrl)) {
        setImgError("Please enter a valid http or https image URL.");
        return;
      }
      finalUrl = trimmedUrl;
      mediaType = trimmedUrl.toLowerCase().endsWith(".gif") ? "gif" : "image";
    }

    if (!finalUrl) {
      setImgError("Could not determine image URL.");
      return;
    }

    // Insert image block + an empty paragraph after it so users can easily type after images
    editor
      .chain()
      .focus()
      .insertContent([
        {
          type: "figureImage",
          attrs: {
            src: finalUrl,
            alt: imgAlt.trim() || imgCaption.trim() || "Blog image",
            caption: imgCaption.trim(),
            publicId,
          },
        },
        { type: "paragraph" },
      ])
      .run();

    if (publicId && onEmbeddedMediaAdded) {
      onEmbeddedMediaAdded({ url: finalUrl, publicId, mediaType });
    }

    setShowImageModal(false);
    setImgFile(null);
    setImgUrl("");
    setImgAlt("");
    setImgCaption("");
  };

  return (
    <div className="rte-wrapper">
      {/* Toolbar */}
      <div className="rte-toolbar" role="toolbar" aria-label="Text formatting">
        <div className="rte-group">
          <button
            type="button"
            className={editor.isActive("heading", { level: 1 }) ? "rte-btn active" : "rte-btn"}
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
            title="Heading 1"
          >
            <Heading1 size={16} />
          </button>
          <button
            type="button"
            className={editor.isActive("heading", { level: 2 }) ? "rte-btn active" : "rte-btn"}
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            title="Heading 2"
          >
            <Heading2 size={16} />
          </button>
          <button
            type="button"
            className={editor.isActive("heading", { level: 3 }) ? "rte-btn active" : "rte-btn"}
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
            title="Heading 3"
          >
            <Heading3 size={16} />
          </button>
        </div>

        <div className="rte-group">
          <button
            type="button"
            className={editor.isActive("bold") ? "rte-btn active" : "rte-btn"}
            onClick={() => editor.chain().focus().toggleBold().run()}
            title="Bold"
          >
            <Bold size={15} />
          </button>
          <button
            type="button"
            className={editor.isActive("italic") ? "rte-btn active" : "rte-btn"}
            onClick={() => editor.chain().focus().toggleItalic().run()}
            title="Italic"
          >
            <Italic size={15} />
          </button>
          <button
            type="button"
            className={editor.isActive("underline") ? "rte-btn active" : "rte-btn"}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            title="Underline"
          >
            <UnderlineIcon size={15} />
          </button>
          <button
            type="button"
            className={editor.isActive("strike") ? "rte-btn active" : "rte-btn"}
            onClick={() => editor.chain().focus().toggleStrike().run()}
            title="Strikethrough"
          >
            <Strikethrough size={15} />
          </button>
        </div>

        <div className="rte-group">
          <button
            type="button"
            className={editor.isActive("bulletList") ? "rte-btn active" : "rte-btn"}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            title="Bullet List"
          >
            <List size={16} />
          </button>
          <button
            type="button"
            className={editor.isActive("orderedList") ? "rte-btn active" : "rte-btn"}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            title="Numbered List"
          >
            <ListOrdered size={16} />
          </button>
          <button
            type="button"
            className={editor.isActive("blockquote") ? "rte-btn active" : "rte-btn"}
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            title="Blockquote"
          >
            <Quote size={15} />
          </button>
        </div>

        <div className="rte-group">
          <button
            type="button"
            className={editor.isActive({ textAlign: "left" }) ? "rte-btn active" : "rte-btn"}
            onClick={() => editor.chain().focus().setTextAlign("left").run()}
            title="Align Left"
          >
            <AlignLeft size={15} />
          </button>
          <button
            type="button"
            className={editor.isActive({ textAlign: "center" }) ? "rte-btn active" : "rte-btn"}
            onClick={() => editor.chain().focus().setTextAlign("center").run()}
            title="Align Center"
          >
            <AlignCenter size={15} />
          </button>
          <button
            type="button"
            className={editor.isActive({ textAlign: "right" }) ? "rte-btn active" : "rte-btn"}
            onClick={() => editor.chain().focus().setTextAlign("right").run()}
            title="Align Right"
          >
            <AlignRight size={15} />
          </button>
          <button
            type="button"
            className={editor.isActive({ textAlign: "justify" }) ? "rte-btn active" : "rte-btn"}
            onClick={() => editor.chain().focus().setTextAlign("justify").run()}
            title="Justify"
          >
            <AlignJustify size={15} />
          </button>
        </div>

        <div className="rte-group">
          <button
            type="button"
            className={editor.isActive("link") ? "rte-btn active" : "rte-btn"}
            onClick={openLinkDialog}
            title="Insert / Edit Hyperlink"
          >
            <Link2 size={15} />
          </button>
          {editor.isActive("link") && (
            <button
              type="button"
              className="rte-btn"
              onClick={() => editor.chain().focus().unsetLink().run()}
              title="Remove Hyperlink"
            >
              <Unlink size={15} />
            </button>
          )}
          <button
            type="button"
            className="rte-btn rte-btn-label"
            onClick={openImageDialog}
            title="Insert Image with Caption"
          >
            <ImagePlus size={15} />
            <span>Image</span>
          </button>
        </div>

        <div className="rte-group">
          <button
            type="button"
            className="rte-btn"
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            title="Undo"
          >
            <Undo size={15} />
          </button>
          <button
            type="button"
            className="rte-btn"
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            title="Redo"
          >
            <Redo size={15} />
          </button>
        </div>
      </div>

      {/* Inline Link Insertion Panel */}
      {showLinkModal && (
        <div className="rte-popover">
          <div className="rte-popover-head">
            <strong>Insert Hyperlink</strong>
            <button
              type="button"
              className="rte-close"
              onClick={() => setShowLinkModal(false)}
              aria-label="Close link dialog"
            >
              <X size={15} />
            </button>
          </div>

          <div className="rte-popover-grid">
            <input
              type="text"
              placeholder="Link text (e.g. Read the official docs)"
              value={linkText}
              onChange={(e) => setLinkText(e.target.value)}
            />
            <input
              type="url"
              placeholder="https://example.com"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
            />
          </div>

          {linkError && <p className="form-error">{linkError}</p>}

          <div className="rte-popover-actions">
            <button type="button" className="btn-primary btn-sm" onClick={applyLink}>
              Apply Link
            </button>
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => setShowLinkModal(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Inline Image Insertion Panel */}
      {showImageModal && (
        <div className="rte-popover">
          <div className="rte-popover-head">
            <strong>Insert Image Inside Article</strong>
            <button
              type="button"
              className="rte-close"
              onClick={() => setShowImageModal(false)}
              aria-label="Close image dialog"
            >
              <X size={15} />
            </button>
          </div>

          <div className="media-toggle">
            <button
              type="button"
              className={imgMode === "upload" ? "toggle-btn active" : "toggle-btn"}
              onClick={() => {
                setImgMode("upload");
                setImgError("");
              }}
            >
              <Upload size={13} />
              Upload to Cloudinary
            </button>
            <button
              type="button"
              className={imgMode === "url" ? "toggle-btn active" : "toggle-btn"}
              onClick={() => {
                setImgMode("url");
                setImgFile(null);
                setImgError("");
              }}
            >
              <Link2 size={13} />
              Image URL
            </button>
          </div>

          {imgMode === "upload" ? (
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e) => {
                setImgFile(e.target.files?.[0] || null);
                setImgError("");
              }}
            />
          ) : (
            <input
              type="url"
              placeholder="https://example.com/photo.jpg"
              value={imgUrl}
              onChange={(e) => setImgUrl(e.target.value)}
            />
          )}

          <div className="rte-popover-grid">
            <input
              type="text"
              placeholder="Alt text (describes image for accessibility)"
              value={imgAlt}
              onChange={(e) => setImgAlt(e.target.value)}
            />
            <input
              type="text"
              placeholder="Image caption (optional)"
              value={imgCaption}
              onChange={(e) => setImgCaption(e.target.value)}
            />
          </div>

          {imgError && <p className="form-error">{imgError}</p>}

          <div className="rte-popover-actions">
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={insertImageIntoContent}
              disabled={imgUploading}
            >
              {imgUploading ? "Uploading..." : "Insert Image"}
            </button>
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => setShowImageModal(false)}
              disabled={imgUploading}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Editable Writing Canvas */}
      <EditorContent editor={editor} className="rte-content blog-rich-content" />
    </div>
  );
}

export default RichTextEditor;
