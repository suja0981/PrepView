export interface PlanStatusUser {
  plan?: string | null;
  planExpiresAt?: Date | string | null;
}

/** Checks active premium status against optional planExpiresAt timestamp. */
export function isUserPremium(user?: PlanStatusUser | null): boolean {
  if (!user || user.plan !== "premium") return false;
  if (!user.planExpiresAt) return true;
  return new Date(user.planExpiresAt).getTime() >= Date.now();
}
