import { describe, expect, it } from "vitest"
import { app } from "./app"

describe("GET /health", () => {
  it("responds ok", async () => {
    const res = await app.request("/health")
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
  })
})

describe("auth", () => {
  it("serves Better Auth under /api/auth", async () => {
    const res = await app.request("/api/auth/ok")
    expect(res.status).toBe(200)
  })

  it("rejects /me without a session", async () => {
    const res = await app.request("/me")
    expect(res.status).toBe(401)
  })
})
