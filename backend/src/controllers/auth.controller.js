const authService = require("../services/auth.service");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");

// POST /api/auth/login
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const result = await authService.loginAdmin({ email, password });

  res.status(200).json(new ApiResponse(200, result, "Admin login successful."));
});

// GET /api/auth/me
const getMe = asyncHandler(async (req, res) => {
  const admin = await authService.getAdminProfile(req.admin._id);

  res.status(200).json(new ApiResponse(200, { admin }, "Admin profile fetched."));
});

module.exports = {
  login,
  getMe,
};
