/**
 * Local stack for the admin end-to-end test (`npm run e2e:admin`, after `npm run build`):
 * - a throwaway in-memory Postgres (PGlite), migrated and seeded (no prices),
 * - a tiny stand-in for Supabase Auth that knows two test sessions (owner and someone else),
 * - the built site on port 4174, pointed at both.
 * Nothing touches the real Supabase project or sends email.
 */
import { spawn, type ChildProcess } from "node:child_process";
import http from "node:http";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const DB_PORT = 54331;
const AUTH_PORT = 54401;
const SITE_PORT = 4174;
export const E2E_OWNER = "owner@example.test";

const USERS: Record<string, string> = { "e2e-owner-token": E2E_OWNER, "e2e-other-token": "someone@example.test" };
const otpRequests: string[] = [];

function startAuth() {
  return http
    .createServer((req, res) => {
      const json = (status: number, body: unknown) => {
        res.writeHead(status, { "Content-Type": "application/json" });
        res.end(JSON.stringify(body));
      };
      const url = new URL(req.url ?? "/", `http://127.0.0.1:${AUTH_PORT}`);
      if (req.method === "GET" && url.pathname === "/auth/v1/user") {
        const token = (req.headers.authorization ?? "").replace(/^Bearer /, "");
        const email = USERS[token.split(".")[1] ? Buffer.from(token.split(".")[1], "base64url").toString().match(/"sub":"([^"]+)"/)?.[1] ?? "" : ""];
        if (!email) return json(401, { code: 401, error_code: "bad_jwt", msg: "invalid JWT" });
        return json(200, {
          id: `id-${email}`, aud: "authenticated", role: "authenticated", email, email_confirmed_at: "2027-01-01T00:00:00Z",
          app_metadata: { provider: "email" }, user_metadata: {}, created_at: "2027-01-01T00:00:00Z",
        });
      }
      if (req.method === "POST" && url.pathname === "/auth/v1/otp") {
        let body = "";
        req.on("data", (c) => (body += c));
        req.on("end", () => {
          otpRequests.push(body);
          json(200, {});
        });
        return;
      }
      if (req.method === "POST" && url.pathname === "/auth/v1/verify") {
        // Code "123456" for the owner's address, or link hashes e2e-owner-hash / e2e-other-hash.
        let body = "";
        req.on("data", (c) => (body += c));
        req.on("end", () => {
          const b = JSON.parse(body || "{}");
          const sub =
            b.token === "123456" && b.email === "owner@example.test" ? "e2e-owner-token"
            : b.token_hash === "e2e-owner-hash" ? "e2e-owner-token"
            : b.token_hash === "e2e-other-hash" ? "e2e-other-token"
            : null;
          if (!sub) return json(403, { code: 403, error_code: "otp_expired", msg: "Token has expired or is invalid" });
          const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
          const exp = Math.floor(Date.now() / 1000) + 3600;
          const email = USERS[sub];
          json(200, {
            access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub, exp, aud: "authenticated", role: "authenticated" })}.e2e`,
            refresh_token: "e2e-refresh", token_type: "bearer", expires_in: 3600, expires_at: exp,
            user: { id: `id-${email}`, aud: "authenticated", role: "authenticated", email, app_metadata: { provider: "email" }, user_metadata: {}, created_at: "2027-01-01T00:00:00Z" },
          });
        });
        return;
      }
      if (req.method === "POST" && url.pathname === "/auth/v1/logout") {
        res.writeHead(204).end();
        return;
      }
      if (req.method === "GET" && url.pathname === "/__e2e/otp") return json(200, otpRequests.map((b) => JSON.parse(b).email));
      json(404, { msg: "not in the e2e stand-in" });
    })
    .listen(AUTH_PORT, "127.0.0.1");
}

function run(cmd: string, args: string[], env: NodeJS.ProcessEnv): Promise<void> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { env, stdio: "inherit", shell: process.platform === "win32" });
    p.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} ${args.join(" ")} exited ${code}`))));
  });
}

async function main() {
  const pg = await PGlite.create();
  await pg.exec("create role anon nologin; create role authenticated nologin;");
  // Pages and route handlers are bundled apart, each with its own pool, so allow a few connections.
  const db = new PGLiteSocketServer({ db: pg, port: DB_PORT, host: "127.0.0.1", maxConnections: 8 });
  await db.start();
  const auth = startAuth();

  const env: NodeJS.ProcessEnv = {
    ...process.env,
    SUPABASE_DB_URL: `postgres://postgres:postgres@127.0.0.1:${DB_PORT}/postgres`,
    DB_POOL_MAX: "1",
    SUPABASE_URL: `http://127.0.0.1:${AUTH_PORT}`,
    SUPABASE_PUBLISHABLE_KEY: "e2e-publishable-key",
    ADMIN_EMAIL: E2E_OWNER,
  };
  await run("npx", ["tsx", "scripts/db-migrate.ts"], env);
  await run("npx", ["tsx", "scripts/db-seed.ts"], env);

  const site: ChildProcess = spawn("npx", ["next", "start", "-p", String(SITE_PORT), "-H", "127.0.0.1"], {
    env, stdio: "inherit", shell: process.platform === "win32",
  });
  const stop = async () => {
    site.kill();
    auth.close();
    await db.stop();
    await pg.close();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  site.on("exit", stop);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
