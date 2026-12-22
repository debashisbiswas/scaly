import Storage from "expo-sqlite/kv-store"
import { useEffect, useSyncExternalStore } from "react"
import { AppState } from "react-native"

import { authClient } from "@/api/auth"

import { syncFlows } from "./flowsSync"
import { syncPracticeRatings } from "./ratingsSync"
import type { SyncStatus } from "./syncStatus"

// Waits for a burst of ratings to settle before syncing them
const SOON_DELAY_MS = 5000

const IDLE: SyncStatus = { syncing: false, lastSyncedAt: null, failing: false }

function lastSyncedStorageKey(userId: string) {
  return `sync.lastSyncedAt.${userId}`
}

// Syncs in the background: on launch and sign-in, whenever the app comes back to
// the foreground, and shortly after local changes. Failures are only logged; the
// next trigger retries, and nothing is lost meanwhile since everything is
// saved locally first.
export namespace BackgroundSync {
  let userId: string | null = null
  let running = false
  let rerun = false
  let soonTimeout: ReturnType<typeof setTimeout> | null = null
  const pullListeners = new Set<() => void>()
  let status = IDLE
  const statusListeners = new Set<() => void>()

  function setStatus(next: Partial<SyncStatus>) {
    status = { ...status, ...next }
    statusListeners.forEach((listener) => listener())
  }

  export function getStatus() {
    return status
  }

  export function onStatusChange(listener: () => void) {
    statusListeners.add(listener)
    return () => {
      statusListeners.delete(listener)
    }
  }

  export function setUser(id: string | null) {
    userId = id
    setStatus(IDLE)

    if (!id) {
      return
    }

    void Storage.getItemAsync(lastSyncedStorageKey(id)).then((stored) => {
      // Skip if a sync already finished, or the account changed meanwhile
      if (stored && userId === id && !status.lastSyncedAt) {
        setStatus({ lastSyncedAt: new Date(Number(stored)) })
      }
    })
    request()
  }

  export function request() {
    if (!userId) {
      return
    }

    if (running) {
      rerun = true
      return
    }

    void run(userId)
  }

  export function requestSoon() {
    if (soonTimeout) {
      clearTimeout(soonTimeout)
    }
    soonTimeout = setTimeout(() => {
      soonTimeout = null
      request()
    }, SOON_DELAY_MS)
  }

  // Runs whenever a sync brings in changes from another device, so screens
  // can reload what they show.
  export function onPulled(listener: () => void) {
    pullListeners.add(listener)
    return () => {
      pullListeners.delete(listener)
    }
  }

  async function run(id: string) {
    running = true
    setStatus({ syncing: true })

    try {
      // Flows first, so pulled ratings find the flows they were made in
      const flowsResult = await syncFlows(id)
      console.log("[sync] flows synced", flowsResult)
      const ratingsResult = await syncPracticeRatings(id)
      console.log("[sync] practice ratings synced", ratingsResult)

      const syncedAt = new Date()
      await Storage.setItemAsync(
        lastSyncedStorageKey(id),
        String(syncedAt.getTime()),
      )
      if (userId === id) {
        setStatus({ lastSyncedAt: syncedAt, failing: false })
      }

      if (flowsResult.pulled > 0 || ratingsResult.pulled > 0) {
        pullListeners.forEach((listener) => listener())
      }
    } catch (error) {
      console.log("[sync] failed; will retry on the next trigger", { error })
      if (userId === id) {
        setStatus({ failing: true })
      }
    } finally {
      running = false
      setStatus({ syncing: false })
    }

    if (rerun) {
      rerun = false
      request()
    }
  }
}

// Mounted once at the root
export function useBackgroundSync() {
  const { data: session } = authClient.useSession()
  const userId = session?.user.id ?? null

  useEffect(() => {
    BackgroundSync.setUser(userId)
  }, [userId])

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        BackgroundSync.request()
      }
    })
    return () => subscription.remove()
  }, [])
}

export function useSyncStatus() {
  return useSyncExternalStore(
    BackgroundSync.onStatusChange,
    BackgroundSync.getStatus,
  )
}
