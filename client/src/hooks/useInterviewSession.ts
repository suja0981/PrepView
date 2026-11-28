import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getApiErrorMessage } from "@/api/axios";
import { getInterview, submitAnswer, transcribeAudio } from "@/api/interview.api";
import { MAX_QUESTIONS, type EvaluationSummary, type Interview, type Question } from "@/types/interview";
import { useSpeechRecognition } from "./useSpeechRecognition";
import { useTimer } from "./useTimer";
import { useAudioRecorder } from "./useAudioRecorder";

export type InterviewStatus =
  | "idle"
  | "speaking"
  | "listening"
  | "feedback"
  | "submitting"
  | "completed";

const MIN_SPOKEN_WORDS = 5;

export const useInterviewSession = (interviewId: string) => {
  const navigate = useNavigate();
  const [status, setStatus] = useState<InterviewStatus>("idle");
  const [interview, setInterview] = useState<Interview | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [maxQuestions, setMaxQuestions] = useState(MAX_QUESTIONS);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [questionNumber, setQuestionNumber] = useState(1);

  const [pendingEvaluation, setPendingEvaluation] = useState<EvaluationSummary | null>(null);
  const [pendingNextQuestion, setPendingNextQuestion] = useState<Question | null>(null);
  const [pendingIsFollowUp, setPendingIsFollowUp] = useState(false);

  const {
    isListening,
    transcript,
    speechError,
    speechErrorMessage,
    startListening,
    stopListening,
    resetTranscript,
    isSupported: isSpeechSupported,
  } = useSpeechRecognition();

  const { seconds, start: startTimer, stop: stopTimer, reset: resetTimer } = useTimer();
  const { startRecording, stopRecording, clearAudio } = useAudioRecorder();

  const spokenWordCount = transcript.trim() ? transcript.trim().split(/\s+/).length : 0;
  const isAnswerReady = spokenWordCount >= MIN_SPOKEN_WORDS;

  useEffect(() => {
    let active = true;
    const fetchSession = async () => {
      try {
        setIsLoading(true);
        const res = await getInterview(interviewId);
        if (!active) return;

        const maxQ = res.data.maxQuestions ?? MAX_QUESTIONS;
        setMaxQuestions(maxQ);
        setInterview(res.data.interview);
        setCurrentQuestion(res.data.currentQuestion);

        if (res.data.interview.status === "completed") {
          setStatus("completed");
          navigate(`/interview/${interviewId}/report`, { replace: true });
        } else {
          if ((res.data.interview.questionsAsked || 0) > 0) {
            setQuestionNumber(Math.min(maxQ, (res.data.interview.questionsAsked || 0) + 1));
          }
          setStatus("idle");
        }
      } catch (err: unknown) {
        if (!active) return;
        setError(getApiErrorMessage(err, "Failed to load interview session"));
      } finally {
        if (active) setIsLoading(false);
      }
    };

    fetchSession();
    return () => {
      active = false;
    };
  }, [interviewId, navigate]);

  const startInterview = useCallback(() => {
    if (!currentQuestion) return;
    setStatus("listening");
    startTimer();
    startListening();
    startRecording();
  }, [currentQuestion, startTimer, startListening, startRecording]);

  const handleContinueToNext = useCallback(() => {
    if (!pendingNextQuestion) return;
    setCurrentQuestion(pendingNextQuestion);
    setQuestionNumber((n) => n + 1);
    setPendingEvaluation(null);
    setPendingNextQuestion(null);
    setPendingIsFollowUp(false);
    resetTranscript();
    resetTimer();
    clearAudio();
    setStatus("listening");
    startTimer();
    startListening();
    startRecording();
  }, [pendingNextQuestion, resetTranscript, resetTimer, clearAudio, startTimer, startListening, startRecording]);

  const handleSubmit = useCallback(async () => {
    if (!currentQuestion || status !== "listening" || !isAnswerReady) return;

    setStatus("submitting");
    stopTimer();
    stopListening();
    const recordedBlob = await stopRecording();

    let finalAnswer = transcript;
    const browserWordCount = finalAnswer.trim().split(/\s+/).filter(Boolean).length;
    if (recordedBlob && browserWordCount < 20) {
      try {
        const whisperRes = await transcribeAudio(recordedBlob);
        if (whisperRes.data?.transcript && whisperRes.data.transcript.trim().length > finalAnswer.length) {
          finalAnswer = whisperRes.data.transcript;
        }
      } catch {
        // Fallback to browser transcript if upload fails
      }
    }

    try {
      const res = await submitAnswer(interviewId, {
        questionId: currentQuestion._id,
        answer: finalAnswer || transcript,
        responseTime: seconds || 1,
      });

      const payload = res.data;
      if (payload.completed) {
        setStatus("completed");
        navigate(`/interview/${interviewId}/report`);
      } else {
        setPendingEvaluation(payload.evaluation);
        setPendingNextQuestion(payload.nextQuestion);
        setPendingIsFollowUp(Boolean(payload.isFollowUp));
        setStatus("feedback");
      }
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, "Failed to submit answer"));
      setStatus("listening");
      startTimer();
      startListening();
    }
  }, [
    currentQuestion,
    status,
    isAnswerReady,
    stopTimer,
    stopListening,
    stopRecording,
    transcript,
    interviewId,
    seconds,
    navigate,
    startTimer,
    startListening,
  ]);

  return {
    status,
    interview,
    currentQuestion,
    maxQuestions,
    setCurrentQuestion,
    isLoading,
    error,
    seconds,
    transcript,
    spokenWordCount,
    isAnswerReady,
    isListening,
    isSpeechSupported,
    speechError,
    speechErrorMessage,
    questionNumber,
    pendingEvaluation,
    pendingNextQuestion,
    pendingIsFollowUp,
    startInterview,
    handleSubmit,
    handleContinueToNext,
  };
};
