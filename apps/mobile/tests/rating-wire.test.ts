import { describe, expect, it } from "vitest"

import { RatingWire } from "@/sync/ratingWire"

describe("RatingWire", () => {
  const row = {
    id: "rating_1",
    key: "Gb",
    mode: "major",
    startOctave: 4,
    octaves: 2,
    bpm: 108,
    flowId: null,
    rating: "pass",
    ratedAt: new Date("2026-12-21T10:00:00.000Z"),
    userId: "user_1",
    syncedAt: null,
  }

  it("leaves local bookkeeping off the wire", () => {
    expect(RatingWire.fromRow(row)).toEqual({
      id: "rating_1",
      key: "Gb",
      mode: "major",
      startOctave: 4,
      octaves: 2,
      bpm: 108,
      flowId: null,
      rating: "pass",
      ratedAt: "2026-12-21T10:00:00.000Z",
    })
  })

  it("round-trips, stamping the pulling user and sync time", () => {
    const syncedAt = new Date("2026-12-22T00:00:00.000Z")

    expect(
      RatingWire.toRow(RatingWire.fromRow(row), "user_2", syncedAt),
    ).toEqual({ ...row, userId: "user_2", syncedAt })
  })
})
