import { drizzle } from "drizzle-orm/node-postgres"
import { Pool } from "pg"
import * as schema from "./schema"

// The pool connects lazily, so importing this doesn't require a database.
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Recycle connections as Fly Managed Postgres recommends.
  maxLifetimeSeconds: 600,
  idleTimeoutMillis: 300_000,
})

// Idle connections can be dropped by the database (restarts, failover,
// network issues). Without a listener, pg's "error" event crashes the
// process; the pool replaces the connection on the next query.
pool.on("error", (error) => {
  console.error("idle database connection closed", error.message)
})

export const db = drizzle(pool, { schema })
