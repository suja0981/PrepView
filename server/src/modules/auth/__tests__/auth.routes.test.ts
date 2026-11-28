import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "../../../app";

const app = createApp();

describe("Auth Routes (Supertest Integration)", () => {
  describe("GET /", () => {
    it("should return 200 health check info", async () => {
      const response = await request(app).get("/");
      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.service).toBe("prepview-server");
    });
  });

  describe("POST /api/v1/auth/register Validation", () => {
    it("should return 400 validation error if body is empty", async () => {
      const response = await request(app).post("/api/v1/auth/register").send({});
      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBeDefined();
    });

    it("should return 400 validation error if password is too short", async () => {
      const response = await request(app)
        .post("/api/v1/auth/register")
        .send({ name: "Alex", email: "alex@example.com", password: "123" });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe("POST /api/v1/auth/login Validation", () => {
    it("should return 400 validation error on invalid email format", async () => {
      const response = await request(app)
        .post("/api/v1/auth/login")
        .send({ email: "invalid-email", password: "Password123" });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe("Password Reset & Google OAuth Hardening", () => {
    it("should return 400 on invalid forgot-password email", async () => {
      const response = await request(app)
        .post("/api/v1/auth/forgot-password")
        .send({ email: "not-an-email" });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it("should return 400 on reset-password with short password", async () => {
      const response = await request(app)
        .post("/api/v1/auth/reset-password")
        .send({ token: "abc", password: "short" });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it("should set oauth_state cookie and redirect with state on GET /api/v1/auth/google", async () => {
      const response = await request(app).get("/api/v1/auth/google");
      expect(response.status).toBe(302);
      const location = response.headers.location as string;
      const parsed = new URL(location);
      expect(parsed.origin).toBe("https://accounts.google.com");
      expect(parsed.searchParams.get("state")).toMatch(/^[a-f0-9]{48}$/);
      const setCookie = response.headers["set-cookie"] as unknown as string[];
      expect(setCookie.some((c) => c.startsWith("oauth_state="))).toBe(true);
    });

    it("should reject /google/callback when state mismatches or is missing", async () => {
      const response = await request(app).get(
        "/api/v1/auth/google/callback?code=fake_code&state=wrong_state",
      );
      expect(response.status).toBe(302);
      expect(response.headers.location).toContain("/login?error=oauth_failed");
    });

    it("should enforce rate limits on auth endpoints (429 after max attempts)", async () => {
      const isolatedApp = createApp();
      let lastStatus = 0;
      for (let i = 0; i < 6; i++) {
        const res = await request(isolatedApp)
          .post("/api/v1/auth/forgot-password")
          .send({ email: "bad" });
        lastStatus = res.status;
      }
      expect(lastStatus).toBe(429);
    });
  });
});
