import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { createApp } from "../../../app";
import { generateToken } from "../../../shared/utils/jwt";
import { User } from "../../user/user.model";
import { analyzeResume } from "../../../ai/services/resume.service";

vi.mock("../../user/user.model", () => ({
  User: {
    findById: vi.fn(),
    findByIdAndUpdate: vi.fn(),
  },
}));

vi.mock("../../../ai/services/resume.service", () => ({
  analyzeResume: vi.fn(),
}));

const app = createApp();
const authCookie = `token=${generateToken({ userId: "user_1", email: "user@example.com" })}`;

describe("Resume Routes (Supertest Integration)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 without authentication", async () => {
    const res = await request(app).post("/api/v1/resume/analyze");
    expect(res.status).toBe(401);
  });

  it("returns 400 when resume file is missing", async () => {
    const res = await request(app)
      .post("/api/v1/resume/analyze")
      .set("Cookie", authCookie)
      .field("jobDescription", "Looking for a TypeScript engineer with Node.js, React, and MongoDB experience.");

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe("Resume file is required");
  });

  it("enforces daily free limit (403) without polluting PaymentLog", async () => {
    const today = new Date().toISOString().slice(0, 10);
    vi.mocked(User.findById).mockReturnValue({
      select: vi.fn().mockResolvedValue({
        plan: "free",
        dailyResumeUsage: { date: today, count: 10 },
      }),
    } as any);

    const res = await request(app)
      .post("/api/v1/resume/analyze")
      .set("Cookie", authCookie)
      .field("jobDescription", "Looking for a TypeScript engineer with Node.js, React, and MongoDB experience.")
      .attach("resume", Buffer.from("Senior engineer resume text ".repeat(10)), {
        filename: "resume.txt",
        contentType: "text/plain",
      });

    expect(res.status).toBe(403);
    expect(res.body.upgradeRequired).toBe(true);
    expect(analyzeResume).not.toHaveBeenCalled();
  });

  it("analyzes TXT resume and increments dailyResumeUsage for free user", async () => {
    const today = new Date().toISOString().slice(0, 10);
    vi.mocked(User.findById).mockReturnValue({
      select: vi.fn().mockResolvedValue({
        plan: "free",
        dailyResumeUsage: { date: today, count: 2 },
      }),
    } as any);
    vi.mocked(User.findByIdAndUpdate).mockResolvedValue({} as any);
    vi.mocked(analyzeResume).mockResolvedValue({
      atsScore: 78,
      matchedSkills: ["TypeScript"],
      missingSkills: ["Redis"],
      summary: "Strong fit.",
      suggestions: [],
      talkingPoints: [],
      possibleQuestions: [],
    });

    const res = await request(app)
      .post("/api/v1/resume/analyze")
      .set("Cookie", authCookie)
      .field("jobDescription", "Looking for a TypeScript engineer with Node.js, React, and MongoDB experience.")
      .attach("resume", Buffer.from("Experienced TypeScript and Node.js engineer ".repeat(6)), {
        filename: "resume.txt",
        contentType: "text/plain",
      });

    expect(res.status).toBe(200);
    expect(res.body.data.atsScore).toBe(78);
    expect(User.findByIdAndUpdate).toHaveBeenCalledWith("user_1", {
      dailyResumeUsage: { date: today, count: 3 },
    });
  });
});
