import { useState } from "react";
import { ExternalLink, ImageOff } from "lucide-react";
import { detectMediaTypeFromUrl, getEmbedUrl } from "../utils/media";

function MediaItem({ item, index, blogTitle }) {
  const [failed, setFailed] = useState(false);

  const url = item?.mediaUrl || "";
  if (!url) return null;

  const detectedType =
    item.mediaType && item.mediaType !== "external"
      ? item.mediaType
      : detectMediaTypeFromUrl(url);

  const embedUrl = getEmbedUrl(url);
  const altText = item.originalName || `${blogTitle || "Blog"} media ${index + 1}`;

  if (failed) {
    return (
      <div className="gallery-fallback">
        <ImageOff size={22} />
        <span>Media could not be loaded.</span>
      </div>
    );
  }

  // 1. Supported embeddable external video platforms (YouTube, Vimeo)
  if (embedUrl) {
    return (
      <div className="gallery-embed">
        <iframe
          src={embedUrl}
          title={altText}
          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          loading="lazy"
        />
      </div>
    );
  }

  // 2. Direct video file (NO autoplay!)
  if (detectedType === "video") {
    return (
      <video
        src={url}
        controls
        playsInline
        preload="metadata"
        onError={() => setFailed(true)}
      />
    );
  }

  // 3. Direct image or GIF
  if (detectedType === "image" || detectedType === "gif") {
    return (
      <img
        src={url}
        alt={altText}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }

  // 4. Generic external link (non-embeddable URL)
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="gallery-external-link"
    >
      <ExternalLink size={18} />
      <span>{item.originalName || url}</span>
    </a>
  );
}

function MediaGallery({ media = [], title = "Blog" }) {
  if (!Array.isArray(media) || media.length === 0) {
    return null;
  }

  // Single media renders cleanly full-width; multiple media renders in a responsive gallery
  const isSingle = media.length === 1;

  return (
    <section
      className={isSingle ? "media-gallery single" : "media-gallery grid"}
      aria-label="Blog media gallery"
    >
      {media.map((item, idx) => (
        <figure
          key={`${item.publicId || item.mediaUrl}-${idx}`}
          className={
            idx === 0 && media.length > 2 ? "gallery-item featured" : "gallery-item"
          }
        >
          <MediaItem item={item} index={idx} blogTitle={title} />
        </figure>
      ))}
    </section>
  );
}

export default MediaGallery;
