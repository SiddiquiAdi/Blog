const cloudinary = require("cloudinary").v2;

const getCloudinaryEnv = () => {
  const cloud_name = (process.env.CLOUDINARY_CLOUD_NAME || "").trim();
  const api_key = (process.env.CLOUDINARY_API_KEY || "").trim();
  const api_secret = (process.env.CLOUDINARY_API_SECRET || "").trim();

  if (cloud_name && api_key && api_secret) {
    return { cloud_name, api_key, api_secret };
  }

  // Fallback: allow configuring via CLOUDINARY_URL=cloudinary://key:secret@cloud
  const rawUrl = (process.env.CLOUDINARY_URL || "").trim();
  const match = rawUrl.match(/^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/);
  if (match) {
    return {
      api_key: match[1].trim(),
      api_secret: match[2].trim(),
      cloud_name: match[3].trim(),
    };
  }

  return { cloud_name: "", api_key: "", api_secret: "" };
};

const isCloudinaryConfigured = () => {
  const { cloud_name, api_key, api_secret } = getCloudinaryEnv();
  return Boolean(cloud_name && api_key && api_secret);
};

// Always call lazily before API operations so dotenv load order never breaks config
const configureCloudinary = () => {
  const { cloud_name, api_key, api_secret } = getCloudinaryEnv();

  if (!cloud_name || !api_key || !api_secret) {
    return false;
  }

  // Helpful warning if the cloud name was accidentally pasted as the API secret
  if (api_secret === cloud_name) {
    console.warn(
      "Cloudinary config warning: CLOUDINARY_API_SECRET matches CLOUDINARY_CLOUD_NAME. Copy the real API Secret from Cloudinary Console → Settings → API Keys."
    );
  }

  cloudinary.config({
    cloud_name,
    api_key,
    api_secret,
    secure: true,
  });

  return true;
};

// Initialize immediately if env vars are already loaded
configureCloudinary();

module.exports = {
  cloudinary,
  isCloudinaryConfigured,
  configureCloudinary,
};
