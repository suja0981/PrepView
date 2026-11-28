import type { Types } from "mongoose";
import { InterviewModel } from "./interview.model";
import { CreateInterviewInput } from "./interview.validation";
import { QuestionModel } from "./question.model";
import { AnswerModel } from "./answer.model";
import { EvaluationModel } from "./evaluation.model";
import { ReportModel } from "../report/report.model";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

class InterviewRepository {
  async create(userId: string, Interview: CreateInterviewInput) {
    return InterviewModel.create({
      userId,
      ...Interview,
      questionsAsked: 0,
      startedAt: new Date(),
    });
  }

  async findById(id: string) {
    return InterviewModel.findById(id);
  }

  async findByUser(userId: string) {
    return InterviewModel.find({ userId }).sort({
      createdAt: -1,
    });
  }

  async markCompleted(id: string) {
    return InterviewModel.findByIdAndUpdate(
      id,
      {
        status: "completed",
        endedAt: new Date(),
      },
      {
        new: true,
      },
    );
  }

  async deleteCascadeByIds(interviewIds: (string | Types.ObjectId)[]) {
    if (interviewIds.length === 0) return;
    await Promise.all([
      ReportModel.deleteMany({ interviewId: { $in: interviewIds } }),
      EvaluationModel.deleteMany({ interviewId: { $in: interviewIds } }),
      AnswerModel.deleteMany({ interviewId: { $in: interviewIds } }),
      QuestionModel.deleteMany({ interviewId: { $in: interviewIds } }),
      InterviewModel.deleteMany({ _id: { $in: interviewIds } }),
    ]);
  }

  async findByUserPaginated(
    userId: string,
    options: {
      page: number;
      limit: number;
      status?: string;
      type?: string;
      difficulty?: string;
      q?: string;
    }
  ) {
    const { page, limit, status, type, difficulty, q } = options;
    const filter: Record<string, any> = { userId };
    if (status) filter.status = status;
    if (type) filter.type = type;
    if (difficulty) filter.difficulty = difficulty;
    if (q?.trim()) {
      const rx = new RegExp(escapeRegex(q.trim()), "i");
      filter.$or = [{ role: rx }, { company: rx }, { techStacks: rx }];
    }

    const [interviews, total] = await Promise.all([
      InterviewModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      InterviewModel.countDocuments(filter),
    ]);

    return { interviews, total, page, limit, totalPages: Math.ceil(total / limit) };
  }
}

export const interviewRepository = new InterviewRepository();
