import type { Request, Response } from "express";

import { AppError } from "../../shared/errors/app-error";
import { asyncHandler } from "../../shared/utils/async-handler";
import { interviewService } from "./interview.service";

export const createInterview = asyncHandler(
  async (req: Request, res: Response) => {
    const interview = await interviewService.createInterview(
      req.user!.userId,
      req.body,
    );

    res.status(201).json({
      success: true,
      message: "Interview created successfully.",
      data: interview,
    });
  },
);

export const getInterview = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!id || typeof id !== "string") {
      throw new AppError("Invalid interview ID", 400);
    }

    const data = await interviewService.getInterview(id, req.user!.userId);

    res.status(200).json({
      success: true,
      data,
    });
  },
);

export const getUserInterviews = asyncHandler(
  async (req: Request, res: Response) => {
    const interviews = await interviewService.getUserInterviews(
      req.user!.userId,
    );

    res.status(200).json({
      success: true,
      data: interviews,
    });
  },
);

export const submitAnswer = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;

    if (!id || typeof id !== "string") {
      throw new AppError("Invalid interview ID", 400);
    }

    const answer = await interviewService.submitAnswer(id, req.body, req.user!.userId);

    res.status(201).json({
      success: true,
      data: answer,
    });
  },
);

export const getInterviewReport = asyncHandler(async (req, res) => {
  const id = req.params.id;

  if (!id || typeof id !== "string") {
    throw new AppError("Invalid interview ID", 400);
  }

  const report = await interviewService.getInterviewReport(id, req.user!.userId);

  res.status(200).json({
    success: true,
    data: report,
  });
});

export const getInterviewDetails = asyncHandler(async (req, res) => {
  const id = req.params.id;

  if (!id || typeof id !== "string") {
    throw new AppError("Invalid interview ID", 400);
  }

  const interview = await interviewService.getInterviewDetails(id, req.user!.userId);

  res.status(200).json({
    success: true,
    data: interview,
  });
});

export const getUserInterviewsPaginated = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.userId;
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(20, Math.max(1, parseInt(req.query.limit as string) || 10));
  const { status, type, difficulty, q } = req.query as {
    status?: string;
    type?: string;
    difficulty?: string;
    q?: string;
  };

  const result = await interviewService.getUserInterviewsPaginated(userId, { page, limit, status, type, difficulty, q });
  res.json({ success: true, data: result });
});

export const deleteInterview = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  if (!id || typeof id !== "string") {
    throw new AppError("Invalid interview ID", 400);
  }
  await interviewService.deleteInterview(id, req.user!.userId);
  res.json({ success: true, message: "Interview deleted successfully." });
});

export const transcribeAudio = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError("No audio file provided", 400);
  }

  const { transcribeAudioFile } = await import("../../ai/services/whisper.service");
  const fs = await import("fs");

  try {
    const transcript = await transcribeAudioFile(req.file.path);
    fs.unlink(req.file.path, () => {});

    res.status(200).json({
      success: true,
      data: { transcript },
    });
  } catch (err) {
    if (req.file) fs.unlink(req.file.path, () => {});
    throw err;
  }
});

