import type { Page, Route } from "@playwright/test";

export interface MockUser {
  id: string;
  name: string;
  email: string;
  role?: string;
  plan: "free" | "premium";
  planExpiresAt?: string | null;
  isEmailVerified: boolean;
  googleId?: string | null;
  createdAt?: string;
}

export const DEFAULT_USER: MockUser = {
  id: "user-e2e-1",
  name: "Sujal Verma",
  email: "sujal@example.com",
  plan: "free",
  planExpiresAt: null,
  isEmailVerified: true,
  googleId: null,
  createdAt: "2026-01-15T10:00:00.000Z",
};

export function fulfillJson(route: Route, status: number, body: unknown) {
  return route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

export async function mockBaseApi(page: Page, initialUser: MockUser | null = null) {
  let currentUser = initialUser;

  await page.route("**/api/v1/health", (route) =>
    fulfillJson(route, 200, { success: true, status: "ok" }),
  );

  await page.route("**/api/v1/auth/me", (route) => {
    if (!currentUser) {
      return fulfillJson(route, 401, {
        success: false,
        error: { message: "Not authenticated" },
      });
    }
    return fulfillJson(route, 200, {
      success: true,
      message: "Authenticated",
      data: currentUser,
    });
  });

  return {
    setUser(user: MockUser | null) {
      currentUser = user;
    },
    getUser() {
      return currentUser;
    },
  };
}

export async function mockEmptyDashboard(page: Page) {
  await page.route("**/api/v1/dashboard", (route) =>
    fulfillJson(route, 200, {
      success: true,
      data: {
        totalInterviews: 0,
        completedInterviews: 0,
        averageScore: 0,
        recentInterviews: [],
        performanceHistory: [],
        weakTopics: [],
        scoreByType: [],
      },
    }),
  );
}
