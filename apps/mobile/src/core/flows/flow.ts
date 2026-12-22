import { and, asc, eq, inArray, isNull } from "drizzle-orm"
import * as Crypto from "expo-crypto"

import { LocalAccount } from "@/api/localAccount"
import { db } from "@/db/client"
import { flows } from "@/db/schema"

import {
  expandFlowDraftToExerciseSpecs,
  getFlowCreationErrorMessage,
} from "./service"
import { FlowDraft } from "./flow-draft"
import { FlowOrder } from "./flowOrder"

export namespace Flow2 {
  export type Shape = {
    id: string
    name: string
    config: FlowDraft.Shape
    createdAt: string
    updatedAt: string
  }

  function toFlowErrorResult(
    errors: FlowDraft.ValidationError[],
    name: string,
  ) {
    return {
      ok: false,
      errors,
      message: getFlowCreationErrorMessage(errors, name),
    } as const
  }

  export async function createFromDraft({
    name,
    draft,
  }: {
    name: string
    draft: FlowDraft.Shape
  }) {
    const errors = FlowDraft.validate(draft)

    if (name.trim().length === 0 || errors.length > 0) {
      return toFlowErrorResult(errors, name)
    }

    const generated = expandFlowDraftToExerciseSpecs(draft)

    const now = new Date()
    // Older flows have "flow_<ms>_<random>" IDs; they stay as they are.
    const flowId = Crypto.randomUUID()
    const userId = await LocalAccount.userId()

    await db.transaction(async (tx) => {
      // New flows go first
      const existing = await tx
        .select({ position: flows.position })
        .from(flows)
        .where(isNull(flows.deletedAt))

      await tx.insert(flows).values({
        id: flowId,
        name: name.trim(),
        configJson: JSON.stringify(draft),
        position: FlowOrder.first(existing.map((row) => row.position)),
        createdAt: now,
        updatedAt: now,
        userId,
      })
    })

    return {
      ok: true,
      flowId,
      exerciseCount: generated.length,
    } as const
  }

  export async function updateFromDraft({
    flowId,
    name,
    draft,
    now = new Date(),
  }: {
    flowId: string
    name: string
    draft: FlowDraft.Shape
    now?: Date
  }) {
    const errors = FlowDraft.validate(draft)

    if (name.trim().length === 0 || errors.length > 0) {
      return toFlowErrorResult(errors, name)
    }

    const existingFlow = await fromID(flowId)

    if (!existingFlow) {
      return {
        ok: false,
        errors: [],
        message: "Unable to find this flow.",
      } as const
    }

    const nextConfigJson = JSON.stringify(draft)

    await db
      .update(flows)
      .set({
        name: name.trim(),
        configJson: nextConfigJson,
        updatedAt: now,
        syncedAt: null,
      })
      .where(eq(flows.id, flowId))

    return {
      ok: true,
      flowId,
      exerciseCount: expandFlowDraftToExerciseSpecs(draft).length,
    } as const
  }

  export async function deleteByID(id: string) {
    await deleteByIDs([id])
  }

  // Soft deletes, leaving tombstones for sync to carry to other devices
  export async function deleteByIDs(ids: string[], now = new Date()) {
    if (ids.length === 0) {
      return
    }

    await db
      .update(flows)
      .set({ deletedAt: now, updatedAt: now, syncedAt: null })
      .where(inArray(flows.id, ids))
  }

  // Saves a new display order. Normally only the moved flow changes, so it's
  // the only one that syncs.
  export async function reorder(orderedIds: string[], now = new Date()) {
    const rows = await db
      .select({ id: flows.id, position: flows.position })
      .from(flows)
      .where(isNull(flows.deletedAt))
    const current = rows
      .map((row) => ({ id: row.id, position: row.position ?? "" }))
      .sort(FlowOrder.compare)
    // A flow pulled after the screen loaded isn't in orderedIds; keep it
    // first, where it's shown once the screen reloads.
    const ordered = new Set(orderedIds)
    const fullOrder = [
      ...current.filter((flow) => !ordered.has(flow.id)).map((flow) => flow.id),
      ...orderedIds.filter((id) => rows.some((row) => row.id === id)),
    ]

    await db.transaction(async (tx) => {
      for (const { id, position } of FlowOrder.planReorder(
        current,
        fullOrder,
      )) {
        await tx
          .update(flows)
          .set({ position, updatedAt: now, syncedAt: null })
          .where(eq(flows.id, id))
      }
    })
  }

  export async function list() {
    const rows = await db
      .select()
      .from(flows)
      .where(isNull(flows.deletedAt))
      .orderBy(asc(flows.position), asc(flows.id))
    return rows.map(serialize)
  }

  export async function fromID(id: string) {
    const rows = await db
      .select()
      .from(flows)
      .where(and(eq(flows.id, id), isNull(flows.deletedAt)))
      .limit(1)
    return rows.map(serialize).at(0)
  }

  function serialize(row: typeof flows.$inferSelect): Shape {
    function parseFlowDraft(configJson: string): FlowDraft.Shape {
      try {
        return JSON.parse(configJson) as FlowDraft.Shape
      } catch {
        return FlowDraft.createEmpty()
      }
    }

    function toIsoString(value: Date | number | string) {
      if (value instanceof Date) {
        return value.toISOString()
      }

      if (typeof value === "number") {
        return new Date(value).toISOString()
      }

      return new Date(value).toISOString()
    }

    return {
      id: row.id,
      name: row.name,
      config: parseFlowDraft(row.configJson),
      createdAt: toIsoString(row.createdAt),
      updatedAt: toIsoString(row.updatedAt),
    }
  }
}
