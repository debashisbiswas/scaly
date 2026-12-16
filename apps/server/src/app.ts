import { Hono } from "hono"
import { logger } from "hono/logger"

export const app = new Hono()
  .use(logger())
  .get("/health", (c) => c.json({ ok: true }))

export type AppType = typeof app
