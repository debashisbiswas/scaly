import { authClient } from "./auth"
import { createApiClient } from "./client"
import { apiUrl } from "./url"

export { apiUrl }

// Better Auth keeps the session cookie in SecureStore; attach it to every
// request to our own API.
export const api = createApiClient(apiUrl, {
  headers: async (): Promise<Record<string, string>> => {
    const cookie = await authClient.getCookie()
    return cookie ? { Cookie: cookie } : {}
  },
  // Native fetch would otherwise manage its own cookies alongside ours.
  init: { credentials: "omit" },
})
