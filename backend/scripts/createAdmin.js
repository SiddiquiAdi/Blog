const path = require("path");
const dotenv = require("dotenv");
const mongoose = require("mongoose");

// Load backend/.env even if script is executed from repo root
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const connectDB = require("../src/config/db");
const Admin = require("../src/models/admin.model");
const { ROLES } = require("../src/constants/roles");

const createAdmin = async () => {
  try {
    // Allow passing values via CLI args or .env variables
    const name = (process.argv[2] || process.env.ADMIN_NAME || "Admin").trim();
    const email = (process.argv[3] || process.env.ADMIN_EMAIL || "")
      .trim()
      .toLowerCase();
    const password = process.argv[4] || process.env.ADMIN_PASSWORD || "";

    if (!email || !password) {
      console.error(
        "Missing credentials. Set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env or run:\n  node scripts/createAdmin.js \"Admin Name\" \"admin@example.com\" \"YourStrongPassword\""
      );
      process.exit(1);
    }

    if (password.length < 6) {
      console.error("Password must be at least 6 characters long.");
      process.exit(1);
    }

    await connectDB();

    const existingAdmin = await Admin.findOne({ email });
    if (existingAdmin) {
      console.log(`Admin already exists with email: ${email}`);
      return;
    }

    await Admin.create({
      name,
      email,
      password, // Hashed automatically by Admin schema pre-save hook
      role: ROLES.ADMIN,
    });

    console.log("Admin account created successfully.");
    console.log(`Name: ${name}`);
    console.log(`Email: ${email}`);
    console.log("Password: [hidden — hashed with bcrypt]");
  } catch (error) {
    console.error("Error creating admin:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

createAdmin();
