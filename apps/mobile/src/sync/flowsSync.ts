import { and, eq, isNotNull, isNull } from "drizzle-orm"
import Storage from "expo-sqlite/kv-store"

import { api } from "@/api"
import { db } from "@/db/client"
import { flows } from "@/db/schema"

import { FlowWire } from "./flowWire"

// Matches the server's page size
const PUSH_BATCH_SIZE = 200

function cursorStorageKey(userId: string) {
  return `sync.flows.cursor.${userId}`
}

// Brings this device's flows (including deletions and order) in line with
// the server's. For each flow the most recently updated version wins.
export async function syncFlows(userId: string) {
  // Merge on first sign-in, as for practice ratings
  await db.update(flows).set({ userId }).where(isNull(flows.userId))

  const pushed = await pushFlows(userId)
  const pulled = await pullFlows(userId)

  return { pushed, pulled }
}

async function pushFlows(userId: string) {
  let pushed = 0

  while (true) {
    const unsynced = await db
      .select()
      .from(flows)
      .where(
        and(
          eq(flows.userId, userId),
          isNull(flows.syncedAt),
          isNotNull(flows.position),
        ),
      )
      .limit(PUSH_BATCH_SIZE)

    if (unsynced.length === 0) {
      return pushed
    }

    const response = await api.sync.flows.$post({
      json: { flows: unsynced.map(FlowWire.fromRow) },
    })

    if (!response.ok) {
      throw new Error(`Pushing flows failed (${response.status})`)
    }

    const syncedAt = new Date()

    for (const row of unsynced) {
      // Skipped if the flow changed again during the push; it goes next time
      await db
        .update(flows)
        .set({ syncedAt })
        .where(and(eq(flows.id, row.id), eq(flows.updatedAt, row.updatedAt)))
    }
    pushed += unsynced.length
  }
}

async function pullFlows(userId: string) {
  let cursor = Number(
    (await Storage.getItemAsync(cursorStorageKey(userId))) ?? 0,
  )
  let pulled = 0

  while (true) {
    const response = await api.sync.flows.$get({
      query: { after: String(cursor) },
    })

    if (!response.ok) {
      throw new Error(`Pulling flows failed (${response.status})`)
    }

    const page = await response.json()
    const syncedAt = new Date()

    for (const remote of page.flows) {
      const [local] = await db
        .select()
        .from(flows)
        .where(eq(flows.id, remote.id))

      // Flows this device pushed come back too
      if (local && FlowWire.matches(local, remote)) {
        continue
      }

      if (!FlowWire.shouldTakeRemote(local, remote)) {
        continue
      }

      const row = FlowWire.toRow(remote, userId, syncedAt)
      await db
        .insert(flows)
        .values(row)
        .onConflictDoUpdate({ target: flows.id, set: row })
      pulled += 1
    }

    cursor = page.cursor
    await Storage.setItemAsync(cursorStorageKey(userId), String(cursor))

    if (!page.hasMore) {
      return pulled
    }
  }
}
