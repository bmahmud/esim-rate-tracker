import postgres from "postgres";

/**
 * Server-side Postgres connection (Supabase session pooler). Never import this from client code:
 * SUPABASE_DB_URL carries the database password and has full access.
 */

let client: postgres.Sql | null = null;

/** bigint columns hold ids and minor units; both fit in a safe JS integer. */
const bigintAsNumber = {
  to: 20,
  from: [20],
  serialize: (x: number | bigint) => String(x),
  parse: (x: string) => {
    const n = Number(x);
    if (!Number.isSafeInteger(n)) throw new Error(`bigint out of range: ${x}`);
    return n;
  },
};

export function db(): postgres.Sql {
  if (client) return client;
  const url = process.env.SUPABASE_DB_URL;
  if (!url) throw new Error("SUPABASE_DB_URL is not set");
  client = postgres(url, {
    prepare: false, // required by the Supabase pooler in transaction mode; harmless in session mode
    max: Number(process.env.DB_POOL_MAX ?? 3),
    idle_timeout: 20,
    connect_timeout: 15,
    onnotice: () => {},
    types: { bigint: bigintAsNumber },
  });
  return client;
}

export async function closeDb() {
  if (client) {
    await client.end({ timeout: 5 });
    client = null;
  }
}
