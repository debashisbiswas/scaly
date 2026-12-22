// Only ever `import type` from @scaly/server so server code stays out of the
// app bundle.
import type { WireFlow } from "@scaly/server"

import type { flows } from "@/db/schema"

type Row = typeof flows.$inferSelect
type InsertRow = typeof flows.$inferInsert

// Converts between local flows rows and the shape the sync API sends. userId
// and syncedAt are local bookkeeping and never go over the wire.
export namespace FlowWire {
  // Only for flows with a position, which is all of them once the backfill
  // has run
  export function fromRow(row: Row): WireFlow {
    if (row.position === null) {
      throw new Error(`Flow ${row.id} has no position`)
    }

    return {
      id: row.id,
      name: row.name,
      configJson: row.configJson,
      position: row.position,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      deletedAt: row.deletedAt?.toISOString() ?? null,
    }
  }

  export function toRow(
    flow: WireFlow,
    userId: string,
    syncedAt: Date,
  ): InsertRow {
    return {
      id: flow.id,
      name: flow.name,
      configJson: flow.configJson,
      position: flow.position,
      createdAt: new Date(flow.createdAt),
      updatedAt: new Date(flow.updatedAt),
      deletedAt: flow.deletedAt ? new Date(flow.deletedAt) : null,
      userId,
      syncedAt,
    }
  }

  // Whether the local row already matches a pulled version, e.g. one this
  // device pushed
  export function matches(local: Row, remote: WireFlow) {
    return (
      local.syncedAt !== null &&
      local.name === remote.name &&
      local.configJson === remote.configJson &&
      local.position === remote.position &&
      local.createdAt.getTime() === Date.parse(remote.createdAt) &&
      local.updatedAt.getTime() === Date.parse(remote.updatedAt) &&
      (local.deletedAt?.getTime() ?? null) ===
        (remote.deletedAt ? Date.parse(remote.deletedAt) : null)
    )
  }

  // Whether a pulled version should replace the local one. A local change
  // not yet pushed wins unless the pulled version is newer.
  export function shouldTakeRemote(
    local: Pick<Row, "updatedAt" | "syncedAt"> | undefined,
    remote: WireFlow,
  ) {
    if (!local || local.syncedAt) {
      return true
    }

    return new Date(remote.updatedAt).getTime() > local.updatedAt.getTime()
  }
}
