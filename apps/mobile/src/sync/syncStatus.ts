export type SyncStatus = {
  syncing: boolean
  // When the last sync finished, for the signed-in account
  lastSyncedAt: Date | null
  // Whether the most recent attempt failed
  failing: boolean
}

// The menu line describing sync, e.g. "Synced 5 min ago"
export function describeSyncStatus(status: SyncStatus, now: Date) {
  if (status.syncing) {
    return "Syncing…"
  }

  if (status.failing) {
    return "Couldn’t sync, will retry"
  }

  if (!status.lastSyncedAt) {
    return "Not synced yet"
  }

  const minutes = Math.floor(
    (now.getTime() - status.lastSyncedAt.getTime()) / 60_000,
  )

  if (minutes < 1) {
    return "Synced just now"
  }
  if (minutes < 60) {
    return `Synced ${minutes} min ago`
  }

  const hours = Math.floor(minutes / 60)
  if (hours < 24) {
    return `Synced ${hours} hr ago`
  }

  const days = Math.floor(hours / 24)
  return `Synced ${days} ${days === 1 ? "day" : "days"} ago`
}
