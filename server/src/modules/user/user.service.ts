import { userRepository } from "./user.repository";
import { hashPassword, comparePassword } from "../../shared/utils/password";
import { generateToken } from "../../shared/utils/jwt";
import { AppError } from "../../shared/errors/app-error";
import { User } from "./user.model";
import { InterviewModel } from "../interview/interview.model";
import { interviewRepository } from "../interview/interview.repository";
import { PaymentLog } from "../payment/payment.model";

class UserService {
  async getProfile(userId: string) {
    const user = await userRepository.findById(userId);
    if (!user) throw new AppError("User not found", 404);
    return user;
  }

  async updateProfile(userId: string, data: { name?: string; avatar?: string }) {
    const user = await userRepository.updateProfile(userId, data);
    if (!user) throw new AppError("User not found", 404);
    return user;
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await User.findById(userId).select("+password");
    if (!user) throw new AppError("User not found", 404);

    // OAuth users don't have a password
    if (!user.password) throw new AppError("Cannot change password for OAuth accounts", 400);

    const isValid = await comparePassword(currentPassword, user.password);
    if (!isValid) throw new AppError("Current password is incorrect", 400);

    const hashed = await hashPassword(newPassword);
    const updatedUser = await userRepository.changePassword(userId, hashed);
    const token = generateToken({
      userId,
      email: updatedUser?.email ?? user.email,
      tokenVersion: (updatedUser as any)?.tokenVersion ?? (user.tokenVersion ?? 0) + 1,
    });
    return { success: true, token };
  }

  async deleteAccount(userId: string) {
    const interviews = await InterviewModel.find({ userId }).select("_id").lean();
    const interviewIds = interviews.map((i) => i._id);

    await Promise.all([
      interviewRepository.deleteCascadeByIds(interviewIds),
      PaymentLog.deleteMany({ userId }),
    ]);

    await userRepository.deleteAccount(userId);
    return { success: true };
  }
}

export const userService = new UserService();
