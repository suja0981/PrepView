import Groq from "groq-sdk";
import { env } from "../../config/env";
import { logger } from "../../config/logger";
import { AppError } from "../../shared/errors/app-error";

type AiTier = "fast" | "smart";

interface ProviderCandidate {
  name: string;
  model: string;
  run: (prompt: string, temperature: number) => Promise<string>;
}

function cleanSecret(val?: string): string {
  return (val ?? "").trim().replace(/^["']|["']$/g, "");
}

/** Strip <think> blocks and markdown code fences before JSON.parse. */
export function stripJsonWrapper(text: string): string {
  return text
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/, "")
    .trim();
}

function parseJsonResponse(raw: string): any {
  const cleaned = stripJsonWrapper(raw);
  if (!cleaned) throw new Error("Empty JSON response");
  return JSON.parse(cleaned);
}

function extractStatusCode(err: unknown): number | undefined {
  const e = err as any;
  return typeof e?.status === "number" ? e.status : undefined;
}

async function callGroqModel(apiKey: string, model: string, prompt: string, temperature: number): Promise<string> {
  const client = new Groq({ apiKey });
  const response = await client.chat.completions.create({
    model,
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
    temperature,
  });
  return response.choices[0]?.message?.content ?? "";
}

async function callOpenAICompatible(
  baseUrl: string,
  apiKey: string | undefined,
  model: string,
  prompt: string,
  temperature: number,
  extraHeaders: Record<string, string> = {},
): Promise<string> {
  const res = await fetch(`${baseUrl.replace(/\/+$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      ...extraHeaders,
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      temperature,
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw Object.assign(new Error(`HTTP ${res.status}: ${body.slice(0, 200)}`), { status: res.status });
  }
  const data = (await res.json()) as any;
  return data?.choices?.[0]?.message?.content ?? "";
}

async function callGeminiModel(apiKey: string, model: string, prompt: string, temperature: number): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw Object.assign(new Error(`Gemini HTTP ${res.status}: ${body.slice(0, 200)}`), { status: res.status });
  }
  const data = (await res.json()) as any;
  return data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
}

function buildProviderChain(tier: AiTier): ProviderCandidate[] {
  const candidates: ProviderCandidate[] = [];

  const groqKey = cleanSecret(env.GROQ_API_KEY || process.env.GROQ_API_KEY);
  if (groqKey && groqKey !== "gsk_dummy_test_key") {
    const groqModels =
      tier === "fast"
        ? [env.GROQ_FAST_MODEL, "openai/gpt-oss-20b", "qwen/qwen3.8-27b"]
        : [env.GROQ_SMART_MODEL, "qwen/qwen3.8-27b", "openai/gpt-oss-20b"];

    for (const model of Array.from(new Set(groqModels.filter(Boolean)))) {
      candidates.push({
        name: "groq",
        model,
        run: (prompt, temp) => callGroqModel(groqKey, model, prompt, temp),
      });
    }
  }

  const cerebrasKey = cleanSecret(env.CEREBRAS_API_KEY || process.env.CEREBRAS_API_KEY);
  if (cerebrasKey) {
    const cerebrasModel = tier === "fast" ? "llama3.1-8b" : "llama-3.3-70b";
    candidates.push({
      name: "cerebras",
      model: cerebrasModel,
      run: (prompt, temp) =>
        callOpenAICompatible("https://api.cerebras.ai/v1", cerebrasKey, cerebrasModel, prompt, temp),
    });
  }

  const geminiKey = cleanSecret(env.GEMINI_API_KEY || process.env.GEMINI_API_KEY);
  if (geminiKey && geminiKey !== "dummy_gemini_key") {
    const geminiModels =
      tier === "fast"
        ? ["gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-3.8-flash"]
        : ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-flash-lite-latest"];
    for (const model of geminiModels) {
      candidates.push({
        name: "gemini",
        model,
        run: (prompt, temp) => callGeminiModel(geminiKey, model, prompt, temp),
      });
    }
  }

  const openrouterKey = cleanSecret(env.OPENROUTER_API_KEY || process.env.OPENROUTER_API_KEY);
  if (openrouterKey) {
    candidates.push({
      name: "openrouter",
      model: "openrouter/free",
      run: (prompt, temp) =>
        callOpenAICompatible("https://openrouter.ai/api/v1", openrouterKey, "openrouter/free", prompt, temp, {
          "HTTP-Referer": env.CLIENT_URL,
          "X-Title": "PrepView",
        }),
    });
  }

  const ollamaUrl = cleanSecret(env.OLLAMA_BASE_URL || process.env.OLLAMA_BASE_URL);
  if (ollamaUrl) {
    const ollamaModel = env.OLLAMA_MODEL || "llama3.2";
    candidates.push({
      name: "ollama",
      model: ollamaModel,
      run: (prompt, temp) =>
        callOpenAICompatible(`${ollamaUrl.replace(/\/+$/, "")}/v1`, undefined, ollamaModel, prompt, temp),
    });
  }

  return candidates;
}

async function runWithFallback(tier: AiTier, prompt: string): Promise<any> {
  const candidates = buildProviderChain(tier);
  if (candidates.length === 0) {
    throw new AppError(
      "No AI provider configured. Set GROQ_API_KEY or GEMINI_API_KEY in server/.env.",
      500,
    );
  }

  let sawRateLimit = false;
  let lastError: unknown;

  for (const candidate of candidates) {
    try {
      const raw = await candidate.run(prompt, 0.7);
      try {
        return parseJsonResponse(raw);
      } catch {
        // Retry once with strict JSON instruction at lower temperature before failing over
        const strictRaw = await candidate.run(
          `Return ONLY valid JSON, no markdown, no explanation:\n${prompt}`,
          0.3,
        );
        return parseJsonResponse(strictRaw);
      }
    } catch (err: unknown) {
      lastError = err;
      const status = extractStatusCode(err);
      if (status === 429) sawRateLimit = true;
      logger.warn(
        { provider: candidate.name, model: candidate.model, status, err: (err as Error)?.message },
        "AI provider attempt failed, trying fallback",
      );
    }
  }

  if (sawRateLimit) {
    throw new AppError(
      "AI service is temporarily rate-limited across available providers. Please wait a moment and try again.",
      429,
    );
  }

  const lastStatus = extractStatusCode(lastError);
  if (lastStatus === 401) {
    throw new AppError(
      "AI provider authentication failed. Check GROQ_API_KEY / GEMINI_API_KEY in server/.env.",
      500,
    );
  }

  throw lastError instanceof Error ? lastError : new Error("All AI providers failed.");
}

// ── Public API ───────────────────────────────────────────────────────────────

/** Fast tier: question generation, resume extraction & feedback. */
export async function callGroqFast(prompt: string): Promise<any> {
  return runWithFallback("fast", prompt);
}

/** Smart tier: answer evaluation & interview report narrative. */
export async function callGroqSmart(prompt: string): Promise<any> {
  return runWithFallback("smart", prompt);
}

/** @deprecated Use callGroqFast or callGroqSmart instead. */
export async function callGemini(prompt: string): Promise<any> {
  return callGroqFast(prompt);
}
