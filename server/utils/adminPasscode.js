import crypto from "crypto";

// Admin promotion is only possible when ADMIN_SECRET_KEY is configured.
// There is deliberately no fallback value.
export const isValidAdminPasscode = (passcode) => {
  const secret = process.env.ADMIN_SECRET_KEY;
  if (!secret || typeof passcode !== "string") return false;
  const given = Buffer.from(passcode);
  const expected = Buffer.from(secret);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
};
