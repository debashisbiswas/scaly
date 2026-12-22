import { desc, eq, inArray } from "drizzle-orm"
import * as Crypto from "expo-crypto"

import { LocalAccount } from "@/api/localAccount"
import { db } from "@/db/client"
import { flows } from "@/db/schema"

import {
  expandFlowDraftToExerciseSpecs,
  getFlowCreationErrorMessage,
} from "./service"
import { FlowDraft } from "./flow-draft"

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
      await tx.insert(flows).values({
        id: flowId,
        name: name.trim(),
        configJson: JSON.stringify(draft),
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
      })
      .where(eq(flows.id, flowId))

    return {
      ok: true,
      flowId,
      exerciseCount: expandFlowDraftToExerciseSpecs(draft).length,
    } as const
  }

  export async function deleteByID(id: string) {
    await db.delete(flows).where(eq(flows.id, id))
  }

  export async function deleteByIDs(ids: string[]) {
    if (ids.length === 0) {
      return
    }

    await db.delete(flows).where(inArray(flows.id, ids))
  }

  export async function list() {
    const rows = await db.select().from(flows).orderBy(desc(flows.updatedAt))
    return rows.map(serialize)
  }

  export async function fromID(id: string) {
    const rows = await db.select().from(flows).where(eq(flows.id, id)).limit(1)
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
