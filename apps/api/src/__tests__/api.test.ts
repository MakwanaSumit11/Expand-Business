import { computeLifecycleStage } from "@business-expand/db";
import { normalizePhone, slugify } from "@business-expand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../server.js";

describe("Sprint 1 Shared & Domain Helpers", () => {
  it("normalizes Indian 10-digit numbers and preserves E.164", () => {
    expect(normalizePhone("9876543210")).toEqual({
      phone: "+919876543210",
      isValid: true,
    });
    expect(normalizePhone("09876543210")).toEqual({
      phone: "+919876543210",
      isValid: true,
    });
    expect(normalizePhone("+14155552671")).toEqual({
      phone: "+14155552671",
      isValid: true,
    });
    expect(normalizePhone("12345").isValid).toBe(false);
  });

  it("slugifies store names cleanly", () => {
    expect(slugify("Brew & Bite Café!")).toBe("brew-bite-caf");
  });

  it("computes customer lifecycle stages accurately", () => {
    const now = new Date("2026-12-08T12:00:00Z");
    expect(computeLifecycleStage(1, new Date("2026-12-05T12:00:00Z"), now)).toBe("NEW");
    expect(computeLifecycleStage(3, new Date("2026-12-01T12:00:00Z"), now)).toBe("ACTIVE");
    expect(computeLifecycleStage(4, new Date("2026-10-25T12:00:00Z"), now)).toBe("AT_RISK");
    expect(computeLifecycleStage(5, new Date("2026-09-01T12:00:00Z"), now)).toBe("LAPSED");
  });
});

describe("Sprint 1 API Routes & Auth Guards", () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    app = await buildApp({ logger: false });
  });

  afterAll(async () => {
    await app.close();
  });

  it("returns 200 on /health", async () => {
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: "ok", service: "business-expand-api" });
  });

  it("enforces JWT authentication on Sprint 1 protected routes", async () => {
    const protectedEndpoints = [
      ["GET", "/api/v1/auth/me"],
      ["PUT", "/api/v1/auth/me"],
      ["POST", "/api/v1/auth/resend-verification"],
      ["GET", "/api/v1/merchants/me"],
      ["PUT", "/api/v1/merchants/me"],
      ["PUT", "/api/v1/merchants/business-hours"],
      ["GET", "/api/v1/customers"],
      ["POST", "/api/v1/customers"],
      ["POST", "/api/v1/customers/import-csv"],
      ["POST", "/api/v1/orders"],
      ["GET", "/api/v1/orders"],
    ] as const;

    for (const [method, url] of protectedEndpoints) {
      const res = await app.inject({ method, url });
      expect(res.statusCode, `${method} ${url} should require auth`).toBe(401);
    }
  });

  it("validates register payload with Zod (SH-01)", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: { email: "not-an-email", password: "123" },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().code).toBe("VALIDATION_ERROR");
  });
});
