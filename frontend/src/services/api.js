import axios from "axios";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/$/, "");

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

// Clear stale token if a protected API returns 401
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || "";

    if (status === 401 && !requestUrl.includes("/auth/login")) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }

    return Promise.reject(error);
  }
);

export default api;
