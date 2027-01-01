/**
 * A throwaway local Postgres (PGlite, in memory) for trying migrations, seeds and refreshes
 * without touching Supabase. Data is lost when it stops.
 *
 *   npm run db:local
 *   SUPABASE_DB_URL=postgres://postgres:postgres@127.0.0.1:54329/postgres DB_POOL_MAX=1 npm run db:migrate
 */
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

async function main() {
  const port = Number(process.env.PORT ?? 54329);
  const pg = await PGlite.create();
  await pg.exec("create role anon nologin; create role authenticated nologin;");
  const server = new PGLiteSocketServer({ db: pg, port, host: "127.0.0.1", maxConnections: 8 });
  await server.start();
  console.log(`local Postgres ready: postgres://postgres:postgres@127.0.0.1:${port}/postgres (Ctrl+C to stop)`);
  const stop = async () => {
    await server.stop();
    await pg.close();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

main();
