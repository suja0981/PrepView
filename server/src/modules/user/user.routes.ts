import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../shared/middleware/auth.middleware";
import { validate } from "../../shared/middleware/validate";
import { authRateLimit } from "../../shared/middleware/rate-limit.middleware";
import { getProfile, updateProfile, changePassword, deleteAccount } from "./user.controller";

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(50).optional(),
  avatar: z.string().url("Invalid avatar URL").max(500).nullable().optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "New password must be at least 8 characters").max(100),
});

const userRouter = Router();
userRouter.use(authenticate);

userRouter.get("/profile", getProfile);
userRouter.patch("/profile", validate(updateProfileSchema), updateProfile);
userRouter.post("/change-password", authRateLimit, validate(changePasswordSchema), changePassword);
userRouter.delete("/account", deleteAccount);

export { userRouter };
