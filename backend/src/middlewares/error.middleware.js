const ApiError = require("../utils/ApiError");

// Handle unknown routes
const notFound = (req, res, next) => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

// Centralized error handler
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal server error";
  let errors = err.errors || [];

  // Invalid MongoDB ObjectId
  if (err.name === "CastError") {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  }

  // Mongoose schema validation error
  if (err.name === "ValidationError") {
    statusCode = 400;
    errors = Object.values(err.errors).map((item) => item.message);
    message = errors[0] || "Validation failed.";
  }

  // MongoDB duplicate key error
  if (err.code === 11000) {
    statusCode = 409;
    const duplicateField = Object.keys(err.keyValue || {})[0] || "field";
    message = `Duplicate value for ${duplicateField}.`;
  }

  // JWT errors
  if (err.name === "JsonWebTokenError") {
    statusCode = 401;
    message = "Invalid authentication token.";
  }

  if (err.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Session expired. Please log in again.";
  }

  // Hide internal details for unexpected 500 errors in production
  if (statusCode === 500 && process.env.NODE_ENV === "production") {
    message = "Something went wrong. Please try again later.";
  }

  const payload = {
    success: false,
    message,
  };

  if (errors.length > 0) {
    payload.errors = errors;
  }

  if (process.env.NODE_ENV === "development" && statusCode === 500) {
    console.error("Server Error:", err);
  }

  res.status(statusCode).json(payload);
};

module.exports = { notFound, errorHandler };
