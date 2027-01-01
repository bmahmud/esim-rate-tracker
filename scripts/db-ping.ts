/** Checks the database connection without printing the connection string. */
import { loadEnvConfig } from "@next/env";
import postgres from "postgres";

async function main() {
  loadEnvConfig(process.cwd());
  const url = process.env.SUPABASE_DB_URL;
  if (!url) {
    console.log("SUPABASE_DB_URL is not set");
    process.exit(1);
  }
  const sql = postgres(url, { prepare: false, connect_timeout: 15, max: 1, onnotice: () => {} });
  try {
    const [r] = await sql`select current_setting('server_version') as v, current_user as u, inet_server_addr()::text as addr`;
    console.log(`connected: Postgres ${r.v}, role ${r.u === "postgres" ? "postgres" : "other"}, server address ${String(r.addr).includes(":") ? "IPv6" : "IPv4"}`);
  } catch (e) {
    const err = e as { code?: string; errno?: string };
    console.log(`connect failed: ${err.code ?? err.errno ?? "unknown error"}`);
    process.exitCode = 1;
  } finally {
    await sql.end({ timeout: 2 });
  }
}

main();
