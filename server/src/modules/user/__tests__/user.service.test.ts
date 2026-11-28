import { describe, it, expect, vi, beforeEach } from "vitest";
import { userService } from "../user.service";
import { userRepository } from "../user.repository";
import { User } from "../user.model";
import { InterviewModel } from "../../interview/interview.model";
import { interviewRepository } from "../../interview/interview.repository";
import { PaymentLog } from "../../payment/payment.model";
import { AppError } from "../../../shared/errors/app-error";

vi.mock("../user.repository", () => ({
  userRepository: {
    findById: vi.fn(),
    updateProfile: vi.fn(),
    changePassword: vi.fn(),
    deleteAccount: vi.fn(),
  },
}));

vi.mock("../user.model", () => ({
  User: { findById: vi.fn() },
}));

vi.mock("../../interview/interview.model", () => ({
  InterviewModel: { find: vi.fn() },
}));

vi.mock("../../interview/interview.repository", () => ({
  interviewRepository: { deleteCascadeByIds: vi.fn() },
}));

vi.mock("../../payment/payment.model", () => ({
  PaymentLog: { deleteMany: vi.fn() },
}));

describe("UserService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deleteAccount cascades deletion via interviewRepository and deletes payment logs", async () => {
    vi.mocked(InterviewModel.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([{ _id: "int_1" }, { _id: "int_2" }]),
      }),
    } as any);

    await userService.deleteAccount("user_1");

    expect(interviewRepository.deleteCascadeByIds).toHaveBeenCalledWith(["int_1", "int_2"]);
    expect(PaymentLog.deleteMany).toHaveBeenCalledWith({ userId: "user_1" });
    expect(userRepository.deleteAccount).toHaveBeenCalledWith("user_1");
  });

  it("changePassword rejects OAuth-only users lacking a local password", async () => {
    vi.mocked(User.findById).mockReturnValue({
      select: vi.fn().mockResolvedValue({ id: "oauth_u", password: null }),
    } as any);

    await expect(
      userService.changePassword("oauth_u", "oldPass123", "newPass123"),
    ).rejects.toThrowError(new AppError("Cannot change password for OAuth accounts", 400));
  });
});
