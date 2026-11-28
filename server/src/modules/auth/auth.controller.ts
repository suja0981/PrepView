import { Request, Response } from "express";
import { authService } from "./auth.service";
import { asyncHandler } from "../../shared/utils/async-handler";
import { env } from "../../config/env";
import { clearAuthCookie, setAuthCookie } from "./auth.cookies";

export const register = asyncHandler(async (req: Request, res: Response) => {
  const { user, token } = await authService.register(req.body);

  setAuthCookie(res, token);
  res.status(201).json({
    success: true,
    message: "User Registered Successfully",
    data: { id: user.id, name: user.name, email: user.email },
  });
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { user, token } = await authService.login(req.body);

  setAuthCookie(res, token);
  res.status(200).json({
    success: true,
    message: "User Logged in Successfully",
    data: { id: user.id, name: user.name, email: user.email },
  });
});

export const getCurrentUser = asyncHandler(async (req: Request, res: Response) => {
  const user = await authService.getCurrentUser(req.user!.userId);

  return res.status(200).json({
    success: true,
    data: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      plan: user.plan,
      planExpiresAt: user.planExpiresAt ?? null,
      isEmailVerified: user.isEmailVerified ?? false,
      googleId: user.googleId ?? null,
      avatar: user.avatar ?? null,
    },
  });
});

export const verifyEmail = asyncHandler(async (req: Request, res: Response) => {
  const token = req.params.token as string;
  try {
    await authService.verifyEmail(token);
    res.redirect(`${env.CLIENT_URL}/dashboard?verified=true`);
  } catch (err: any) {
    res.redirect(`${env.CLIENT_URL}/dashboard?verified=failed`);
  }
});

export const resendVerification = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.resendVerificationEmail(req.user!.userId);
  return res.status(200).json({
    success: true,
    message: result.message,
  });
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.forgotPassword(req.body.email);
  return res.status(200).json({
    success: true,
    message: result.message,
  });
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.resetPassword(req.body.token, req.body.password);
  clearAuthCookie(res);
  return res.status(200).json({
    success: true,
    message: result.message,
  });
});

export const logout = asyncHandler(async (_req: Request, res: Response) => {
  clearAuthCookie(res);

  return res.status(200).json({ success: true, message: "Logged out successfully." });
});
