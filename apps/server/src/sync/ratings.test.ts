import { randomUUID } from "node:crypto"
import { inArray } from "drizzle-orm"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { app } from "../app"
import { db } from "../db"
import { user } from "../db/schema"
import {
  parseRatingsPush,
  pullRatings,
  pushRatings,
  RATINGS_PAGE_SIZE,
  type WireRating,
} from "./ratings"

function rating(overrides: Partial<WireRating> = {}): WireRating {
  return {
    id: randomUUID(),
    key: "C",
    mode: "major",
    startOctave: 4,
    octaves: 1,
    bpm: 80,
    flowId: "flow_1",
    rating: "pass",
    ratedAt: "2026-12-21T10:00:00.000Z",
    ...overrides,
  }
}

describe("parseRatingsPush", () => {
  it("accepts well-formed ratings, including unknown rating values", () => {
    const ratings = [rating(), rating({ rating: "from-a-newer-app" })]

    expect(parseRatingsPush({ ratings })).toEqual(ratings)
  })

  it("rejects malformed bodies", () => {
    expect(parseRatingsPush(null)).toBeNull()
    expect(parseRatingsPush({})).toBeNull()
    expect(parseRatingsPush({ ratings: [rating({ bpm: 80.5 })] })).toBeNull()
    expect(
      parseRatingsPush({ ratings: [rating({ ratedAt: "yesterday" })] }),
    ).toBeNull()
    expect(
      parseRatingsPush({ ratings: [{ ...rating(), id: undefined }] }),
    ).toBeNull()
  })

  it("rejects pushes over the page size", () => {
    expect(
      parseRatingsPush({
        ratings: Array.from({ length: RATINGS_PAGE_SIZE + 1 }, () => rating()),
      }),
    ).toBeNull()
  })
})

describe("/sync/ratings", () => {
  it("requires a session", async () => {
    expect((await app.request("/sync/ratings")).status).toBe(401)
    expect(
      (await app.request("/sync/ratings", { method: "POST" })).status,
    ).toBe(401)
  })
})

// Needs a database; run with DATABASE_URL set (e.g. the local compose one).
describe.skipIf(!process.env.DATABASE_URL)("push and pull", () => {
  const alice = `test_${randomUUID()}`
  const bob = `test_${randomUUID()}`

  beforeAll(async () => {
    await db.insert(user).values(
      [alice, bob].map((id) => ({
        id,
        name: id,
        email: `${id}@example.com`,
      })),
    )
  })

  afterAll(async () => {
    // Cascades to their ratings
    await db.delete(user).where(inArray(user.id, [alice, bob]))
  })

  it("returns pushed ratings once, in order, ignoring duplicates", async () => {
    const first = rating({ ratedAt: "2026-12-20T10:00:00.000Z" })
    const second = rating({ rating: "miss", flowId: null })

    await pushRatings(alice, [first])
    await pushRatings(alice, [first, second])

    const pulled = await pullRatings(alice, 0)
    expect(pulled.ratings).toEqual([first, second])
    expect(pulled.hasMore).toBe(false)

    const again = await pullRatings(alice, pulled.cursor)
    expect(again.ratings).toEqual([])
    expect(again.cursor).toBe(pulled.cursor)
  })

  it("keeps each user's ratings separate, even with the same id", async () => {
    const shared = rating({ id: "legacy_exercise_1_0" })

    await pushRatings(bob, [shared])
    await pushRatings(alice, [{ ...shared, bpm: 120 }])

    const bobs = await pullRatings(bob, 0)
    expect(bobs.ratings).toEqual([shared])
  })

  it("pages through ratings", async () => {
    const carol = `test_${randomUUID()}`
    await db
      .insert(user)
      .values({ id: carol, name: carol, email: `${carol}@example.com` })

    try {
      const ratings = Array.from({ length: RATINGS_PAGE_SIZE + 2 }, () =>
        rating(),
      )
      await pushRatings(carol, ratings.slice(0, RATINGS_PAGE_SIZE))
      await pushRatings(carol, ratings.slice(RATINGS_PAGE_SIZE))

      const page1 = await pullRatings(carol, 0)
      expect(page1.ratings).toHaveLength(RATINGS_PAGE_SIZE)
      expect(page1.hasMore).toBe(true)

      const page2 = await pullRatings(carol, page1.cursor)
      expect(page2.ratings.map((r) => r.id)).toEqual(
        ratings.slice(RATINGS_PAGE_SIZE).map((r) => r.id),
      )
      expect(page2.hasMore).toBe(false)
    } finally {
      await db.delete(user).where(inArray(user.id, [carol]))
    }
  })
})
