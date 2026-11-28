import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  API_PREFIX: z.string().min(1).default("/api/v1"),
  MONGODB_URI: z
    .string()
    .min(1, "MONGODB_URI is required")
    .default("mongodb://127.0.0.1:27017/prepview_test"),
  CORS_ORIGIN: z.string().min(1).default("http://localhost:5173"),
  JWT_SECRET: z.string().min(8).default("super-secret-jwt-test-key-12345"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  GEMINI_API_KEY: z.string().optional(),
  GROQ_API_KEY: z
    .string()
    .optional()
    .transform((val) => (val ? val.trim().replace(/^["']|["']$/g, "") : val)),
  GROQ_FAST_MODEL: z.string().optional().default("qwen/qwen3.8-27b"),
  GROQ_SMART_MODEL: z.string().optional().default("openai/gpt-oss-120b"),
  OPENROUTER_API_KEY: z.string().optional(),
  CEREBRAS_API_KEY: z.string().optional(),
  OLLAMA_BASE_URL: z.string().optional(),
  OLLAMA_MODEL: z.string().optional().default("llama3.2"),
  // Razorpay — payment gateway configuration
  RAZORPAY_KEY_ID: z.string().default("rzp_test_placeholder"),
  RAZORPAY_KEY_SECRET: z.string().default("secret_placeholder"),
  RAZORPAY_WEBHOOK_SECRET: z.string().default("whsec_placeholder"),
  RAZORPAY_PLAN_ID: z.string().default("plan_placeholder"),
  // Frontend URL — used for checkout redirects
  CLIENT_URL: z.string().default("http://localhost:5173"),
  // Server public URL — used for OAuth redirect URIs
  SERVER_URL: z.string().optional().default("http://localhost:4000"),
  // Google OAuth
  GOOGLE_CLIENT_ID: z.string().optional().default(""),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(""),
  // SMTP Email Configuration (Optional - falls back to dev console output)
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().optional().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional().default("PrepView <noreply@prepview.io>"),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error(
    "Invalid environment configuration",
    parsedEnv.error.flatten().fieldErrors,
  );
  throw new Error("Invalid environment configuration");
}

export const env = parsedEnv.data;
