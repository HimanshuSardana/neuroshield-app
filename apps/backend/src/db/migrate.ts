import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import { join } from "path";
import { db } from "./index";

/**
 * Apply any pending Drizzle migrations from `apps/backend/drizzle`.
 * Uses Drizzle's built-in `bun:sqlite` migrator, so no extra SQLite driver
 * (better-sqlite3 / libsql) is needed at runtime. Idempotent.
 */
export function runMigrations(): void {
  migrate(db, { migrationsFolder: join(import.meta.dir, "../../drizzle") });
}

if (import.meta.main) {
  runMigrations();
  console.log("[db] migrations applied");
}
