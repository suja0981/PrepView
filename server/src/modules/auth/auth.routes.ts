import crypto from "crypto";
import { Router } from "express";
import {
  forgotPassword,
  getCurrentUser,
  login,
  logout,
  register,
  resendVerification,
  resetPassword,
  verifyEmail,
} from "./auth.controller";
import { validate } from "../../shared/middleware/validate";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "./auth.validation";
import { authenticate } from "../../shared/middleware/auth.middleware";
import {
  authRateLimit,
  emailActionRateLimit,
  oauthRateLimit,
} from "../../shared/middleware/rate-limit.middleware";
import { env } from "../../config/env";
import { authService } from "./auth.service";
import { buildGoogleAuthUrl, exchangeCodeForTokens, getGoogleUserInfo } from "./google-oauth";
import { generateToken } from "../../shared/utils/jwt";
import { setAuthCookie } from "./auth.cookies";

const OAUTH_STATE_COOKIE = "oauth_state";
const oauthStateCookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/api/v1/auth/google",
};

function isValidOAuthState(expected?: string, actual?: string): boolean {
  if (!expected || !actual || expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(actual));
}

const authRouter = Router();

authRouter.post("/register", authRateLimit, validate(registerSchema), register);

authRouter.post("/login", authRateLimit, validate(loginSchema), login);

authRouter.post("/forgot-password", emailActionRateLimit, validate(forgotPasswordSchema), forgotPassword);

authRouter.post("/reset-password", authRateLimit, validate(resetPasswordSchema), resetPassword);

authRouter.get("/me", authenticate, getCurrentUser);

authRouter.post("/logout", authenticate, logout);

authRouter.get("/verify-email/:token", authRateLimit, verifyEmail);

authRouter.post("/resend-verification", emailActionRateLimit, authenticate, resendVerification);

authRouter.get("/google", oauthRateLimit, (_req, res) => {
  const state = crypto.randomBytes(24).toString("hex");
  res.cookie(OAUTH_STATE_COOKIE, state, {
    ...oauthStateCookieOptions,
    maxAge: 10 * 60 * 1000,
  });
  res.redirect(buildGoogleAuthUrl(state));
});

authRouter.get("/google/callback", oauthRateLimit, async (req, res) => {
  const { code, error, state } = req.query as { code?: string; error?: string; state?: string };
  const storedState = req.cookies?.[OAUTH_STATE_COOKIE] as string | undefined;
  res.clearCookie(OAUTH_STATE_COOKIE, oauthStateCookieOptions);

  const clientUrl = env.CLIENT_URL;

  if (error || !code || !isValidOAuthState(storedState, state)) {
    return res.redirect(`${clientUrl}/login?error=oauth_failed`);
  }

  try {
    const tokens = await exchangeCodeForTokens(code);
    const profile = await getGoogleUserInfo(tokens.access_token);

    const user = await authService.findOrCreateOAuthUser({
      googleId: profile.sub,
      email: profile.email,
      name: profile.name,
      avatar: profile.picture,
      emailVerified: profile.email_verified,
    });

    const token = generateToken({
      userId: (user as any).id ?? (user as any)._id.toString(),
      email: user.email,
      tokenVersion: (user as any).tokenVersion ?? 0,
    });

    setAuthCookie(res, token);
    res.redirect(`${clientUrl}/dashboard`);
  } catch (err) {
    console.error("Google OAuth callback error:", err);
    res.redirect(`${clientUrl}/login?error=oauth_failed`);
  }
});

export { authRouter };
