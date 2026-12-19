// Only ever `import type` from @scaly/server so server code stays out of the
// app bundle.
import type { AppType } from "@scaly/server"
import { hc, type ClientRequestOptions } from "hono/client"

export function createApiClient(
  baseUrl: string,
  options?: ClientRequestOptions,
) {
  return hc<AppType>(baseUrl, options)
}
