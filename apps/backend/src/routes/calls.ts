import { Hono } from "hono";
import { z } from "zod";
import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { db } from "../db";
import { users, reminderCalls } from "../db/schema";
import { eq, and, lte } from "drizzle-orm";

const app = new OpenAPIHono();

// ── Schemas ──────────────────────────────────────────────

const TestCallSchema = z.object({
  phone: z
    .string()
    .regex(/^\+[1-9]\d{6,14}$/, "Phone must be in E.164 format"),
});

const ScheduleCallSchema = z.object({
  phone: z
    .string()
    .regex(/^\+[1-9]\d{6,14}$/, "Phone must be in E.164 format"),
  scheduledAt: z.string().datetime("Must be a valid ISO datetime"),
  message: z.string().optional(),
});

const MessageResponse = z.object({
  message: z.string(),
});

const ReminderCallResponse = z.object({
  id: z.string(),
  phone: z.string(),
  scheduledAt: z.string(),
  message: z.string().nullable(),
  status: z.string(),
  createdAt: z.string(),
});

const ErrorResponse = z.object({
  error: z.string(),
});

// ── HFP Client ───────────────────────────────────────────

const HFP_BASE_URL = process.env.BT_HFP_URL || "http://localhost:8000";

async function hfpRequest(path: string, method = "GET", body?: unknown) {
  const res = await fetch(`${HFP_BASE_URL}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "HFP service error" }));
    throw new Error(err.detail || `HFP error: ${res.status}`);
  }
  return res.json();
}

// ── Routes ───────────────────────────────────────────────

// POST /calls/test — Make a test call
const testCallRoute = createRoute({
  method: "post",
  path: "/calls/test",
  tags: ["Calls"],
  summary: "Place a test call",
  description: "Makes an outbound test call to the specified phone number via Bluetooth HFP.",
  request: {
    body: {
      content: { "application/json": { schema: TestCallSchema } },
      required: true,
    },
  },
  responses: {
    200: {
      content: { "application/json": { schema: MessageResponse } },
      description: "Call initiated",
    },
    503: {
      content: { "application/json": { schema: ErrorResponse } },
      description: "Bluetooth not connected",
    },
  },
});

app.openapi(testCallRoute, async (c) => {
  const { phone } = c.req.valid("json");

  try {
    await hfpRequest("/call", "POST", { number: phone });
    return c.json({ message: `Test call initiated to ${phone}` });
  } catch (err: any) {
    return c.json({ error: err.message }, 503);
  }
});

// POST /calls/schedule — Schedule a reminder call
const scheduleCallRoute = createRoute({
  method: "post",
  path: "/calls/schedule",
  tags: ["Calls"],
  summary: "Schedule a reminder call",
  description: "Schedules a reminder call for a future time.",
  request: {
    body: {
      content: { "application/json": { schema: ScheduleCallSchema } },
      required: true,
    },
  },
  responses: {
    200: {
      content: { "application/json": { schema: ReminderCallResponse } },
      description: "Call scheduled",
    },
  },
});

app.openapi(scheduleCallRoute, async (c) => {
  const { phone, scheduledAt, message } = c.req.valid("json");

  // For now, use a placeholder user ID (would come from auth in production)
  const userId = "current-user";

  const [reminder] = await db
    .insert(reminderCalls)
    .values({
      userId,
      phone,
      scheduledAt: new Date(scheduledAt),
      message: message || null,
    })
    .returning();

  return c.json({
    id: reminder.id,
    phone: reminder.phone,
    scheduledAt: reminder.scheduledAt.toISOString(),
    message: reminder.message,
    status: reminder.status,
    createdAt: reminder.createdAt.toISOString(),
  });
});

// GET /calls/scheduled — List scheduled calls
const listScheduledRoute = createRoute({
  method: "get",
  path: "/calls/scheduled",
  tags: ["Calls"],
  summary: "List scheduled reminder calls",
  responses: {
    200: {
      content: { "application/json": { schema: z.array(ReminderCallResponse) } },
      description: "List of scheduled calls",
    },
  },
});

app.openapi(listScheduledRoute, async (c) => {
  const userId = "current-user";

  const calls = await db
    .select()
    .from(reminderCalls)
    .where(eq(reminderCalls.userId, userId))
    .orderBy(reminderCalls.scheduledAt);

  return c.json(
    calls.map((call) => ({
      id: call.id,
      phone: call.phone,
      scheduledAt: call.scheduledAt.toISOString(),
      message: call.message,
      status: call.status,
      createdAt: call.createdAt.toISOString(),
    }))
  );
});

// DELETE /calls/scheduled/:id — Cancel a scheduled call
const cancelCallRoute = createRoute({
  method: "delete",
  path: "/calls/scheduled/{id}",
  tags: ["Calls"],
  summary: "Cancel a scheduled reminder call",
  responses: {
    200: {
      content: { "application/json": { schema: MessageResponse } },
      description: "Call cancelled",
    },
  },
});

app.openapi(cancelCallRoute, async (c) => {
  const { id } = c.req.valid("param");

  await db
    .update(reminderCalls)
    .set({ status: "cancelled" })
    .where(eq(reminderCalls.id, id));

  return c.json({ message: "Reminder call cancelled" });
});

// GET /calls/status — Get Bluetooth HFP status
const hfpStatusRoute = createRoute({
  method: "get",
  path: "/calls/status",
  tags: ["Calls"],
  summary: "Get Bluetooth HFP connection status",
  responses: {
    200: {
      description: "HFP status",
    },
  },
});

app.openapi(hfpStatusRoute, async (c) => {
  try {
    const status = await hfpRequest("/status");
    return c.json(status);
  } catch (err: any) {
    return c.json({ connected: false, error: err.message });
  }
});

export default app;
