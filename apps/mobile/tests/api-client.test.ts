import { createApiClient } from "@/api/client"
import { app } from "@scaly/server"
import { describe, expect, it } from "vitest"

describe("api client", () => {
  it("reaches the server's health check", async () => {
    const client = createApiClient("http://localhost")
    const res = await client.health.$get(undefined, {
      fetch: (input: RequestInfo | URL, init?: RequestInit) =>
        app.request(input, init),
    })
    expect(res.ok).toBe(true)
    expect(await res.json()).toEqual({ ok: true })
  })
})
