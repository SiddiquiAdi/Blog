// Shared media helpers for BlogCard, MediaGallery, BlogPreview, and AdminDashboard

export const isValidHttpUrl = (value = "") => {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

export const detectMediaTypeFromUrl = (url = "") => {
  const lower = url.toLowerCase();
  const cleanUrl = lower.split("?")[0];

  if (cleanUrl.endsWith(".gif")) return "gif";
  if (
    cleanUrl.endsWith(".mp4") ||
    cleanUrl.endsWith(".webm") ||
    cleanUrl.endsWith(".mov") ||
    cleanUrl.endsWith(".ogg")
  ) {
    return "video";
  }
  if (
    cleanUrl.endsWith(".jpg") ||
    cleanUrl.endsWith(".jpeg") ||
    cleanUrl.endsWith(".png") ||
    cleanUrl.endsWith(".webp") ||
    cleanUrl.endsWith(".avif") ||
    cleanUrl.endsWith(".svg")
  ) {
    return "image";
  }

  return "external";
};

export const getYouTubeVideoId = (url = "") => {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();

    if (host === "youtu.be") {
      return parsed.pathname.slice(1).split("/")[0] || "";
    }
    if (host === "youtube.com" || host === "m.youtube.com") {
      if (parsed.pathname === "/watch") {
        return parsed.searchParams.get("v") || "";
      }
      const match = parsed.pathname.match(/^\/(embed|shorts)\/([^/?]+)/);
      if (match) return match[2];
    }
  } catch {
    return "";
  }
  return "";
};

export const getVimeoVideoId = (url = "") => {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const match = parsed.pathname.match(/\/(?:video\/)?(\d+)/);
      if (match) return match[1];
    }
  } catch {
    return "";
  }
  return "";
};

// Returns embeddable iframe URL for supported external platforms (YouTube, Vimeo)
export const getEmbedUrl = (url = "") => {
  const ytId = getYouTubeVideoId(url);
  if (ytId) return `https://www.youtube.com/embed/${ytId}`;

  const vimeoId = getVimeoVideoId(url);
  if (vimeoId) return `https://player.vimeo.com/video/${vimeoId}`;

  return "";
};

// Returns a YouTube thumbnail URL when used on homepage cards
export const getYouTubeThumbnail = (url = "") => {
  const ytId = getYouTubeVideoId(url);
  return ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : "";
};

// Normalize blog media array with backward compatibility for legacy single-media blogs
export const getBlogMediaList = (blog) => {
  if (!blog) return [];

  if (Array.isArray(blog.media) && blog.media.length > 0) {
    return blog.media.filter((item) => item && item.mediaUrl);
  }

  if (blog.mediaUrl) {
    return [
      {
        mediaUrl: blog.mediaUrl,
        mediaType:
          blog.mediaType && blog.mediaType !== "none"
            ? blog.mediaType
            : detectMediaTypeFromUrl(blog.mediaUrl),
        publicId: blog.mediaPublicId || "",
        originalName: "",
      },
    ];
  }

  return [];
};

// Pick ONE suitable thumbnail for homepage BlogCard (never render all media on cards)
export const getBlogThumbnail = (blog) => {
  const list = getBlogMediaList(blog);
  if (list.length === 0) return null;

  // Prefer the first image or GIF
  const firstImage = list.find(
    (item) => item.mediaType === "image" || item.mediaType === "gif"
  );
  if (firstImage) {
    return {
      src: firstImage.mediaUrl,
      kind: "image",
      totalCount: list.length,
    };
  }

  // Otherwise check if there's an embeddable YouTube link with a thumbnail
  const firstYt = list.find((item) => getYouTubeThumbnail(item.mediaUrl));
  if (firstYt) {
    return {
      src: getYouTubeThumbnail(firstYt.mediaUrl),
      kind: "image",
      totalCount: list.length,
    };
  }

  // Otherwise use the first direct video as a muted thumbnail frame
  const firstVideo = list.find((item) => item.mediaType === "video");
  if (firstVideo) {
    return {
      src: firstVideo.mediaUrl,
      kind: "video",
      totalCount: list.length,
    };
  }

  return {
    src: "",
    kind: "external",
    totalCount: list.length,
  };
};
