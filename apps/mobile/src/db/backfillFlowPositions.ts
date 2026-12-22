import { asc, eq, isNotNull, isNull } from "drizzle-orm"
import Storage from "expo-sqlite/kv-store"
import { useEffect, useState } from "react"

import { FlowOrder } from "@/core/flows/flowOrder"
import { db } from "@/db/client"
import { flows } from "@/db/schema"

// Where flow order lived before positions; only read here
const LEGACY_ORDER_STORAGE_KEY = "flows.order"

// Gives flows created before positions existed one, following the old stored
// order. updatedAt is left alone, so if two devices backfill the same flows
// the server keeps the first version it receives and the other device takes
// it on its next pull.
async function backfillFlowPositions() {
  const unpositioned = await db
    .select({ id: flows.id })
    .from(flows)
    .where(isNull(flows.position))

  if (unpositioned.length === 0) {
    return
  }

  const [firstExisting] = await db
    .select({ position: flows.position })
    .from(flows)
    .where(isNotNull(flows.position))
    .orderBy(asc(flows.position))
    .limit(1)
  const storedOrder = FlowOrder.parseIds(
    await Storage.getItemAsync(LEGACY_ORDER_STORAGE_KEY),
  )
  // Deleted flows get one too, since the server requires it
  const positions = FlowOrder.backfill(
    unpositioned.map((row) => row.id),
    storedOrder,
    firstExisting?.position ?? null,
  )

  await db.transaction(async (tx) => {
    for (const { id, position } of positions) {
      await tx.update(flows).set({ position }).where(eq(flows.id, id))
    }
  })

  console.log("[db] backfilled flow positions", { count: positions.length })
}

// Runs the backfill once migrations have been applied. A failure is logged
// rather than thrown; the next launch retries.
export function useFlowPositionsBackfill(migrationsApplied: boolean) {
  const [isDone, setIsDone] = useState(false)

  useEffect(() => {
    if (!migrationsApplied) {
      return
    }

    backfillFlowPositions()
      .catch((error) => {
        console.error("[db] flow positions backfill failed", error)
      })
      .finally(() => setIsDone(true))
  }, [migrationsApplied])

  return isDone
}
