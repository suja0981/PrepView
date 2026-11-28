import rateLimit from "express-rate-limit";

/** General baseline API protection across /api/v1 (excludes health & webhook endpoints) */
export const apiRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 min
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === "/health" || req.path === "/payments/webhook",
  message: {
    success: false,
    error: { message: "Too many requests. Please slow down." },
  },
});

/** Tight limit for expensive AI calls (resume analysis, interview creation) */
export const aiRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { message: "Too many requests. Please wait before trying again." },
  },
});

/** Looser limit for answer submissions (5 per interview × many interviews) */
export const answerRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 min
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { message: "Submitting too quickly. Please slow down." },
  },
});

/** Strict limit for authentication to prevent brute-force (10 per 15 min) */
export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { message: "Too many authentication attempts. Please try again later." },
  },
});

/** Tighter limit for email-dispatch endpoints (forgot password, resend verification) */
export const emailActionRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { message: "Too many email requests. Please wait 15 minutes before trying again." },
  },
});

/** OAuth redirect/callback rate limit to prevent state flooding */
export const oauthRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { message: "Too many OAuth requests. Please try again later." },
  },
});
