import { Pool, type PoolClient } from "pg";

declare global {
  // Keep one pool across hot reloads in development.
  var __seatsPool: Pool | undefined;
}

export function getPool(): Pool {
  if (!globalThis.__seatsPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not set");
    globalThis.__seatsPool = new Pool({ connectionString, max: 10 });
  }
  return globalThis.__seatsPool;
}

/** Runs `fn` in one transaction: COMMIT if it returns, ROLLBACK if it throws. */
export async function withTransaction<T>(pool: Pool, fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
