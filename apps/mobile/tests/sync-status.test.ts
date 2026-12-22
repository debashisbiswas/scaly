import { describe, expect, it } from "vitest"

import { describeSyncStatus } from "@/sync/syncStatus"

const now = new Date("2026-12-21T12:00:00Z")

function syncedAgo(minutes: number) {
  return describeSyncStatus(
    {
      syncing: false,
      failing: false,
      lastSyncedAt: new Date(now.getTime() - minutes * 60_000),
    },
    now,
  )
}

describe("describeSyncStatus", () => {
  it("describes how long ago the last sync was", () => {
    expect(syncedAgo(0.5)).toBe("Synced just now")
    expect(syncedAgo(5)).toBe("Synced 5 min ago")
    expect(syncedAgo(130)).toBe("Synced 2 hr ago")
    expect(syncedAgo(60 * 24)).toBe("Synced 1 day ago")
    expect(syncedAgo(60 * 24 * 3)).toBe("Synced 3 days ago")
  })

  it("prefers syncing, then failing, over the last sync time", () => {
    const lastSyncedAt = new Date(now.getTime() - 5 * 60_000)

    expect(
      describeSyncStatus({ syncing: true, failing: true, lastSyncedAt }, now),
    ).toBe("Syncing…")
    expect(
      describeSyncStatus({ syncing: false, failing: true, lastSyncedAt }, now),
    ).toBe("Couldn’t sync, will retry")
    expect(
      describeSyncStatus(
        { syncing: false, failing: false, lastSyncedAt: null },
        now,
      ),
    ).toBe("Not synced yet")
  })
})
