import { expect, test } from "@playwright/test";
import { DEFAULT_USER, fulfillJson, mockBaseApi, mockEmptyDashboard } from "./helpers/mockApi.ts";

test.describe("Public routes & Authentication", () => {
  test("landing page switches interactive demo samples and displays INR pricing", async ({ page }) => {
    await mockBaseApi(page, null);
    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: /Practice engineering interviews with real-time AI grading/i }),
    ).toBeVisible();

    await page.getByRole("tab", { name: "Technical" }).click();
    await expect(
      page.getByText(/How does Node\.js handle I\/O concurrency on a single thread/i),
    ).toBeVisible();

    await expect(page.getByText("₹0")).toBeVisible();
    await expect(page.getByText("₹799")).toBeVisible();
  });

  test("unauthenticated user visiting /dashboard is redirected to /login", async ({ page }) => {
    await mockBaseApi(page, null);
    await page.goto("/dashboard");

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  });

  test("signs in an existing user and navigates to dashboard", async ({ page }) => {
    const authState = await mockBaseApi(page, null);
    await mockEmptyDashboard(page);

    let capturedPayload: Record<string, unknown> | null = null;
    await page.route("**/api/v1/auth/login", async (route) => {
      capturedPayload = route.request().postDataJSON() as Record<string, unknown>;
      authState.setUser(DEFAULT_USER);
      return fulfillJson(route, 200, {
        success: true,
        message: "Signed in successfully",
        data: DEFAULT_USER,
      });
    });

    await page.goto("/login");
    await page.getByLabel("Email").fill("sujal@example.com");
    await page.getByLabel("Password").fill("Password123!");
    await page.getByRole("button", { name: "Continue", exact: true }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { name: /Welcome back, Sujal/i })).toBeVisible();
    expect(capturedPayload).toEqual({
      email: "sujal@example.com",
      password: "Password123!",
    });
  });

  test("shows backend error message on invalid login credentials", async ({ page }) => {
    await mockBaseApi(page, null);

    await page.route("**/api/v1/auth/login", (route) =>
      fulfillJson(route, 401, {
        success: false,
        error: { message: "Invalid credentials" },
      }),
    );

    await page.goto("/login");
    await page.getByLabel("Email").fill("wrong@example.com");
    await page.getByLabel("Password").fill("wrongpass123");
    await page.getByRole("button", { name: "Continue", exact: true }).click();

    await expect(page.getByText("Invalid credentials")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("registers a new account and lands on dashboard", async ({ page }) => {
    const authState = await mockBaseApi(page, null);
    await mockEmptyDashboard(page);

    await page.route("**/api/v1/auth/register", async (route) => {
      const payload = route.request().postDataJSON() as { name: string; email: string };
      const registeredUser = { ...DEFAULT_USER, name: payload.name, email: payload.email };
      authState.setUser(registeredUser);
      return fulfillJson(route, 201, {
        success: true,
        message: "Account created",
        data: registeredUser,
      });
    });

    await page.goto("/register");
    await page.getByLabel("Name").fill("Aarav Shah");
    await page.getByLabel("Email").fill("aarav@example.com");
    await page.getByLabel("Password", { exact: true }).fill("StrongPass123!");
    await page.getByLabel("Confirm").fill("StrongPass123!");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { name: /Welcome back, Aarav/i })).toBeVisible();
  });

  test("unknown route renders 404 page and links back home", async ({ page }) => {
    await mockBaseApi(page, null);
    await page.goto("/this-route-does-not-exist");

    await expect(page.getByRole("heading", { name: "404: Page not found" })).toBeVisible();
    await page.getByRole("link", { name: /Go home/i }).click();
    await expect(page).toHaveURL(/\/$/);
  });
});
