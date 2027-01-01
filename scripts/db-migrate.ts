/**
 * Apply SQL migrations from supabase/migrations in name order, once each.
 * Applied names are recorded in ops.schema_migrations (not exposed to the public API).
 *
 *   npm run db:migrate
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import { closeDb, db } from "../src/lib/db";

async function main() {
  loadEnvConfig(process.cwd());
  const sql = db();
  await sql`create schema if not exists ops`;
  await sql`revoke all on schema ops from public`;
  await sql`create table if not exists ops.schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
  const applied = new Set((await sql`select name from ops.schema_migrations`).map((r) => r.name as string));

  const dir = path.join(process.cwd(), "supabase", "migrations");
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
  for (const f of files) {
    if (applied.has(f)) {
      console.log(`skip ${f} (applied)`);
      continue;
    }
    const body = await readFile(path.join(dir, f), "utf8");
    console.log(`apply ${f}`);
    await sql.unsafe(body); // each file carries its own begin/commit
    await sql`insert into ops.schema_migrations (name) values (${f})`;
  }
  console.log("migrations up to date");
}

main()
  .catch((e) => {
    // Print the database error without the connection string.
    console.error(`migration failed: ${(e as Error).message}`);
    process.exitCode = 1;
  })
  .finally(closeDb);
