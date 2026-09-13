import { Hono } from "hono";
import { z } from "zod";
import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { sql } from "drizzle-orm";
import { db } from "../db";
import { users, patientLinks, testSessions } from "../db/schema";
import { eq, and, desc } from "drizzle-orm";
import { requireAuth, AuthEnv } from "../lib/auth";
import { generatePairingCode, normalizePairingCode } from "../lib/pairing";

const app = new OpenAPIHono<AuthEnv>();

// ── Schemas ──────────────────────────────────────────────

const ErrorResponse = z.object({ error: z.string() });

const MeUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  phone: z.string(),
  role: z.enum(["caregiver", "patient"]),
  pairingCode: z.string().nullable(),
});

const PatientSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  phone: z.string(),
  lastTestAt: z.string().nullable(),
});

const PatientDetailSchema = z.object({
  id: z.string(),
  name: z.string(),
  phone: z.string(),
});

const TestSchema = z.object({
  id: z.string(),
  takenAt: z.string(),
});

const LinkSchema = z.object({
  pairingCode: z.string().min(1, "Pairing code is required"),
});

// ── Routes ───────────────────────────────────────────────

app.use("/*", requireAuth);

// GET /me — current user (lazily assigns a pairing code to patients)
const meRoute = createRoute({
  method: "get",
  path: "/me",
  tags: ["Care"],
  summary: "Get current user",
  description:
    "Returns the authenticated user's profile. Patients without a pairing code are assigned one.",
  responses: {
    200: {
      content: { "application/json": { schema: z.object({ user: MeUserSchema }) } },
      description: "Current user",
    },
    401: { content: { "application/json": { schema: ErrorResponse } }, description: "Unauthorized" },
    404: { content: { "application/json": { schema: ErrorResponse } }, description: "Not found" },
  },
});

app.openapi(meRoute, async (c) => {
  const auth = c.get("user");
  let user = await db.query.users.findFirst({ where: eq(users.id, auth.userId) });
  if (!user) return c.json({ error: "User not found" }, 404);

  // Patients get a stable pairing code used by caregivers to link them.
  if (user.role === "patient" && !user.pairingCode) {
    let code = generatePairingCode();
    while (await db.query.users.findFirst({ where: eq(users.pairingCode, code) })) {
      code = generatePairingCode();
    }
    await db
      .update(users)
      .set({ pairingCode: code, updatedAt: new Date() })
      .where(eq(users.id, user.id));
    user = { ...user, pairingCode: code };
  }

  return c.json({
    user: {
      id: user.id,
      name: user.name,
      phone: user.phone,
      role: user.role as "caregiver" | "patient",
      pairingCode: user.pairingCode ?? null,
    },
  });
});

// GET /patients — patients linked to the caregiver (with last test date)
const listPatientsRoute = createRoute({
  method: "get",
  path: "/patients",
  tags: ["Care"],
  summary: "List linked patients",
  description: "Returns the patients a caregiver monitors, including each one's last test date.",
  responses: {
    200: {
      content: {
        "application/json": { schema: z.object({ patients: z.array(PatientSummarySchema) }) },
      },
      description: "Linked patients",
    },
    401: { content: { "application/json": { schema: ErrorResponse } }, description: "Unauthorized" },
    403: { content: { "application/json": { schema: ErrorResponse } }, description: "Forbidden" },
  },
});

app.openapi(listPatientsRoute, async (c) => {
  const auth = c.get("user");
  if (auth.role !== "caregiver") {
    return c.json({ error: "Only caregivers can view patients" }, 403);
  }

  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      phone: users.phone,
      pairingCode: users.pairingCode,
      lastTestAt: sql<number | null>`max(${testSessions.takenAt})`,
    })
    .from(patientLinks)
    .innerJoin(users, eq(patientLinks.patientId, users.id))
    .leftJoin(testSessions, eq(testSessions.userId, users.id))
    .where(eq(patientLinks.caregiverId, auth.userId))
    .groupBy(users.id);

  const patients = rows.map((r) => ({
    id: r.id,
    name: r.name,
    phone: r.phone,
    lastTestAt: r.lastTestAt
      ? new Date((r.lastTestAt as number) * 1000).toISOString()
      : null,
  }));

  return c.json({ patients });
});

// POST /patients/link — link a patient by pairing code
const linkPatientRoute = createRoute({
  method: "post",
  path: "/patients/link",
  tags: ["Care"],
  summary: "Link a patient",
  description: "Links a patient to the caregiver using the patient's pairing code.",
  request: {
    body: {
      content: { "application/json": { schema: LinkSchema } },
      required: true,
    },
  },
  responses: {
    200: {
      content: {
        "application/json": { schema: z.object({ patient: PatientDetailSchema }) },
      },
      description: "Patient linked",
    },
    400: { content: { "application/json": { schema: ErrorResponse } }, description: "Bad request" },
    401: { content: { "application/json": { schema: ErrorResponse } }, description: "Unauthorized" },
    403: { content: { "application/json": { schema: ErrorResponse } }, description: "Forbidden" },
    404: { content: { "application/json": { schema: ErrorResponse } }, description: "Not found" },
    409: { content: { "application/json": { schema: ErrorResponse } }, description: "Conflict" },
  },
});

app.openapi(linkPatientRoute, async (c) => {
  const auth = c.get("user");
  if (auth.role !== "caregiver") {
    return c.json({ error: "Only caregivers can link patients" }, 403);
  }

  const { pairingCode } = c.req.valid("json");
  const code = normalizePairingCode(pairingCode);

  const patient = await db.query.users.findFirst({
    where: and(eq(users.pairingCode, code), eq(users.role, "patient")),
  });

  if (!patient) {
    return c.json({ error: "Invalid pairing code" }, 404);
  }

  if (patient.id === auth.userId) {
    return c.json({ error: "You cannot link to yourself" }, 400);
  }

  const existing = await db.query.patientLinks.findFirst({
    where: and(
      eq(patientLinks.caregiverId, auth.userId),
      eq(patientLinks.patientId, patient.id)
    ),
  });

  if (existing) {
    return c.json({ error: "Patient already linked" }, 409);
  }

  await db
    .insert(patientLinks)
    .values({ caregiverId: auth.userId, patientId: patient.id });

  return c.json({
    patient: { id: patient.id, name: patient.name, phone: patient.phone },
  });
});

// GET /patients/:id — patient detail with last test date + recent tests
const getPatientRoute = createRoute({
  method: "get",
  path: "/patients/{id}",
  tags: ["Care"],
  summary: "Get linked patient",
  description: "Returns a linked patient's details, last test date, and recent tests.",
  request: {
    params: z.object({ id: z.string() }),
  },
  responses: {
    200: {
      content: {
        "application/json": {
          schema: z.object({
            patient: PatientDetailSchema,
            lastTestAt: z.string().nullable(),
            tests: z.array(TestSchema),
          }),
        },
      },
      description: "Patient detail",
    },
    401: { content: { "application/json": { schema: ErrorResponse } }, description: "Unauthorized" },
    403: { content: { "application/json": { schema: ErrorResponse } }, description: "Forbidden" },
    404: { content: { "application/json": { schema: ErrorResponse } }, description: "Not found" },
  },
});

app.openapi(getPatientRoute, async (c) => {
  const auth = c.get("user");
  if (auth.role !== "caregiver") {
    return c.json({ error: "Only caregivers can view patients" }, 403);
  }

  const { id } = c.req.valid("param");

  const link = await db.query.patientLinks.findFirst({
    where: and(eq(patientLinks.caregiverId, auth.userId), eq(patientLinks.patientId, id)),
  });
  if (!link) {
    return c.json({ error: "Patient not linked to you" }, 404);
  }

  const patient = await db.query.users.findFirst({ where: eq(users.id, id) });
  if (!patient) {
    return c.json({ error: "Patient not found" }, 404);
  }

  const tests = await db
    .select()
    .from(testSessions)
    .where(eq(testSessions.userId, id))
    .orderBy(desc(testSessions.takenAt))
    .limit(10);

  return c.json({
    patient: { id: patient.id, name: patient.name, phone: patient.phone },
    lastTestAt: tests[0]?.takenAt ? new Date(tests[0].takenAt).toISOString() : null,
    tests: tests.map((t) => ({ id: t.id, takenAt: new Date(t.takenAt).toISOString() })),
  });
});

// POST /tests — record a test taken by the patient
const recordTestRoute = createRoute({
  method: "post",
  path: "/tests",
  tags: ["Care"],
  summary: "Record a test",
  description: "Records that the authenticated patient took a NeuroShield Sense test.",
  responses: {
    200: {
      content: { "application/json": { schema: TestSchema } },
      description: "Test recorded",
    },
    401: { content: { "application/json": { schema: ErrorResponse } }, description: "Unauthorized" },
    403: { content: { "application/json": { schema: ErrorResponse } }, description: "Forbidden" },
  },
});

app.openapi(recordTestRoute, async (c) => {
  const auth = c.get("user");
  if (auth.role !== "patient") {
    return c.json({ error: "Only patients can record tests" }, 403);
  }

  const [session] = await db
    .insert(testSessions)
    .values({ userId: auth.userId, takenAt: new Date() })
    .returning();

  return c.json({
    id: session.id,
    takenAt: new Date(session.takenAt).toISOString(),
  });
});

// GET /tests — list the patient's test history
const listTestsRoute = createRoute({
  method: "get",
  path: "/tests",
  tags: ["Care"],
  summary: "List test sessions",
  description: "Returns the authenticated patient's test sessions, most recent first.",
  responses: {
    200: {
      content: {
        "application/json": { schema: z.object({ tests: z.array(TestSchema) }) },
      },
      description: "Test sessions",
    },
    401: { content: { "application/json": { schema: ErrorResponse } }, description: "Unauthorized" },
    403: { content: { "application/json": { schema: ErrorResponse } }, description: "Forbidden" },
  },
});

app.openapi(listTestsRoute, async (c) => {
  const auth = c.get("user");
  if (auth.role !== "patient") {
    return c.json({ error: "Only patients can list tests" }, 403);
  }

  const tests = await db
    .select()
    .from(testSessions)
    .where(eq(testSessions.userId, auth.userId))
    .orderBy(desc(testSessions.takenAt))
    .limit(20);

  return c.json({
    tests: tests.map((t) => ({
      id: t.id,
      takenAt: new Date(t.takenAt).toISOString(),
    })),
  });
});
export default app;
