import { expoClient } from "@better-auth/expo/client"
import { createAuthClient } from "better-auth/react"
import * as AppleAuthentication from "expo-apple-authentication"
import * as Crypto from "expo-crypto"
import * as SecureStore from "expo-secure-store"
import { useEffect } from "react"

import { LocalAccount } from "./localAccount"
import { apiUrl } from "./url"

export const authClient = createAuthClient({
  baseURL: apiUrl,
  plugins: [
    expoClient({
      scheme: "scaly",
      storagePrefix: "scaly",
      storage: SecureStore,
    }),
  ],
})

// Keeps LocalAccount pointed at whoever signs in. Mounted once at the root.
export function useRememberSignedInAccount() {
  const { data: session } = authClient.useSession()
  const userId = session?.user.id

  useEffect(() => {
    if (userId) {
      LocalAccount.remember(userId).catch((error) => {
        console.error("[auth] failed to remember account", { error })
      })
    }
  }, [userId])
}

// Only forgets the account once the server confirms the sign-out; a failed
// sign-out (e.g. offline) leaves the user signed in.
export async function signOut() {
  const result = await authClient.signOut()

  if (!result.error) {
    await LocalAccount.forget()
  }

  return result
}

export async function signInWithApple() {
  // Echoed back inside Apple's ID token; the server checks it matches so a
  // captured token can't be replayed.
  const nonce = Crypto.randomUUID()
  const credential = await AppleAuthentication.signInAsync({
    requestedScopes: [
      AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
      AppleAuthentication.AppleAuthenticationScope.EMAIL,
    ],
    nonce,
  })
  if (!credential.identityToken) {
    throw new Error("Apple sign-in returned no identity token")
  }

  return authClient.signIn.social({
    provider: "apple",
    idToken: {
      token: credential.identityToken,
      nonce,
      // Apple only shares the name on the first sign-in, and never in the
      // token itself.
      user: credential.fullName
        ? {
            name: {
              firstName: credential.fullName.givenName ?? undefined,
              lastName: credential.fullName.familyName ?? undefined,
            },
          }
        : undefined,
    },
  })
}
