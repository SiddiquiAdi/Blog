import axios from "axios";

const DEFAULT_API_URL = import.meta.env.PROD
  ? "https://theblog-backend.vercel.app/api"
  : "http://localhost:5000/api";

// Accept both "https://backend.vercel.app" and "https://backend.vercel.app/api"
const normalizeApiBaseUrl = (rawUrl) => {
  const cleaned = (rawUrl || DEFAULT_API_URL).trim().replace(/\/+$/, "");
  if (!cleaned) return DEFAULT_API_URL;
  return cleaned.endsWith("/api") ? cleaned : `${cleaned}/api`;
};

export const API_BASE_URL = normalizeApiBaseUrl(import.meta.env.VITE_API_URL);

export const TOKEN_STORAGE_KEY = "blog_admin_token";
export const VISITOR_STORAGE_KEY = "blog_visitor_id";

// Generate and store a simple anonymous browser identifier for like tracking
export const getVisitorId = () => {
  let visitorId = localStorage.getItem(VISITOR_STORAGE_KEY);

  if (!visitorId) {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      visitorId = `v_${window.crypto.randomUUID()}`;
    } else {
      visitorId = `v_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
    }
    localStorage.setItem(VISITOR_STORAGE_KEY, visitorId);
  }

  return visitorId;
};

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

// Attach JWT (when admin is logged in) and anonymous visitor ID to every request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    config.headers["x-visitor-id"] = getVisitorId();
    return config;
  },
  (error) => Promise.reject(error)
);

// Log API errors clearly and clear stale token on 401
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const method = (error.config?.method || "GET").toUpperCase();
    const requestUrl = error.config?.url || "";
    const fullUrl = `${error.config?.baseURL || API_BASE_URL}${requestUrl}`;
    const serverMessage = error.response?.data?.message;

    console.error("[API Error]", {
      method,
      url: fullUrl,
      status: status || "NETWORK_OR_CORS_ERROR",
      message: serverMessage || error.message,
    });

    if (status === 401 && !requestUrl.includes("/auth/login")) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }

    return Promise.reject(error);
  }
);

export default api;
