import { and, asc, eq, gt, sql } from "drizzle-orm"
import { db } from "../db"
import { flow } from "../db/schema"
import { isShortString, isTimestamp, lockUserForSync } from "./shared"

// The most flows accepted per push, and returned per pull
export const FLOWS_PAGE_SIZE = 200

const MAX_CONFIG_LENGTH = 64 * 1024

export type WireFlow = {
  id: string
  name: string
  configJson: string
  position: string
  // ISO 8601
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}

function isWireFlow(value: unknown): value is WireFlow {
  if (typeof value !== "object" || value === null) {
    return false
  }

  const candidate = value as Record<string, unknown>

  return (
    isShortString(candidate.id) &&
    isShortString(candidate.name) &&
    isShortString(candidate.configJson, MAX_CONFIG_LENGTH) &&
    isShortString(candidate.position) &&
    isTimestamp(candidate.createdAt) &&
    isTimestamp(candidate.updatedAt) &&
    (candidate.deletedAt === null || isTimestamp(candidate.deletedAt))
  )
}

// The flows in a push body, or null if the body is malformed. Each flow may
// appear only once, since one upsert can't change the same row twice.
export function parseFlowsPush(body: unknown): WireFlow[] | null {
  if (typeof body !== "object" || body === null) {
    return null
  }

  const flows = (body as { flows?: unknown }).flows

  if (
    !Array.isArray(flows) ||
    flows.length > FLOWS_PAGE_SIZE ||
    !flows.every(isWireFlow) ||
    new Set(flows.map((f) => f.id)).size !== flows.length
  ) {
    return null
  }

  return flows
}

// Keeps whichever version of each flow was updated last; pushing an older or
// identical version changes nothing.
export async function pushFlows(userId: string, flows: WireFlow[]) {
  if (flows.length === 0) {
    return
  }

  await db.transaction(async (tx) => {
    await lockUserForSync(tx, userId)
    await tx
      .insert(flow)
      .values(
        flows.map((pushed) => ({
          userId,
          id: pushed.id,
          name: pushed.name,
          configJson: pushed.configJson,
          position: pushed.position,
          createdAt: new Date(pushed.createdAt),
          updatedAt: new Date(pushed.updatedAt),
          deletedAt: pushed.deletedAt ? new Date(pushed.deletedAt) : null,
        })),
      )
      .onConflictDoUpdate({
        target: [flow.userId, flow.id],
        set: {
          name: sql`excluded.name`,
          configJson: sql`excluded.config_json`,
          position: sql`excluded.position`,
          createdAt: sql`excluded.created_at`,
          updatedAt: sql`excluded.updated_at`,
          deletedAt: sql`excluded.deleted_at`,
          seq: sql`nextval(pg_get_serial_sequence('flow', 'seq'))`,
        },
        setWhere: sql`excluded.updated_at > ${flow.updatedAt}`,
      })
  })
}

// The user's flows changed after `after`, in the order they changed. `cursor`
// is what to pass as `after` next time.
export async function pullFlows(userId: string, after: number) {
  const rows = await db
    .select()
    .from(flow)
    .where(and(eq(flow.userId, userId), gt(flow.seq, after)))
    .orderBy(asc(flow.seq))
    .limit(FLOWS_PAGE_SIZE + 1)

  const page = rows.slice(0, FLOWS_PAGE_SIZE)

  return {
    flows: page.map(
      (row): WireFlow => ({
        id: row.id,
        name: row.name,
        configJson: row.configJson,
        position: row.position,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
        deletedAt: row.deletedAt?.toISOString() ?? null,
      }),
    ),
    cursor: page.at(-1)?.seq ?? after,
    hasMore: rows.length > FLOWS_PAGE_SIZE,
  }
}
