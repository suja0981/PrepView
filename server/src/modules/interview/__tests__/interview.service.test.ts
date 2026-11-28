import { describe, it, expect, vi, beforeEach } from "vitest";
import { interviewService } from "../interview.service";
import { User } from "../../user/user.model";
import { interviewRepository } from "../interview.repository";
import { AppError } from "../../../shared/errors/app-error";

vi.mock("../../user/user.model", () => ({
  User: {
    findById: vi.fn(),
  },
}));

vi.mock("../interview.model", () => ({
  InterviewModel: {
    countDocuments: vi.fn(),
  },
}));

vi.mock("../interview.repository", () => ({
  interviewRepository: {
    create: vi.fn(),
    findById: vi.fn(),
    deleteCascadeByIds: vi.fn(),
    findByUserPaginated: vi.fn(),
  },
}));

vi.mock("../question.repository", () => ({
  questionRepository: {
    create: vi.fn(),
    findById: vi.fn(),
    findByInterview: vi.fn(),
  },
}));

vi.mock("../answer.repository", () => ({
  answerRepository: {
    create: vi.fn(),
    findByQuestion: vi.fn(),
    findByInterview: vi.fn(),
  },
}));

vi.mock("../evaluation.repository", () => ({
  evaluationRepository: {
    create: vi.fn(),
    findByInterview: vi.fn(),
  },
}));

vi.mock("../../../ai/services/evaluation.service", () => ({
  evaluateAnswer: vi.fn(),
}));

vi.mock("../../../ai/services/llm.service", () => ({
  callGroqFast: vi.fn().mockResolvedValue({
    question: "Explain Closures in JS",
    topic: "Javascript",
  }),
}));

vi.mock("../../../ai/services/question-retrieval.service", () => ({
  retrieveQuestions: vi.fn().mockResolvedValue([]),
}));

describe("InterviewService Plan Gating", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should block free user from creating voice interview", async () => {
    vi.mocked(User.findById).mockReturnValue({
      select: vi.fn().mockResolvedValue({ id: "free_user", plan: "free" }),
    } as any);

    await expect(
      interviewService.createInterview("free_user", {
        role: "Frontend Engineer",
        difficulty: "medium",
        type: "technical",
        mode: "voice",
      }),
    ).rejects.toThrowError(
      new AppError("Voice interviews are a Premium feature. Upgrade to continue.", 403, true),
    );
  });

  it("should block free user from selecting System Design type", async () => {
    vi.mocked(User.findById).mockReturnValue({
      select: vi.fn().mockResolvedValue({ id: "free_user", plan: "free" }),
    } as any);

    await expect(
      interviewService.createInterview("free_user", {
        role: "Software Engineer",
        difficulty: "medium",
        type: "system_design",
        mode: "text",
      }),
    ).rejects.toThrowError(
      new AppError("DSA and System Design interviews are Premium features. Upgrade to continue.", 403, true),
    );
  });

  it("should not create an orphan interview record if AI question generation fails", async () => {
    vi.mocked(User.findById).mockReturnValue({
      select: vi.fn().mockResolvedValue({ id: "pro_user", plan: "premium" }),
    } as any);
    const { callGroqFast } = await import("../../../ai/services/llm.service");
    vi.mocked(callGroqFast).mockRejectedValueOnce(new Error("Groq timeout"));

    await expect(
      interviewService.createInterview("pro_user", {
        role: "Backend Engineer",
        difficulty: "medium",
        type: "technical",
        mode: "text",
      }),
    ).rejects.toThrowError("Groq timeout");

    expect(interviewRepository.create).not.toHaveBeenCalled();
  });

  it("should enforce ownership check on getInterview", async () => {
    vi.mocked(interviewRepository.findById).mockResolvedValue({
      id: "int_1",
      userId: "owner_user",
    } as any);

    await expect(
      interviewService.getInterview("int_1", "attacker_user"),
    ).rejects.toThrowError(new AppError("Access denied.", 403));
  });

  it("should block free user from selecting Hard difficulty", async () => {
    vi.mocked(User.findById).mockReturnValue({
      select: vi.fn().mockResolvedValue({ id: "free_user", plan: "free" }),
    } as any);

    await expect(
      interviewService.createInterview("free_user", {
        role: "Software Engineer",
        difficulty: "hard",
        type: "technical",
        mode: "text",
      }),
    ).rejects.toThrowError(
      new AppError("Hard difficulty is a Premium feature. Upgrade to continue.", 403, true),
    );
  });

  it("should block user with expired planExpiresAt from creating voice interview", async () => {
    vi.mocked(User.findById).mockReturnValue({
      select: vi.fn().mockResolvedValue({
        id: "expired_user",
        plan: "premium",
        planExpiresAt: new Date(Date.now() - 60_000),
      }),
    } as any);

    await expect(
      interviewService.createInterview("expired_user", {
        role: "Backend Engineer",
        difficulty: "medium",
        type: "technical",
        mode: "voice",
      }),
    ).rejects.toThrowError(
      new AppError("Voice interviews are a Premium feature. Upgrade to continue.", 403, true),
    );
  });

  it("submitAnswer should reject already completed interviews (409)", async () => {
    vi.mocked(interviewRepository.findById).mockResolvedValue({
      id: "int_done",
      userId: "owner_1",
      status: "completed",
    } as any);

    await expect(
      interviewService.submitAnswer(
        "int_done",
        { questionId: "q1", answer: "Valid answer text", responseTime: 10 },
        "owner_1",
      ),
    ).rejects.toThrowError(new AppError("This interview has already been completed.", 409));
  });

  it("submitAnswer should reject question belonging to another interview (400)", async () => {
    const { questionRepository } = await import("../question.repository");
    vi.mocked(interviewRepository.findById).mockResolvedValue({
      id: "int_1",
      userId: "owner_1",
      status: "in_progress",
    } as any);
    vi.mocked(questionRepository.findById).mockResolvedValue({
      id: "q_other",
      interviewId: "int_other",
    } as any);

    await expect(
      interviewService.submitAnswer(
        "int_1",
        { questionId: "q_other", answer: "Valid answer text", responseTime: 10 },
        "owner_1",
      ),
    ).rejects.toThrowError(new AppError("Question does not belong to this interview.", 400));
  });

  it("submitAnswer should not persist AnswerModel if evaluateAnswer fails", async () => {
    const { questionRepository } = await import("../question.repository");
    const { answerRepository } = await import("../answer.repository");
    const { evaluateAnswer } = await import("../../../ai/services/evaluation.service");

    vi.mocked(interviewRepository.findById).mockResolvedValue({
      id: "int_1",
      userId: "owner_1",
      status: "in_progress",
      role: "Backend Engineer",
      type: "technical",
      difficulty: "medium",
      mode: "text",
    } as any);
    vi.mocked(questionRepository.findById).mockResolvedValue({
      id: "q1",
      interviewId: "int_1",
      question: "Explain event loop",
    } as any);
    vi.mocked(answerRepository.findByQuestion).mockResolvedValue(null);
    vi.mocked(evaluateAnswer).mockRejectedValueOnce(new Error("AI outage"));

    await expect(
      interviewService.submitAnswer(
        "int_1",
        { questionId: "q1", answer: "Valid answer text", responseTime: 10 },
        "owner_1",
      ),
    ).rejects.toThrowError("AI outage");

    expect(answerRepository.create).not.toHaveBeenCalled();
  });

  it("deleteInterview enforces ownership (403) and cascades deletion for owner", async () => {
    vi.mocked(interviewRepository.findById).mockResolvedValue({
      _id: "int_1",
      userId: "owner_1",
    } as any);

    await expect(
      interviewService.deleteInterview("int_1", "attacker"),
    ).rejects.toThrowError(new AppError("Access denied.", 403));
    expect(interviewRepository.deleteCascadeByIds).not.toHaveBeenCalled();

    const res = await interviewService.deleteInterview("int_1", "owner_1");
    expect(res).toEqual({ deleted: true });
    expect(interviewRepository.deleteCascadeByIds).toHaveBeenCalledWith(["int_1"]);
  });
});
