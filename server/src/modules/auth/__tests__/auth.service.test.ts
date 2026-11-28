import { describe, it, expect, vi, beforeEach } from "vitest";
import { authService } from "../auth.service";
import { authRepository } from "../auth.repository";
import { AppError } from "../../../shared/errors/app-error";

// Mock dependencies cleanly
vi.mock("../auth.repository", () => ({
  authRepository: {
    findByEmail: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    findByGoogleId: vi.fn(),
    linkGoogleAccount: vi.fn(),
    createOAuthUser: vi.fn(),
    findByVerificationToken: vi.fn(),
    setVerificationToken: vi.fn(),
    markEmailVerified: vi.fn(),
    setPasswordResetToken: vi.fn(),
    findByPasswordResetToken: vi.fn(),
    resetPasswordAndRevokeSessions: vi.fn(),
  },
}));

vi.mock("../../../shared/utils/mail", () => ({
  sendVerificationEmail: vi.fn().mockResolvedValue(undefined),
  sendPasswordResetEmail: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../../../shared/utils/password", () => ({
  hashPassword: vi.fn().mockResolvedValue("hashed_secret_123"),
  comparePassword: vi.fn(),
}));

vi.mock("../../../shared/utils/jwt", () => ({
  generateToken: vi.fn().mockReturnValue("mocked_jwt_token_456"),
}));

import { comparePassword } from "../../../shared/utils/password";

describe("AuthService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("register", () => {
    it("should throw AppError 409 if email already exists", async () => {
      vi.mocked(authRepository.findByEmail).mockResolvedValue({ id: "user_1", email: "test@example.com" } as any);

      await expect(
        authService.register({ name: "Alex", email: "test@example.com", password: "Password123" }),
      ).rejects.toThrowError(new AppError("Email already exists.", 409));
    });

    it("should hash password, create user, and return user with token", async () => {
      vi.mocked(authRepository.findByEmail).mockResolvedValue(null);
      vi.mocked(authRepository.create).mockResolvedValue({
        id: "user_100",
        name: "Alex",
        email: "alex@example.com",
        password: "hashed_secret_123",
      } as any);

      const result = await authService.register({
        name: "Alex",
        email: "alex@example.com",
        password: "Password123",
      });

      expect(authRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Alex",
          email: "alex@example.com",
          password: "hashed_secret_123",
          emailVerificationToken: expect.any(String),
          emailVerificationExpires: expect.any(Date),
        }),
      );
      expect(result.token).toBe("mocked_jwt_token_456");
      expect(result.user.id).toBe("user_100");
    });
  });

  describe("verifyEmail", () => {
    it("should throw AppError 400 if token is invalid or expired", async () => {
      vi.mocked(authRepository.findByVerificationToken).mockResolvedValue(null);

      await expect(authService.verifyEmail("invalid_token")).rejects.toThrowError(
        new AppError("Verification link is invalid or has expired.", 400),
      );
    });

    it("should mark email verified when valid token is provided", async () => {
      vi.mocked(authRepository.findByVerificationToken).mockResolvedValue({
        id: "user_1",
        email: "alex@example.com",
      } as any);

      const result = await authService.verifyEmail("valid_token");
      expect(authRepository.markEmailVerified).toHaveBeenCalledWith("user_1");
      expect(result.id).toBe("user_1");
    });
  });

  describe("resendVerificationEmail", () => {
    it("should throw AppError 404 if user not found", async () => {
      vi.mocked(authRepository.findById).mockResolvedValue(null);

      await expect(authService.resendVerificationEmail("nonexistent_id")).rejects.toThrowError(
        new AppError("User not found.", 404),
      );
    });

    it("should throw AppError 400 if email is already verified", async () => {
      vi.mocked(authRepository.findById).mockResolvedValue({
        id: "user_1",
        email: "alex@example.com",
        isEmailVerified: true,
      } as any);

      await expect(authService.resendVerificationEmail("user_1")).rejects.toThrowError(
        new AppError("Email is already verified.", 400),
      );
    });

    it("should generate a new token and dispatch email if unverified", async () => {
      vi.mocked(authRepository.findById).mockResolvedValue({
        id: "user_1",
        email: "alex@example.com",
        isEmailVerified: false,
      } as any);

      const result = await authService.resendVerificationEmail("user_1");
      expect(authRepository.setVerificationToken).toHaveBeenCalledWith(
        "user_1",
        expect.any(String),
        expect.any(Date),
      );
      expect(result.success).toBe(true);
    });
  });

  describe("login", () => {
    it("should throw AppError 401 if user does not exist", async () => {
      vi.mocked(authRepository.findByEmail).mockResolvedValue(null);

      await expect(
        authService.login({ email: "nonexistent@example.com", password: "Password123" }),
      ).rejects.toThrowError(new AppError("Invalid email or password.", 401));
    });

    it("should throw AppError 401 if password check fails", async () => {
      vi.mocked(authRepository.findByEmail).mockResolvedValue({
        id: "user_1",
        email: "user@example.com",
        password: "hashed_password",
      } as any);
      vi.mocked(comparePassword).mockResolvedValue(false);

      await expect(
        authService.login({ email: "user@example.com", password: "wrong_password" }),
      ).rejects.toThrowError(new AppError("Invalid email or password.", 401));
    });

    it("should return user and token on valid credentials", async () => {
      const mockUser = {
        id: "user_1",
        email: "user@example.com",
        password: "hashed_password",
      };
      vi.mocked(authRepository.findByEmail).mockResolvedValue(mockUser as any);
      vi.mocked(comparePassword).mockResolvedValue(true);

      const result = await authService.login({ email: "user@example.com", password: "correct_password" });

      expect(result.token).toBe("mocked_jwt_token_456");
      expect(result.user.email).toBe("user@example.com");
    });
  });

  describe("forgotPassword & resetPassword", () => {
    it("should return generic success message without saving token for unknown email", async () => {
      vi.mocked(authRepository.findByEmail).mockResolvedValue(null);

      const res = await authService.forgotPassword("missing@example.com");
      expect(res.message).toContain("If an account exists");
      expect(authRepository.setPasswordResetToken).not.toHaveBeenCalled();
    });

    it("should store hashed reset token for existing user", async () => {
      vi.mocked(authRepository.findByEmail).mockResolvedValue({
        id: "user_1",
        email: "user@example.com",
      } as any);

      const res = await authService.forgotPassword("user@example.com");
      expect(res.message).toContain("If an account exists");
      expect(authRepository.setPasswordResetToken).toHaveBeenCalledWith(
        "user_1",
        expect.stringMatching(/^[a-f0-9]{64}$/),
        expect.any(Date),
      );
    });

    it("should reject invalid or expired password reset token", async () => {
      vi.mocked(authRepository.findByPasswordResetToken).mockResolvedValue(null);

      await expect(authService.resetPassword("bad_token", "NewPass123")).rejects.toThrowError(
        new AppError("Reset link is invalid or has expired.", 400),
      );
    });

    it("should hash new password and revoke sessions on valid reset token", async () => {
      vi.mocked(authRepository.findByPasswordResetToken).mockResolvedValue({
        id: "user_1",
        email: "user@example.com",
      } as any);

      const res = await authService.resetPassword("raw_valid_token", "NewPass123");
      expect(authRepository.findByPasswordResetToken).toHaveBeenCalledWith(
        expect.stringMatching(/^[a-f0-9]{64}$/),
      );
      expect(authRepository.resetPasswordAndRevokeSessions).toHaveBeenCalledWith(
        "user_1",
        "hashed_secret_123",
      );
      expect(res.message).toContain("reset successfully");
    });
  });

  describe("findOrCreateOAuthUser", () => {
    it("should reject unverified Google email", async () => {
      await expect(
        authService.findOrCreateOAuthUser({
          googleId: "g_123",
          email: "user@example.com",
          name: "User",
          emailVerified: false,
        }),
      ).rejects.toThrowError(new AppError("Google account email is not verified.", 403));
    });

    it("should clear unverified local password when linking Google account", async () => {
      vi.mocked(authRepository.findByGoogleId).mockResolvedValue(null);
      vi.mocked(authRepository.findByEmail).mockResolvedValue({
        id: "user_unverified",
        email: "victim@example.com",
        isEmailVerified: false,
      } as any);
      vi.mocked(authRepository.linkGoogleAccount).mockResolvedValue({
        id: "user_unverified",
        email: "victim@example.com",
        isEmailVerified: true,
      } as any);

      await authService.findOrCreateOAuthUser({
        googleId: "g_123",
        email: "VICTIM@example.com",
        name: "Victim",
        avatar: "https://example.com/a.png",
        emailVerified: true,
      });

      expect(authRepository.linkGoogleAccount).toHaveBeenCalledWith(
        "user_unverified",
        "g_123",
        "https://example.com/a.png",
        true,
      );
    });
  });
});
