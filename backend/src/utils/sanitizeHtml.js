const sanitizeHtml = require("sanitize-html");

// Safely allow editorial rich-text formatting while blocking scripts & unsafe URLs
const sanitizeBlogHtml = (dirtyHtml = "") => {
  if (!dirtyHtml || typeof dirtyHtml !== "string") return "";

  return sanitizeHtml(dirtyHtml, {
    allowedTags: [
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
    allowedAttributes: {
      a: ["href", "target", "rel", "title"],
      img: ["src", "alt", "title", "data-caption", "data-public-id"],
      figure: ["class", "data-type"],
      figcaption: ["class"],
      h1: ["style"],
      h2: ["style"],
      h3: ["style"],
      h4: ["style"],
      p: ["style"],
      blockquote: ["style"],
    },
    allowedStyles: {
      "*": {
        "text-align": [/^(left|right|center|justify)$/],
      },
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: {
      img: ["http", "https"],
    },
    transformTags: {
      a: (tagName, attribs) => {
        const href = attribs.href || "";
        return {
          tagName: "a",
          attribs: {
            ...attribs,
            href,
            target: "_blank",
            rel: "noopener noreferrer",
          },
        };
      },
    },
  });
};

// Strip HTML tags to generate a clean plain-text excerpt/check length
const stripHtmlTags = (html = "") => {
  if (!html || typeof html !== "string") return "";
  const spaced = html.replace(/<\/(p|h[1-6]|li|blockquote|div|figcaption)>/gi, " </$1>");
  return sanitizeHtml(spaced, { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+/g, " ")
    .trim();
};

module.exports = {
  sanitizeBlogHtml,
  stripHtmlTags,
};
