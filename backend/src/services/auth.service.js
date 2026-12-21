const Admin = require("../models/admin.model");
const ApiError = require("../utils/ApiError");
const generateToken = require("../utils/generateToken");

const loginAdmin = async ({ email, password }) => {
  const normalizedEmail = email.trim().toLowerCase();

  // Explicitly select password because the schema hides it by default
  const admin = await Admin.findOne({ email: normalizedEmail }).select("+password");

  if (!admin) {
    throw new ApiError(401, "Invalid email or password.");
  }

  const isPasswordMatch = await admin.comparePassword(password);
  if (!isPasswordMatch) {
    throw new ApiError(401, "Invalid email or password.");
  }

  const token = generateToken(admin);

  return {
    token,
    admin: {
      _id: admin._id,
      name: admin.name,
      email: admin.email,
      role: admin.role,
      createdAt: admin.createdAt,
    },
  };
};

const getAdminProfile = async (adminId) => {
  const admin = await Admin.findById(adminId).select("-password");

  if (!admin) {
    throw new ApiError(404, "Admin not found.");
  }

  return admin;
};

module.exports = {
  loginAdmin,
  getAdminProfile,
};
