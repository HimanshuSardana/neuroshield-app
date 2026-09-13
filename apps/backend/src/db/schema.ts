import { sqliteTable, text, integer, unique } from "drizzle-orm/sqlite-core";
import { createId } from "@paralleldrive/cuid2";

export const users = sqliteTable("users", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => createId()),
  name: text("name").notNull(),
  phone: text("phone").notNull().unique(),
  role: text("role", { enum: ["caregiver", "patient"] }).notNull(),
  // Unique pairing code shown to patients so a caregiver can link them.
  // Nullable for legacy rows; generated lazily on first /me fetch.
  pairingCode: text("pairing_code").unique(),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const otps = sqliteTable("otps", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => createId()),
  phone: text("phone").notNull(),
  code: text("code").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  used: integer("used", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const reminderCalls = sqliteTable("reminder_calls", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => createId()),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  phone: text("phone").notNull(),
  scheduledAt: integer("scheduled_at", { mode: "timestamp" }).notNull(),
  message: text("message"),
  status: text("status", { enum: ["pending", "completed", "failed", "cancelled"] })
    .notNull()
    .default("pending"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Otp = typeof otps.$inferSelect;
export type ReminderCall = typeof reminderCalls.$inferSelect;
export type NewReminderCall = typeof reminderCalls.$inferInsert;

// ── Patient Links ───────────────────────────────────────
// Links a caregiver to the patients they monitor (many-to-many).
export const patientLinks = sqliteTable(
  "patient_links",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => createId()),
    caregiverId: text("caregiver_id")
      .notNull()
      .references(() => users.id),
    patientId: text("patient_id")
      .notNull()
      .references(() => users.id),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    unique("caregiver_patient_unique").on(table.caregiverId, table.patientId),
  ]
);

// ── Test Sessions ──────────────────────────────────────
// Records when a patient takes a NeuroShield Sense test.
export const testSessions = sqliteTable("test_sessions", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => createId()),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  takenAt: integer("taken_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type PatientLink = typeof patientLinks.$inferSelect;
export type TestSession = typeof testSessions.$inferSelect;
