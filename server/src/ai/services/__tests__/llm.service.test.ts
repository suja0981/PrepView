import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const { groqCreateMock } = vi.hoisted(() => ({
  groqCreateMock: vi.fn(),
}));

vi.mock("groq-sdk", () => ({
  default: class MockGroq {
    chat = { completions: { create: groqCreateMock } };
  },
}));

vi.mock("../../../config/env", () => ({
  env: {
    GROQ_API_KEY: "gsk_mock_valid",
    GROQ_FAST_MODEL: "qwen/qwen3.8-27b",
    GROQ_SMART_MODEL: "openai/gpt-oss-120b",
    GEMINI_API_KEY: "gemini_mock_valid",
    OPENROUTER_API_KEY: "",
    CEREBRAS_API_KEY: "",
    OLLAMA_BASE_URL: "",
    OLLAMA_MODEL: "llama3.2",
    CLIENT_URL: "http://localhost:5173",
  },
}));

vi.mock("../../../config/logger", () => ({
  logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn() },
}));

import { callGroqFast, stripJsonWrapper } from "../llm.service";
import { AppError } from "../../../shared/errors/app-error";

describe("llm.service", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("stripJsonWrapper strips <think> tags and markdown fences", () => {
    const raw = '<think>reasoning here</think>\n```json\n{"ok":true}\n```';
    expect(stripJsonWrapper(raw)).toBe('{"ok":true}');
  });

  it("falls back to Gemini when all Groq models rate-limit (429)", async () => {
    groqCreateMock.mockRejectedValue(Object.assign(new Error("Rate limit"), { status: 429 }));

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: '{"source":"gemini-fallback"}' }] } }],
      }),
    });
    globalThis.fetch = fetchMock as any;

    const result = await callGroqFast("Return JSON");
    expect(result).toEqual({ source: "gemini-fallback" });
    expect(groqCreateMock).toHaveBeenCalledTimes(2); // qwen/qwen3.8-27b + openai/gpt-oss-20b
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("throws AppError 429 when every configured provider rate-limits", async () => {
    groqCreateMock.mockRejectedValue(Object.assign(new Error("Groq 429"), { status: 429 }));
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      text: async () => "Quota exceeded",
    }) as any;

    await expect(callGroqFast("Return JSON")).rejects.toThrowError(
      new AppError(
        "AI service is temporarily rate-limited across available providers. Please wait a moment and try again.",
        429,
      ),
    );
  });
});
