import { sql } from "drizzle-orm"
import type { db } from "../db"

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

export function isShortString(
  value: unknown,
  maxLength = 200,
): value is string {
  return (
    typeof value === "string" && value.length > 0 && value.length <= maxLength
  )
}

export function isTimestamp(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value))
}

// Serializes a user's pushes, so seq values commit in order and a pull can't
// skip past a row that commits later. Held until the transaction ends.
export async function lockUserForSync(tx: Transaction, userId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`)
}
