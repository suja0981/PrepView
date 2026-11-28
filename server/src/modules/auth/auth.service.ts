import crypto from "crypto";
import { authRepository } from "./auth.repository";
import { hashPassword, comparePassword } from "../../shared/utils/password";
import { generateToken } from "../../shared/utils/jwt";
import type { LoginInput, RegisterInput } from "./auth.validation";
import { AppError } from "../../shared/errors/app-error";
import { sendPasswordResetEmail, sendVerificationEmail } from "../../shared/utils/mail";
import { hashOpaqueToken } from "./auth.cookies";
import { isUserPremium } from "../../shared/utils/plan";

class AuthService {
  async register(data: RegisterInput) {
    const register = await authRepository.findByEmail(data.email);
    if (register) {
      throw new AppError("Email already exists.", 409);
    }

    const hashedPassword = await hashPassword(data.password);

    const verificationToken = crypto.randomBytes(32).toString("hex");
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    const user = await authRepository.create({
      ...data,
      password: hashedPassword,
      emailVerificationToken: hashOpaqueToken(verificationToken),
      emailVerificationExpires: verificationExpires,
    });

    // Send verification email asynchronously (raw token goes in email; DB stores SHA-256 digest)
    sendVerificationEmail(user.email, verificationToken).catch((err) => {
      console.error("Failed to send verification email:", err);
    });

    const token = generateToken({
      userId: user.id,
      email: user.email,
      tokenVersion: (user as any).tokenVersion ?? 0,
    });

    return {
      user,
      token,
    };
  }

  async login(data: LoginInput) {
    const user = await authRepository.findByEmail(data.email);

    if (!user) {
      throw new AppError("Invalid email or password.", 401);
    }

    if (!user.password) {
      // OAuth-only account — no local password set
      throw new AppError("Invalid email or password.", 401);
    }

    const isPasswordValid = await comparePassword(data.password, user.password);

    if (!isPasswordValid) {
      throw new AppError("Invalid email or password.", 401);
    }

    const token = generateToken({
      userId: user.id,
      email: user.email,
      tokenVersion: (user as any).tokenVersion ?? 0,
    });

    return { user, token };
  }

  async getCurrentUser(userId: string) {
    const user = await authRepository.findById(userId);

    if (!user) {
      throw new AppError("User not found.", 404);
    }

    // Auto-downgrade if subscription period has expired
    if (user.plan === "premium" && !isUserPremium(user)) {
      user.plan = "free";
      user.razorpaySubscriptionId = null;
      user.planExpiresAt = null;
      await user.save();
    }

    return user;
  }

  async findOrCreateOAuthUser(profile: {
    googleId: string;
    email: string;
    name: string;
    avatar?: string;
    emailVerified?: boolean;
  }) {
    if (profile.emailVerified === false) {
      throw new AppError("Google account email is not verified.", 403);
    }

    const normalizedEmail = profile.email.toLowerCase();

    // Check by googleId first
    let user = await authRepository.findByGoogleId(profile.googleId);
    if (user) return user;

    // Check by email (link accounts; wipe unverified local password to prevent pre-hijack)
    const existingUser = await authRepository.findByEmail(normalizedEmail);
    if (existingUser) {
      const clearUnverifiedPassword = !existingUser.isEmailVerified;
      const linked = await authRepository.linkGoogleAccount(
        existingUser.id,
        profile.googleId,
        profile.avatar,
        clearUnverifiedPassword,
      );
      return linked ?? existingUser;
    }

    // New user
    return authRepository.createOAuthUser({ ...profile, email: normalizedEmail });
  }

  async verifyEmail(token: string) {
    if (!token) {
      throw new AppError("Verification token is required.", 400);
    }

    const user = await authRepository.findByVerificationToken(hashOpaqueToken(token));
    if (!user) {
      throw new AppError("Verification link is invalid or has expired.", 400);
    }

    await authRepository.markEmailVerified(user.id);
    return user;
  }

  async resendVerificationEmail(userId: string) {
    const user = await authRepository.findById(userId);
    if (!user) {
      throw new AppError("User not found.", 404);
    }

    if (user.isEmailVerified) {
      throw new AppError("Email is already verified.", 400);
    }

    const verificationToken = crypto.randomBytes(32).toString("hex");
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await authRepository.setVerificationToken(
      userId,
      hashOpaqueToken(verificationToken),
      verificationExpires,
    );

    await sendVerificationEmail(user.email, verificationToken);

    return { success: true, message: "Verification email sent successfully." };
  }

  async forgotPassword(email: string) {
    const user = await authRepository.findByEmail(email.toLowerCase());
    if (!user) {
      // Never reveal account existence on password reset requests.
      return {
        message: "If an account exists with that email, a password reset link has been sent.",
      };
    }

    const resetToken = crypto.randomBytes(32).toString("hex");
    const resetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await authRepository.setPasswordResetToken(
      user.id,
      hashOpaqueToken(resetToken),
      resetExpires,
    );

    sendPasswordResetEmail(user.email, resetToken).catch((err) => {
      console.error("Failed to send password reset email:", err);
    });

    return {
      message: "If an account exists with that email, a password reset link has been sent.",
    };
  }

  async resetPassword(rawToken: string, newPassword: string) {
    if (!rawToken) {
      throw new AppError("Reset token is required.", 400);
    }

    const user = await authRepository.findByPasswordResetToken(hashOpaqueToken(rawToken));
    if (!user) {
      throw new AppError("Reset link is invalid or has expired.", 400);
    }

    const hashedPassword = await hashPassword(newPassword);
    await authRepository.resetPasswordAndRevokeSessions(user.id, hashedPassword);

    return {
      message: "Password has been reset successfully. You can now sign in.",
    };
  }
}

export const authService = new AuthService();
