import { expect, test } from "@playwright/test";
import { DEFAULT_USER, fulfillJson, mockBaseApi } from "./helpers/mockApi.ts";

test.describe("Dashboard, Interview Session & History", () => {
  test("dashboard renders analytics, free upgrade CTA, and links to practice hub", async ({ page }) => {
    await mockBaseApi(page, DEFAULT_USER);

    await page.route("**/api/v1/dashboard", (route) =>
      fulfillJson(route, 200, {
        success: true,
        data: {
          totalInterviews: 4,
          completedInterviews: 3,
          averageScore: 78,
          recentInterviews: [
            {
              _id: "int-recent-1",
              role: "Backend Engineer",
              difficulty: "medium",
              type: "technical",
              mode: "text",
              status: "completed",
              createdAt: new Date().toISOString(),
            },
          ],
          performanceHistory: [
            { date: "2026-11-20T00:00:00.000Z", score: 72 },
            { date: "2026-11-25T00:00:00.000Z", score: 84 },
          ],
          weakTopics: [{ topic: "Caching & Redis", count: 2 }],
          scoreByType: [{ type: "technical", avgScore: 78, count: 3 }],
        },
      }),
    );

    await page.goto("/dashboard");

    await expect(page.getByRole("heading", { name: /Welcome back, Sujal/i })).toBeVisible();
    await expect(page.getByText("Voice, System Design & unlimited interviews")).toBeVisible();
    await expect(page.getByText("Upgrade to Premium for ₹799/month")).toBeVisible();
    await expect(page.getByText("Backend Engineer")).toBeVisible();
    await expect(page.getByText("Caching & Redis", { exact: true })).toBeVisible();

    await page.getByRole("link", { name: /New Interview/i }).click();
    await expect(page).toHaveURL(/\/interview\/create$/);
  });

  test("creates a text interview, submits answer, and advances to next question", async ({ page }) => {
    await mockBaseApi(page, DEFAULT_USER);

    const mockInterview = {
      _id: "int-e2e-1",
      role: "Backend Software Engineer",
      company: "Stripe",
      difficulty: "medium",
      type: "technical",
      mode: "text",
      status: "pending",
      questionsAsked: 0,
    };

    const firstQuestion = {
      _id: "q-1",
      question: "How would you design idempotency keys for a payment webhook endpoint?",
      topic: "Distributed Systems",
      isFollowUp: false,
    };

    const secondQuestion = {
      _id: "q-2",
      question: "What happens if Redis crashes right before writing the idempotency record?",
      topic: "Distributed Systems",
      isFollowUp: true,
    };

    await page.route("**/api/v1/interviews", (route) => {
      if (route.request().method() === "POST") {
        return fulfillJson(route, 201, {
          success: true,
          message: "Created",
          data: {
            interview: mockInterview,
            question: firstQuestion,
            maxQuestions: 12,
          },
        });
      }
      return route.continue();
    });

    await page.route("**/api/v1/interviews/int-e2e-1", (route) => {
      if (route.request().method() === "GET") {
        return fulfillJson(route, 200, {
          success: true,
          data: {
            interview: mockInterview,
            currentQuestion: firstQuestion,
            maxQuestions: 12,
          },
        });
      }
      return route.continue();
    });

    await page.route("**/api/v1/interviews/int-e2e-1/answer", (route) =>
      fulfillJson(route, 200, {
        success: true,
        data: {
          completed: false,
          isFollowUp: true,
          evaluation: {
            technicalAccuracy: 8,
            reasoning: 8,
            communication: 8,
            overallScore: 8,
            feedback: "Clear explanation of unique idempotency keys and atomic database constraints.",
          },
          nextQuestion: secondQuestion,
        },
      }),
    );

    await page.goto("/interview/text/create");
    await page.getByLabel(/Role/i).fill("Backend Software Engineer");
    await page.getByRole("button", { name: "Start session" }).click();

    await expect(page).toHaveURL(/\/interview\/int-e2e-1$/);
    await expect(page.getByRole("heading", { name: /Backend Software Engineer Interview/i })).toBeVisible();

    await page.getByRole("button", { name: "Start Interview" }).click();
    await expect(page.getByText(/Question 1 of 12/i)).toBeVisible();
    await expect(page.getByText(firstQuestion.question)).toBeVisible();

    await page
      .locator("#interview-answer")
      .fill(
        "We store each incoming request idempotency key with a unique index inside the same database transaction before processing the charge.",
      );
    await page.getByRole("button", { name: /Submit answer/i }).click();

    await expect(page.getByRole("heading", { name: "Strong answer" })).toBeVisible();
    await expect(page.getByText("Answer 1 evaluated")).toBeVisible();
    await expect(page.getByText("The next question probes this same topic more deeply.")).toBeVisible();

    await page.getByRole("button", { name: /Next question/i }).click();
    await expect(page.getByText(/Question 2 of 12/i)).toBeVisible();
    await expect(page.getByText(secondQuestion.question)).toBeVisible();
  });

  test("interview history filters by search query and deletes an interview", async ({ page }) => {
    await mockBaseApi(page, DEFAULT_USER);

    let items = [
      {
        _id: "hist-1",
        role: "Backend Engineer",
        difficulty: "medium",
        type: "technical",
        mode: "text",
        status: "completed",
        questionsAsked: 12,
        createdAt: "2026-11-20T09:00:00.000Z",
      },
      {
        _id: "hist-2",
        role: "Frontend Engineer",
        difficulty: "easy",
        type: "behavioral",
        mode: "text",
        status: "in_progress",
        questionsAsked: 3,
        createdAt: "2026-11-21T09:00:00.000Z",
      },
    ];

    const seenQueries: string[] = [];

    await page.route("**/api/v1/interviews/history?*", (route) => {
      const url = new URL(route.request().url());
      const q = (url.searchParams.get("q") ?? "").toLowerCase();
      if (q) seenQueries.push(q);
      const filtered = q ? items.filter((item) => item.role.toLowerCase().includes(q)) : items;
      return fulfillJson(route, 200, {
        success: true,
        data: { interviews: filtered, totalPages: 1 },
      });
    });

    await page.route("**/api/v1/interviews/hist-1", (route) => {
      if (route.request().method() === "DELETE") {
        items = items.filter((item) => item._id !== "hist-1");
        return fulfillJson(route, 200, { success: true, message: "Interview deleted" });
      }
      return route.continue();
    });

    await page.goto("/interviews");
    await expect(page.getByText("Backend Engineer")).toBeVisible();
    await expect(page.getByText("Frontend Engineer")).toBeVisible();

    await page.getByRole("textbox", { name: "Search interviews" }).fill("backend");
    await expect.poll(() => seenQueries.includes("backend")).toBe(true);
    await expect(page.getByText("Backend Engineer")).toBeVisible();
    await expect(page.getByText("Frontend Engineer")).toHaveCount(0);

    await page.getByRole("button", { name: "Delete Backend Engineer interview" }).click();
    await page.getByRole("button", { name: "Confirm" }).click();

    await expect(page.getByText("Interview deleted")).toBeVisible();
    await expect(page.getByText("Backend Engineer")).toHaveCount(0);
  });
});
