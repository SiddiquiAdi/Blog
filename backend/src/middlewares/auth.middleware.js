const jwt = require("jsonwebtoken");
const Admin = require("../models/admin.model");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { ROLES } = require("../constants/roles");

// Verify JWT from Authorization: Bearer <token> header
const protect = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new ApiError(401, "Access denied. Please log in as admin.");
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    throw new ApiError(401, "Authentication token is missing.");
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      throw new ApiError(401, "Session expired. Please log in again.");
    }
    throw new ApiError(401, "Invalid authentication token.");
  }

  const admin = await Admin.findById(decoded.id).select("-password");
  if (!admin) {
    throw new ApiError(401, "Admin account no longer exists.");
  }

  req.admin = admin;
  next();
});

// Ensure the authenticated user has admin role
const requireAdmin = (req, res, next) => {
  if (!req.admin || req.admin.role !== ROLES.ADMIN) {
    return next(new ApiError(403, "Forbidden. Admin access required."));
  }
  next();
};

// Optional auth: attaches req.admin if a valid JWT is sent, otherwise continues silently
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return next();
    }

    const token = authHeader.split(" ")[1];
    if (!token) return next();

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const admin = await Admin.findById(decoded.id).select("-password");
    if (admin && admin.role === ROLES.ADMIN) {
      req.admin = admin;
    }
  } catch {
    // Ignore invalid/expired token on optional public endpoints
  }
  next();
};

module.exports = { protect, requireAdmin, optionalAuth };
