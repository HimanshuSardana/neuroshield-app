import { describe, it, expect, beforeEach, afterAll } from "bun:test";
import { app } from "../index";
import { db } from "../db";
import { users, otps } from "../db/schema";
import { eq } from "drizzle-orm";

// Helper to make requests
async function post(path: string, body: unknown) {
  const res = await app.request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

// Clean up test data
async function cleanup() {
  await db.delete(otps);
  await db.delete(users);
}

describe("Auth API", () => {
  beforeEach(async () => {
    await cleanup();
  });

  afterAll(async () => {
    await cleanup();
  });

  // ── Registration ──────────────────────────────────────

  describe("POST /auth/register", () => {
    it("should register a new user successfully", async () => {
      const { status, body } = await post("/auth/register", {
        name: "Test User",
        phone: "+919876543210",
        role: "patient",
      });

      expect(status).toBe(200);
      expect(body.message).toBe("OTP sent successfully");

      // Verify user was created in DB
      const user = await db.query.users.findFirst({
        where: eq(users.phone, "+919876543210"),
      });
      expect(user).toBeDefined();
      expect(user!.name).toBe("Test User");
      expect(user!.role).toBe("patient");
    });

    it("should reject duplicate phone number", async () => {
      // First registration
      await post("/auth/register", {
        name: "First User",
        phone: "+919876543210",
        role: "patient",
      });

      // Duplicate registration
      const { status, body } = await post("/auth/register", {
        name: "Second User",
        phone: "+919876543210",
        role: "caregiver",
      });

      expect(status).toBe(409);
      expect(body.error).toBe("Phone number already registered");

      // Verify only one user exists
      const userCount = await db.query.users.findMany({
        where: eq(users.phone, "+919876543210"),
      });
      expect(userCount.length).toBe(1);
    });

    it("should reject invalid phone format", async () => {
      const { status, body } = await post("/auth/register", {
        name: "Test User",
        phone: "1234567890", // Missing + prefix
        role: "patient",
      });

      expect(status).toBe(400);
    });

    it("should reject missing required fields", async () => {
      const { status } = await post("/auth/register", {
        name: "Test User",
        // Missing phone and role
      });

      expect(status).toBe(400);
    });

    it("should reject invalid role", async () => {
      const { status } = await post("/auth/register", {
        name: "Test User",
        phone: "+919876543210",
        role: "admin", // Invalid role
      });

      expect(status).toBe(400);
    });
  });

  // ── Login ─────────────────────────────────────────────

  describe("POST /auth/login", () => {
    it("should send OTP for existing user", async () => {
      // Register first
      await post("/auth/register", {
        name: "Test User",
        phone: "+919876543210",
        role: "patient",
      });

      // Login
      const { status, body } = await post("/auth/login", {
        phone: "+919876543210",
      });

      expect(status).toBe(200);
      expect(body.message).toBe("OTP sent successfully");
    });

    it("should reject non-existing phone number", async () => {
      const { status, body } = await post("/auth/login", {
        phone: "+919999999999",
      });

      expect(status).toBe(404);
      expect(body.error).toBe("Phone number not registered");
    });
  });

  // ── OTP Verification ──────────────────────────────────

  describe("POST /auth/verify", () => {
    it("should verify correct OTP and return token", async () => {
      // Register
      await post("/auth/register", {
        name: "Test User",
        phone: "+919876543210",
        role: "patient",
      });

      // Verify with correct OTP (hardcoded 0000)
      const { status, body } = await post("/auth/verify", {
        phone: "+919876543210",
        code: "0000",
      });

      expect(status).toBe(200);
      expect(body.token).toBeDefined();
      expect(body.user).toBeDefined();
      expect(body.user.name).toBe("Test User");
      expect(body.user.phone).toBe("+919876543210");
      expect(body.user.role).toBe("patient");
    });

    it("should reject incorrect OTP", async () => {
      await post("/auth/register", {
        name: "Test User",
        phone: "+919876543210",
        role: "patient",
      });

      const { status, body } = await post("/auth/verify", {
        phone: "+919876543210",
        code: "1234", // Wrong OTP
      });

      expect(status).toBe(401);
      expect(body.error).toBe("Invalid OTP code");
    });

    it("should reject OTP for non-existing user", async () => {
      const { status, body } = await post("/auth/verify", {
        phone: "+919999999999",
        code: "0000",
      });

      expect(status).toBe(401);
    });

    it("should not allow OTP reuse", async () => {
      await post("/auth/register", {
        name: "Test User",
        phone: "+919876543210",
        role: "patient",
      });

      // First verification - should succeed
      const first = await post("/auth/verify", {
        phone: "+919876543210",
        code: "0000",
      });
      expect(first.status).toBe(200);

      // Second verification - should fail (OTP already used)
      const second = await post("/auth/verify", {
        phone: "+919876543210",
        code: "0000",
      });
      expect(second.status).toBe(401);
    });

    it("should issue new OTP on login and invalidate old one", async () => {
      // Register
      await post("/auth/register", {
        name: "Test User",
        phone: "+919876543210",
        role: "patient",
      });

      // First login - get OTP
      await post("/auth/login", { phone: "+919876543210" });

      // Second login - should invalidate first OTP
      await post("/auth/login", { phone: "+919876543210" });

      // Verify should still work with latest OTP
      const { status } = await post("/auth/verify", {
        phone: "+919876543210",
        code: "0000",
      });
      expect(status).toBe(200);
    });
  });

  // ── Full Auth Flow ────────────────────────────────────

  describe("Full Auth Flow", () => {
    it("should complete register → verify → get token", async () => {
      // 1. Register
      const reg = await post("/auth/register", {
        name: "Flow Test",
        phone: "+919876543210",
        role: "caregiver",
      });
      expect(reg.status).toBe(200);

      // 2. Verify OTP
      const verify = await post("/auth/verify", {
        phone: "+919876543210",
        code: "0000",
      });
      expect(verify.status).toBe(200);
      expect(verify.body.token).toBeDefined();
      expect(verify.body.user.role).toBe("caregiver");
    });

    it("should complete login → verify → get token", async () => {
      // 1. Register
      await post("/auth/register", {
        name: "Flow Test",
        phone: "+919876543210",
        role: "patient",
      });

      // 2. Login
      const login = await post("/auth/login", {
        phone: "+919876543210",
      });
      expect(login.status).toBe(200);

      // 3. Verify OTP
      const verify = await post("/auth/verify", {
        phone: "+919876543210",
        code: "0000",
      });
      expect(verify.status).toBe(200);
      expect(verify.body.token).toBeDefined();
    });
  });
});
