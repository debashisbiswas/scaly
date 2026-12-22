import { and, asc, eq, gt, sql } from "drizzle-orm"
import { Hono } from "hono"
import { validator } from "hono/validator"
import { requireSession } from "./auth"
import { db } from "./db"
import { practiceRating } from "./db/schema"

// The most ratings accepted per push, and returned per pull
export const RATINGS_PAGE_SIZE = 500

export type WireRating = {
  id: string
  key: string
  mode: string
  startOctave: number
  octaves: number
  bpm: number
  flowId: string | null
  rating: string
  // ISO 8601
  ratedAt: string
}

function isShortString(value: unknown, maxLength = 200): value is string {
  return (
    typeof value === "string" && value.length > 0 && value.length <= maxLength
  )
}

function isWireRating(value: unknown): value is WireRating {
  if (typeof value !== "object" || value === null) {
    return false
  }

  const rating = value as Record<string, unknown>

  return (
    isShortString(rating.id) &&
    isShortString(rating.key, 10) &&
    isShortString(rating.mode, 50) &&
    Number.isInteger(rating.startOctave) &&
    Number.isInteger(rating.octaves) &&
    Number.isInteger(rating.bpm) &&
    (rating.flowId === null || isShortString(rating.flowId)) &&
    isShortString(rating.rating, 50) &&
    typeof rating.ratedAt === "string" &&
    !Number.isNaN(Date.parse(rating.ratedAt))
  )
}

// The ratings in a push body, or null if the body is malformed. The server
// doesn't check rating values against the app's current set, so older and
// newer app versions can sync with each other.
export function parsePush(body: unknown): WireRating[] | null {
  if (typeof body !== "object" || body === null) {
    return null
  }

  const ratings = (body as { ratings?: unknown }).ratings

  if (
    !Array.isArray(ratings) ||
    ratings.length > RATINGS_PAGE_SIZE ||
    !ratings.every(isWireRating)
  ) {
    return null
  }

  return ratings
}

// Ratings already stored are ignored, so retrying a push is harmless.
export async function pushRatings(userId: string, ratings: WireRating[]) {
  if (ratings.length === 0) {
    return
  }

  await db.transaction(async (tx) => {
    // Serializes pushes per user, so seq values commit in order and a pull
    // can't skip past a row that commits later.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`)
    await tx
      .insert(practiceRating)
      .values(
        ratings.map((rating) => ({
          userId,
          id: rating.id,
          key: rating.key,
          mode: rating.mode,
          startOctave: rating.startOctave,
          octaves: rating.octaves,
          bpm: rating.bpm,
          flowId: rating.flowId,
          rating: rating.rating,
          ratedAt: new Date(rating.ratedAt),
        })),
      )
      .onConflictDoNothing({
        target: [practiceRating.userId, practiceRating.id],
      })
  })
}

// The user's ratings received after `after`, oldest first. `cursor` is what
// to pass as `after` next time.
export async function pullRatings(userId: string, after: number) {
  const rows = await db
    .select()
    .from(practiceRating)
    .where(
      and(eq(practiceRating.userId, userId), gt(practiceRating.seq, after)),
    )
    .orderBy(asc(practiceRating.seq))
    .limit(RATINGS_PAGE_SIZE + 1)

  const page = rows.slice(0, RATINGS_PAGE_SIZE)

  return {
    ratings: page.map(
      (row): WireRating => ({
        id: row.id,
        key: row.key,
        mode: row.mode,
        startOctave: row.startOctave,
        octaves: row.octaves,
        bpm: row.bpm,
        flowId: row.flowId,
        rating: row.rating,
        ratedAt: row.ratedAt.toISOString(),
      }),
    ),
    cursor: page.at(-1)?.seq ?? after,
    hasMore: rows.length > RATINGS_PAGE_SIZE,
  }
}

export const sync = new Hono()
  .use(requireSession)
  .post(
    "/ratings",
    validator("json", (value, c) => {
      const ratings = parsePush(value)

      if (!ratings) {
        return c.json({ error: "invalid ratings" }, 400)
      }

      return { ratings }
    }),
    async (c) => {
      await pushRatings(c.get("user").id, c.req.valid("json").ratings)

      return c.json({ ok: true })
    },
  )
  .get(
    "/ratings",
    validator("query", (value, c) => {
      const after = Number(value.after ?? 0)

      if (!Number.isSafeInteger(after) || after < 0) {
        return c.json({ error: "invalid cursor" }, 400)
      }

      return { after: String(after) }
    }),
    async (c) => {
      const after = Number(c.req.valid("query").after)

      return c.json(await pullRatings(c.get("user").id, after))
    },
  )
