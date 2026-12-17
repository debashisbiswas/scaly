import { expo } from "@better-auth/expo"
import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { createMiddleware } from "hono/factory"
import { db } from "./db"
import * as schema from "./db/schema"

const DAY_SECONDS = 60 * 60 * 24

// Reads BETTER_AUTH_SECRET and BETTER_AUTH_URL from the environment.
export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  plugins: [expo()],
  trustedOrigins: ["scaly://"],
  session: {
    // Long-lived so mobile users rarely get signed out; renewed daily on use.
    expiresIn: 90 * DAY_SECONDS,
    updateAge: DAY_SECONDS,
  },
})

type AuthEnv = {
  Variables: {
    user: typeof auth.$Infer.Session.user
    session: typeof auth.$Infer.Session.session
  }
}

// Per-route rather than global so routes like /health never touch the
// database.
export const requireSession = createMiddleware<AuthEnv>(async (c, next) => {
  const result = await auth.api.getSession({ headers: c.req.raw.headers })
  if (!result) {
    return c.json({ error: "unauthorized" }, 401)
  }
  c.set("user", result.user)
  c.set("session", result.session)
  await next()
})
