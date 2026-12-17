import { Pool, type PoolClient } from "pg";

declare global {
  // Keep one pool across hot reloads in development.
  var __seatsPool: Pool | undefined;
}

export function getPool(): Pool {
  if (!globalThis.__seatsPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not set");
    // connectionTimeoutMillis: if every connection is busy, fail after 5 s instead of queueing forever.
    const pool = new Pool({ connectionString, max: 10, connectionTimeoutMillis: 5_000 });
    // An idle connection can drop (database restart, network). Without a listener, Node treats
    // the pool's "error" event as an uncaught exception and the whole server exits.
    pool.on("error", (error) => console.error("[db] idle client error:", error.message));
    globalThis.__seatsPool = pool;
  }
  return globalThis.__seatsPool;
}

/** Runs `fn` in one transaction: COMMIT if it returns, ROLLBACK if it throws. */
export async function withTransaction<T>(pool: Pool, fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  let broken: Error | undefined;
  try {
    await client.query("BEGIN");
    // A request waiting on a busy event's lock holds a pool connection. Give up after 5 s so a
    // hot event cannot use up the pool and stall requests for other events.
    await client.query("SET LOCAL lock_timeout = '5s'");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch((rollbackError: Error) => {
      // The connection is in an unknown state: destroy it instead of returning it to the pool.
      broken = rollbackError;
    });
    throw error;
  } finally {
    client.release(broken);
  }
}
