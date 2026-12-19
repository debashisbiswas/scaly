import { expo } from "@better-auth/expo"
import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { defineMiddleware } from "hono/handler"
import { db } from "./db"
import * as schema from "./db/schema"

const DAY_SECONDS = 60 * 60 * 24

const IOS_BUNDLE_ID = "com.maestoso.scaly"

// Reads BETTER_AUTH_SECRET and BETTER_AUTH_URL from the environment.
export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  plugins: [expo()],
  trustedOrigins: ["scaly://"],
  socialProviders: {
    // Native sign-in only: the app sends Apple's ID token, which is verified
    // against Apple's public keys with the bundle ID as audience, so no client
    // secret is needed.
    apple: {
      clientId: IOS_BUNDLE_ID,
      appBundleIdentifier: IOS_BUNDLE_ID,
    },
  },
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
export const requireSession = defineMiddleware<AuthEnv>(async (c, next) => {
  const result = await auth.api.getSession({ headers: c.req.raw.headers })
  if (!result) {
    return c.json({ error: "unauthorized" }, 401)
  }
  c.set("user", result.user)
  c.set("session", result.session)
  await next()
})
