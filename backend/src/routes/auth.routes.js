const express = require("express");
const rateLimit = require("express-rate-limit");
const authController = require("../controllers/auth.controller");
const { protect, requireAdmin } = require("../middlewares/auth.middleware");
const { validateBody } = require("../middlewares/validate.middleware");
const { validateLogin } = require("../validators/auth.validator");

const router = express.Router();

// Limit login attempts to protect against brute-force attacks
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Please try again after 15 minutes.",
  },
});

router.post("/login", loginLimiter, validateBody(validateLogin), authController.login);
router.get("/me", protect, requireAdmin, authController.getMe);

module.exports = router;
