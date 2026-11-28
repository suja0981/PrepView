import type { User } from "@/types/auth";

export function isUserPremium(user?: Pick<User, "plan" | "planExpiresAt"> | null): boolean {
  if (!user || user.plan !== "premium") return false;
  if (!user.planExpiresAt) return true;
  return Date.parse(user.planExpiresAt) >= Date.now();
}
