import Storage from "expo-sqlite/kv-store"

const USER_ID_STORAGE_KEY = "account.userId"

// The account this device's data belongs to. Remembered when a signed-in
// session appears and forgotten only on an explicit sign-out, so an expired
// session or being offline doesn't change who new data belongs to.
export namespace LocalAccount {
  export async function userId() {
    return (await Storage.getItemAsync(USER_ID_STORAGE_KEY)) ?? null
  }

  export async function remember(userId: string) {
    await Storage.setItemAsync(USER_ID_STORAGE_KEY, userId)
  }

  export async function forget() {
    await Storage.removeItemAsync(USER_ID_STORAGE_KEY)
  }
}
