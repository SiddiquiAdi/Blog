import DOMPurify from "dompurify";

// Configure DOMPurify to preserve safe editorial tags, captions, alignment & links
const SANITIZE_CONFIG = {
  ALLOWED_TAGS: [
    "h1",
    "h2",
    "h3",
    "h4",
    "p",
    "br",
    "hr",
    "strong",
    "b",
    "em",
    "i",
    "u",
    "s",
    "del",
    "ul",
    "ol",
    "li",
    "blockquote",
    "a",
    "img",
    "figure",
    "figcaption",
    "code",
    "pre",
  ],
  ALLOWED_ATTR: [
    "href",
    "target",
    "rel",
    "title",
    "src",
    "alt",
    "class",
    "style",
    "data-type",
    "data-caption",
    "data-public-id",
  ],
  ALLOW_DATA_ATTR: true,
};

// Reuse the same renderer in both BlogPreview and BlogDetails so they look identical
function BlogContent({ content = "", description = "" }) {
  const hasRichContent = Boolean(content && content.trim());

  if (hasRichContent) {
    const cleanHtml = DOMPurify.sanitize(content, SANITIZE_CONFIG);
    return (
      <div
        className="blog-rich-content"
        dangerouslySetInnerHTML={{ __html: cleanHtml }}
      />
    );
  }

  // Fallback for legacy blogs stored with plain-text description only
  return <article className="blog-description">{description}</article>;
}

export default BlogContent;
