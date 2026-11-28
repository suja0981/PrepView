import { api } from "./axios";
import type {
  CreateInterviewRequest,
  CreateInterviewResponse,
  EvaluationSummary,
  Interview,
  Question,
  QuestionDetail,
  ReportSummary,
} from "@/types/interview";

export const createInterview = async (data: CreateInterviewRequest) => {
  const res = await api.post<CreateInterviewResponse>("/interviews", data);
  return res.data;
};

export const getInterview = async (id: string) => {
  const res = await api.get<{
    success: boolean;
    data: { interview: Interview; currentQuestion: Question | null; maxQuestions?: number };
  }>(`/interviews/${id}`);
  return res.data;
};

export const submitAnswer = async (
  interviewId: string,
  data: {
    questionId: string;
    answer: string;
    responseTime: number;
  },
) => {
  const res = await api.post<{
    success: boolean;
    data:
      | { completed: true; report: ReportSummary }
      | {
          completed: false;
          evaluation: EvaluationSummary;
          nextQuestion: Question;
          isFollowUp?: boolean;
        };
  }>(`/interviews/${interviewId}/answer`, data);
  return res.data;
};

export const getInterviewDetails = async (id: string) => {
  const res = await api.get<{
    success: boolean;
    data: { interview: Interview; questions: QuestionDetail[]; report: ReportSummary };
  }>(`/interviews/${id}/details`);
  return res.data;
};

export const deleteInterview = async (id: string) => {
  const res = await api.delete<{ success: boolean; message: string }>(`/interviews/${id}`);
  return res.data;
};

export const transcribeAudio = async (audioBlob: Blob) => {
  const formData = new FormData();
  formData.append("audio", audioBlob, "speech.webm");
  const res = await api.post<{ success: boolean; data: { transcript: string } }>(
    "/interviews/transcribe",
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return res.data;
};
