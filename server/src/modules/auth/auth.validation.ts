import {z} from "zod";

export const registerSchema = z.object({
    name: z
    .string()
    .trim()
    .min(3,"Name must be at least 3 characters long")
    .max(25),

    email: z
    .email()
    .transform((email)=>email.toLowerCase()),

    password: z
    .string()
    .min(8,"Password must be at least 8 characters long")
    .max(100),
});

export const loginSchema = z.object({
    email: z
    .email()
    .transform((email)=>email.toLowerCase()),

    password: z
    .string()
    .min(8,"Password must be at least 8 characters long")
    .max(100),
});

export const forgotPasswordSchema = z.object({
    email: z
    .email()
    .transform((email)=>email.toLowerCase()),
});

export const resetPasswordSchema = z.object({
    token: z
    .string()
    .trim()
    .min(1, "Reset token is required"),

    password: z
    .string()
    .min(8,"Password must be at least 8 characters long")
    .max(100),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;