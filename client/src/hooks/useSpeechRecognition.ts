import { useCallback, useEffect, useRef, useState } from "react";

export type SpeechError =
  | "not-supported"
  | "permission-denied"
  | "audio-capture"
  | "network"
  | "no-speech"
  | "unknown";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

type SpeechWindow = Window & {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
};

const ERROR_MESSAGES: Record<SpeechError, string> = {
  "not-supported": "Speech recognition is not supported in this browser. Use Chrome or Edge.",
  "permission-denied": "Microphone access was denied. Please allow microphone access and try again.",
  "audio-capture": "No microphone was found. Ensure a microphone is connected.",
  "network": "A network error occurred with speech recognition. Check your connection.",
  "no-speech": "No speech detected. Please speak closer to your microphone.",
  "unknown": "An unexpected error occurred with speech recognition.",
};

function getSpeechCtor(): SpeechRecognitionCtor | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as SpeechWindow;
  return w.SpeechRecognition || w.webkitSpeechRecognition;
}

export const useSpeechRecognition = () => {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [speechError, setSpeechError] = useState<SpeechError | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const shouldRestartRef = useRef(false);

  const isSupported = Boolean(getSpeechCtor());

  useEffect(() => {
    const SpeechRecognition = getSpeechCtor();
    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onstart = () => {
      setIsListening(true);
      setSpeechError(null);
    };

    recognition.onend = () => {
      setIsListening(false);
      if (shouldRestartRef.current) {
        try {
          recognition.start();
        } catch {
          // Already started
        }
      }
    };

    recognition.onerror = (event) => {
      const errorType = event.error;
      if (errorType === "no-speech" || errorType === "aborted") return;

      const mapped: SpeechError =
        errorType === "not-allowed"
          ? "permission-denied"
          : errorType === "audio-capture"
          ? "audio-capture"
          : errorType === "network"
          ? "network"
          : "unknown";

      setSpeechError(mapped);
      shouldRestartRef.current = false;
    };

    recognition.onresult = (event) => {
      let finalText = "";
      let interimText = "";
      for (let i = 0; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          finalText += event.results[i][0].transcript + " ";
        } else {
          interimText += event.results[i][0].transcript;
        }
      }
      setTranscript((finalText + interimText).trim());
    };

    recognitionRef.current = recognition;

    return () => {
      shouldRestartRef.current = false;
      try {
        recognition.stop();
      } catch {
        // Ignore stop errors on unmount
      }
    };
  }, []);

  const startListening = useCallback(() => {
    if (!recognitionRef.current) {
      setSpeechError("not-supported");
      return;
    }
    setSpeechError(null);
    shouldRestartRef.current = true;
    try {
      recognitionRef.current.start();
    } catch {
      // Ignore if already running
    }
  }, []);

  const stopListening = useCallback(() => {
    shouldRestartRef.current = false;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore if not running
      }
    }
  }, []);

  const resetTranscript = useCallback(() => {
    setTranscript("");
  }, []);

  return {
    isListening,
    transcript,
    speechError,
    speechErrorMessage: speechError ? ERROR_MESSAGES[speechError] : null,
    isSupported,
    startListening,
    stopListening,
    resetTranscript,
  };
};
