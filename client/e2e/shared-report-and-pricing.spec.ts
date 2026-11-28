import { expect, test } from "@playwright/test";
import { DEFAULT_USER, fulfillJson, mockBaseApi } from "./helpers/mockApi.ts";

test.describe("Shared Report & Pricing Gates", () => {
  test("shared report renders publicly and handles invalid share tokens gracefully", async ({ page }) => {
    await mockBaseApi(page, null);

    await page.route("**/api/v1/reports/share/valid-token-123", (route) =>
      fulfillJson(route, 200, {
        success: true,
        data: {
          interview: {
            _id: "int-shared-1",
            role: "Fullstack Engineer",
            company: "Razorpay",
            difficulty: "medium",
            type: "technical",
            mode: "text",
            status: "completed",
            startedAt: "2026-11-22T10:00:00.000Z",
            endedAt: "2026-11-22T10:15:00.000Z",
          },
          report: {
            _id: "rep-1",
            overallScore: 8.4,
            technicalScore: 8.6,
            communicationScore: 8.1,
            reasoningScore: 8.5,
            summary: "Strong systems thinking and clear explanation of trade-offs.",
            strengths: ["Clear database schema trade-offs"],
            improvements: ["Mention cache invalidation failure modes"],
          },
          questions: [],
        },
      }),
    );

    await page.route("**/api/v1/reports/share/missing-token", (route) =>
      fulfillJson(route, 404, {
        success: false,
        error: { message: "Report not found" },
      }),
    );

    await page.goto("/report/share/valid-token-123");
    await expect(page.getByRole("heading", { name: "Executive Scorecard" })).toBeVisible();
    await expect(page.getByText(/Fullstack Engineer · Razorpay/i)).toBeVisible();
    await expect(page.getByText("Strong systems thinking and clear explanation of trade-offs.")).toBeVisible();

    await page.goto("/report/share/missing-token");
    await expect(page.getByText("Report Not Found")).toBeVisible();
  });

  test("free user sees INR pricing and hits premium gate on voice interview route", async ({ page }) => {
    await mockBaseApi(page, DEFAULT_USER);

    await page.goto("/pricing");
    await expect(page.getByRole("heading", { name: "Level up your prep" })).toBeVisible();
    await expect(page.getByText("₹0", { exact: true })).toBeVisible();
    await expect(page.getByText("₹799", { exact: true })).toBeVisible();

    await page.goto("/interview/voice/create");
    await expect(page.getByRole("heading", { name: "Voice Interview is Premium" })).toBeVisible();
    await expect(page.getByRole("link", { name: /View Premium plans/i })).toBeVisible();
  });
});
