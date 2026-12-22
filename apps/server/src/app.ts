import { sql } from "drizzle-orm"
import { Hono } from "hono"
import { logger } from "hono/logger"
import { auth, requireSession } from "./auth"
import { db } from "./db"
import { sync } from "./sync"

export const app = new Hono()
  .use(logger())
  .get("/health", (c) => c.json({ ok: true }))
  // Separate from /health so Fly's health check doesn't fail (and restart the
  // server) whenever the database is paused or unreachable.
  .get("/health/db", async (c) => {
    try {
      await db.execute(sql`select 1`)
      return c.json({ ok: true })
    } catch (error) {
      console.error("database health check failed", error)
      return c.json({ ok: false }, 503)
    }
  })
  .on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw))
  .get("/me", requireSession, (c) => c.json({ user: c.get("user") }))
  .route("/sync", sync)

export type AppType = typeof app
export type { WireFlow, WireRating } from "./sync"
