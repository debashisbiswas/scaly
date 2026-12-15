// Only ever `import type` from @scaly/server so server code stays out of the
// app bundle.
import type { AppType } from "@scaly/server"
import { hc } from "hono/client"

export function createApiClient(baseUrl: string) {
  return hc<AppType>(baseUrl)
}

export const api = createApiClient(
  process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000",
)
