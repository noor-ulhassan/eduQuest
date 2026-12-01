import rateLimit from "express-rate-limit";

// Per-user limits for endpoints that spend AI quota (Gemini/Groq) or
// embedding calls. Must run after `authenticate` (keys on req.user).
const perUser = (windowMs, max, message) =>
  rateLimit({
    windowMs,
    max,
    keyGenerator: (req) => req.user._id.toString(),
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message },
  });

// Chat, explain, quiz, flashcards, mentor
export const aiLimiter = perUser(
  60 * 1000,
  15,
  "You're sending AI requests too quickly. Please wait a minute.",
);

// Admin course/problem generation (heavier prompts)
export const aiAdminLimiter = perUser(
  60 * 1000,
  10,
  "Too many generation requests. Please wait a minute.",
);

// PDF uploads (each one embeds every chunk)
export const uploadLimiter = perUser(
  60 * 60 * 1000,
  10,
  "Upload limit reached (10 per hour). Please try again later.",
);
