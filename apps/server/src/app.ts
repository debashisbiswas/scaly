import { Hono } from "hono"

// Routes are chained so that `AppType` carries every route's types for the
// typed client in apps/mobile.
export const app = new Hono().get("/health", (c) => c.json({ ok: true }))

export type AppType = typeof app
