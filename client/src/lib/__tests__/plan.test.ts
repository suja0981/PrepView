import { describe, expect, it } from "vitest";
import { isUserPremium } from "../plan";

describe("isUserPremium", () => {
  it("returns false for null, undefined, or free users", () => {
    expect(isUserPremium(null)).toBe(false);
    expect(isUserPremium(undefined)).toBe(false);
    expect(isUserPremium({ plan: "free", planExpiresAt: null })).toBe(false);
  });

  it("returns true for premium users with no expiry or future expiry", () => {
    expect(isUserPremium({ plan: "premium", planExpiresAt: null })).toBe(true);
    const future = new Date(Date.now() + 86_400_000).toISOString();
    expect(isUserPremium({ plan: "premium", planExpiresAt: future })).toBe(true);
  });

  it("returns false when premium subscription expiry is in the past", () => {
    const past = new Date(Date.now() - 86_400_000).toISOString();
    expect(isUserPremium({ plan: "premium", planExpiresAt: past })).toBe(false);
  });
});
