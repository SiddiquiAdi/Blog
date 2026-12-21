const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const connectDB = require("./config/db");
const authRoutes = require("./routes/auth.routes");
const blogRoutes = require("./routes/blog.routes");
const interactionRoutes = require("./routes/interaction.routes");
const { notFound, errorHandler } = require("./middlewares/error.middleware");
const ApiError = require("./utils/ApiError");

const app = express();

// Trust proxy headers when deployed behind Vercel/reverse proxy (needed for rate limiting)
app.set("trust proxy", 1);

// Security HTTP headers
app.use(helmet());

// Configure CORS from CLIENT_URL (supports comma-separated origins) plus known app origins
const envOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);

const defaultOrigins = [
  "http://localhost:5173",
  "https://blog-alpha-lemon-15.vercel.app",
];

const allowedOrigins = Array.from(new Set([...defaultOrigins, ...envOrigins]));

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (Postman, curl, mobile apps, server-to-server)
      if (!origin) return callback(null, true);

      const normalized = origin.replace(/\/$/, "");
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }

      return callback(new ApiError(403, `CORS blocked for origin: ${origin}`));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "x-visitor-id"],
    credentials: true,
  })
);

// Request body parsers
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "MERN Blog Platform API is running.",
    environment: process.env.NODE_ENV || "development",
    timestamp: new Date().toISOString(),
  });
});

// Root welcome message
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to the MERN Blog Platform API. Try GET /api/health or GET /api/blogs.",
  });
});

// Ensure MongoDB is connected before handling API routes (helpful on Vercel serverless)
app.use("/api", async (req, res, next) => {
  if (req.path === "/health") return next();

  try {
    await connectDB();
    next();
  } catch (error) {
    next(error);
  }
});

// Mount routes
app.use("/api/auth", authRoutes);
app.use("/api/blogs", blogRoutes);
app.use("/api/blogs", interactionRoutes);

// 404 and centralized error handlers
app.use(notFound);
app.use(errorHandler);

module.exports = app;
