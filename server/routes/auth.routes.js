import express from "express";
import rateLimit from "express-rate-limit";

import {
  login,
  register,
  googleAuth,
  logout,
} from "../controllers/auth.controller.js";

const router = express.Router();

// Slows down password / admin-passcode guessing. Only failed attempts
// count, so normal sign-ins are never blocked.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many failed attempts. Please try again in a few minutes.",
  },
});

router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);
router.post("/google", authLimiter, googleAuth);

router.post("/logout", logout);

export default router;
