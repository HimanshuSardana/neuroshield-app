import { Hono } from "hono";
import { z } from "zod";
import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { db } from "../db";
import { users } from "../db/schema";
import { eq } from "drizzle-orm";
import { sendOtp, verifyOtp } from "../lib/otp";
import { signToken } from "../lib/jwt";
import { generatePairingCode } from "../lib/pairing";

const app = new OpenAPIHono();

// ── Schemas ──────────────────────────────────────────────

const PhoneSchema = z.object({
  phone: z
    .string()
    .regex(/^\+[1-9]\d{6,14}$/, "Phone must be in E.164 format (e.g. +919876543210)"),
});

const RegisterSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  phone: z
    .string()
    .regex(/^\+[1-9]\d{6,14}$/, "Phone must be in E.164 format (e.g. +919876543210)"),
  role: z.enum(["caregiver", "patient"]),
});

const VerifySchema = z.object({
  phone: z
    .string()
    .regex(/^\+[1-9]\d{6,14}$/, "Phone must be in E.164 format"),
  code: z.string().length(4, "OTP must be 4 digits"),
});

const MessageResponse = z.object({
  message: z.string(),
});

const TokenResponse = z.object({
  token: z.string(),
  user: z.object({
    id: z.string(),
    name: z.string(),
    phone: z.string(),
    role: z.enum(["caregiver", "patient"]),
    pairingCode: z.string().nullable(),
  }),
});

const ErrorResponse = z.object({
  error: z.string(),
});

// ── Routes ───────────────────────────────────────────────

// POST /auth/register
const registerRoute = createRoute({
  method: "post",
  path: "/auth/register",
  tags: ["Auth"],
  summary: "Register a new user",
  description:
    "Creates a new user account and sends an OTP to the provided phone number.",
  request: {
    body: {
      content: { "application/json": { schema: RegisterSchema } },
      required: true,
    },
  },
  responses: {
    200: {
      content: { "application/json": { schema: MessageResponse } },
      description: "OTP sent successfully",
    },
    409: {
      content: { "application/json": { schema: ErrorResponse } },
      description: "Phone number already registered",
    },
  },
});

app.openapi(registerRoute, async (c) => {
  const { name, phone, role } = c.req.valid("json");

  // Check if user already exists
  const existing = await db.query.users.findFirst({
    where: eq(users.phone, phone),
  });

  if (existing) {
    return c.json({ error: "Phone number already registered" }, 409);
  }

  // Generate a unique pairing code for patients (caregivers don't need one).
  let pairingCode: string | undefined;
  if (role === "patient") {
    pairingCode = generatePairingCode();
    while (await db.query.users.findFirst({ where: eq(users.pairingCode, pairingCode) })) {
      pairingCode = generatePairingCode();
    }
  }

  // Create user
  await db.insert(users).values({ name, phone, role, pairingCode });

  // Send OTP
  await sendOtp(phone);

  return c.json({ message: "OTP sent successfully" });
});

// POST /auth/login
const loginRoute = createRoute({
  method: "post",
  path: "/auth/login",
  tags: ["Auth"],
  summary: "Request OTP for login",
  description:
    "Sends an OTP to the registered phone number. Call this before verify.",
  request: {
    body: {
      content: { "application/json": { schema: PhoneSchema } },
      required: true,
    },
  },
  responses: {
    200: {
      content: { "application/json": { schema: MessageResponse } },
      description: "OTP sent successfully",
    },
    404: {
      content: { "application/json": { schema: ErrorResponse } },
      description: "Phone number not registered",
    },
  },
});

app.openapi(loginRoute, async (c) => {
  const { phone } = c.req.valid("json");

  const existing = await db.query.users.findFirst({
    where: eq(users.phone, phone),
  });

  if (!existing) {
    return c.json({ error: "Phone number not registered" }, 404);
  }

  await sendOtp(phone);

  return c.json({ message: "OTP sent successfully" });
});

// POST /auth/verify
const verifyRoute = createRoute({
  method: "post",
  path: "/auth/verify",
  tags: ["Auth"],
  summary: "Verify OTP and get token",
  description:
    "Verifies the OTP code and returns a JWT token for authenticated requests.",
  request: {
    body: {
      content: { "application/json": { schema: VerifySchema } },
      required: true,
    },
  },
  responses: {
    200: {
      content: { "application/json": { schema: TokenResponse } },
      description: "Authentication successful",
    },
    401: {
      content: { "application/json": { schema: ErrorResponse } },
      description: "Invalid or expired OTP",
    },
  },
});

app.openapi(verifyRoute, async (c) => {
  const { phone, code } = c.req.valid("json");

  const result = await verifyOtp(phone, code);

  if (!result.valid) {
    return c.json({ error: result.reason || "Invalid OTP" }, 401);
  }

  const user = await db.query.users.findFirst({
    where: eq(users.phone, phone),
  });

  if (!user) {
    return c.json({ error: "User not found" }, 404);
  }

  const token = await signToken({
    userId: user.id,
    phone: user.phone,
    role: user.role as "caregiver" | "patient",
  });

  return c.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      phone: user.phone,
      role: user.role as "caregiver" | "patient",
      pairingCode: user.pairingCode ?? null,
    },
  });
});

export default app;
