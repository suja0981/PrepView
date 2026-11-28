import type { Question } from "@/types/interview";

interface QuestionCardProps {
  questionNumber: number;
  maxQuestions: number;
  question: Pick<Question, "question" | "topic" | "isFollowUp"> | null;
}

export function QuestionCard({ questionNumber, maxQuestions, question }: QuestionCardProps) {
  const ratio = Math.min(1, Math.max(1 / maxQuestions, questionNumber / maxQuestions));
  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="w-full bg-secondary h-1 overflow-hidden">
        <div
          className="bg-primary h-full origin-left transition-transform duration-300"
          style={{ transform: `scaleX(${ratio})` }}
        />
      </div>
      <div className="flex items-center justify-between border-b border-border px-5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Question <span className="font-mono tabular-nums">{questionNumber}</span> of{" "}
            <span className="font-mono tabular-nums">{maxQuestions}</span>
          </span>
          {question?.isFollowUp && (
            <span className="rounded-full bg-warning/10 border border-warning/20 px-2 py-0.5 text-[10px] font-medium text-warning">
              Follow-up
            </span>
          )}
        </div>
        <span className="text-[12px] text-muted-foreground capitalize">{question?.topic}</span>
      </div>
      <div className="px-5 py-4">
        <p className="text-sm leading-relaxed text-foreground">{question?.question}</p>
      </div>
    </div>
  );
}
