/**
 * Shared safeguard for local smoke scripts.
 *
 * MUST be the FIRST import in every smoke script (import "./smoke-env"; before
 * anything that imports ../lib/db). ES modules evaluate imports in source
 * order, so this sets the environment before ../lib/db resolves its database
 * URL at module scope.
 *
 * Default (safe) mode:
 *   - Deletes ambient TURSO_DATABASE_URL / TURSO_AUTH_TOKEN / DATABASE_URL so a
 *     developer's shell env cannot silently point a destructive script at a
 *     real database.
 *   - Creates a disposable temp SQLite file, applies every drizzle migration
 *     to it (reusing scripts/migrate.ts), and points DATABASE_PATH at it.
 *
 * Opt-in dangerous mode (run against a real database on purpose):
 *   SMOKE_ALLOW_WIPE=1 DATABASE_PATH=data/app.db npx tsx scripts/smoke.ts
 * The explicit target is required so an implicit default can never be wiped.
 *
 * Note: this module is synchronous on purpose — tsx compiles to CJS, which
 * does not support top-level await.
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const wipeEnabled = process.env.SMOKE_ALLOW_WIPE === "1" || process.env.SMOKE_ALLOW_WIPE === "true";

if (wipeEnabled) {
  const target =
    process.env.TURSO_DATABASE_URL ?? process.env.DATABASE_URL ?? process.env.DATABASE_PATH;
  if (!target) {
    throw new Error(
      "SMOKE_ALLOW_WIPE requires an explicit database target (DATABASE_PATH, DATABASE_URL " +
        "or TURSO_DATABASE_URL). Refusing to run destructive tests against the implicit default dev DB.",
    );
  }
  console.warn(`[smoke-env] WARNING: destructive smoke tests will run against real database: ${target}`);
} else {
  delete process.env.TURSO_DATABASE_URL;
  delete process.env.TURSO_AUTH_TOKEN;
  delete process.env.DATABASE_URL;

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "readhome-smoke-"));
  const dbFile = path.join(dir, "smoke.db");
  process.env.DATABASE_PATH = dbFile;

  // Apply the real migrations to the disposable database via scripts/migrate.ts
  // (spawned synchronously so the schema exists before the script's first query).
  execSync("npx tsx scripts/migrate.ts", {
    env: { ...process.env },
    stdio: ["ignore", "ignore", "inherit"],
  });

  console.log(`[smoke-env] using disposable database: ${dbFile}`);
}
