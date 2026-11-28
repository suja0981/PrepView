export const MAX_QUESTIONS = 12;

export interface CreateInterviewRequest {
  role: string;
  company?: string;
  techStacks?: string;
  difficulty: "easy" | "medium" | "hard";
  // Matches server: interview.validation.ts CreateInterviewSchema
  type: "technical" | "behavioral" | "system_design" | "mixed";
  mode: "voice" | "text";
}

export interface Question {
  _id: string;
  question: string;
  topic: string;
  difficulty: string;
  order: number;
  isFollowUp?: boolean;
}

export interface Interview {
  _id: string;
  role: string;
  company?: string | null;
  type: string;
  mode: "voice" | "text";
  difficulty: string;
  status: "pending" | "in_progress" | "completed";
  techStacks?: string | null;
  questionsAsked?: number;
  startedAt?: string | null;
  endedAt?: string | null;
  createdAt?: string;
}

export interface EvaluationSummary {
  overallScore: number;
  technicalAccuracy: number;
  reasoning: number;
  communication: number;
  feedback: string;
  weakTopics?: string[];
}

export interface ReportSummary {
  overallScore: number;
  technicalScore: number;
  communicationScore: number;
  reasoningScore: number;
  strengths: string[];
  improvements: string[];
  summary: string;
  shareToken?: string;
  createdAt?: string;
}

export interface QuestionDetail {
  _id: string;
  question: string;
  topic: string;
  difficulty: string;
  order: number;
  isFollowUp?: boolean;
  answer: { answer: string; responseTime?: number } | null;
  evaluation: EvaluationSummary | null;
}

export interface CreateInterviewResponse {
  success: boolean;
  message: string;
  data: {
    interview: Interview;
    question: Question;
    maxQuestions?: number;
  };
}
