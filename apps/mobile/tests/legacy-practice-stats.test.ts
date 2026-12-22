import { describe, expect, it } from "vitest"

import { ExercisePracticeStats } from "@/core/flows/exercisePracticeStats"
import { LegacyPracticeStats } from "@/core/flows/legacyPracticeStats"

function row(
  overrides: Partial<LegacyPracticeStats.Row> = {},
): LegacyPracticeStats.Row {
  return {
    exerciseId: "ex_flow_1_123_abc",
    flowId: "flow_1",
    key: "C",
    mode: "major",
    startOctave: 4,
    octaves: 1,
    tempoKind: "single",
    tempoBpm: 96,
    tempoMinBpm: null,
    againCount: 0,
    hardCount: 0,
    goodCount: 0,
    easyCount: 0,
    lastRating: null,
    lastRatedAt: null,
    createdAt: new Date(1_000),
    updatedAt: new Date(1_000),
    ...overrides,
  }
}

describe("LegacyPracticeStats", () => {
  describe("toRatings", () => {
    it("produces nothing for an exercise with no ratings", () => {
      expect(LegacyPracticeStats.toRatings(row())).toEqual([])
    })

    it("produces stats identical to the legacy totals", () => {
      const ratings = LegacyPracticeStats.toRatings(
        row({
          againCount: 2,
          hardCount: 3,
          goodCount: 1,
          easyCount: 4,
          lastRating: "hard",
          lastRatedAt: new Date(10_000),
          updatedAt: new Date(10_000),
        }),
      )

      expect(ExercisePracticeStats.fromRatings(ratings)).toEqual({
        totalAttempts: 10,
        againCount: 2,
        hardCount: 3,
        goodCount: 1,
        easyCount: 4,
        lastRating: "hard",
        lastRatedAt: new Date(10_000),
      })
    })

    it("copies the exercise and flow", () => {
      const [rating] = LegacyPracticeStats.toRatings(
        row({
          key: "F#",
          mode: "minor",
          startOctave: 3,
          octaves: 2,
          easyCount: 1,
        }),
      )

      expect(rating).toMatchObject({
        key: "F#",
        mode: "minor",
        startOctave: 3,
        octaves: 2,
        flowId: "flow_1",
      })
    })

    it("records the tempo that was played", () => {
      const single = LegacyPracticeStats.toRatings(
        row({ tempoKind: "single", tempoBpm: 96, goodCount: 1 }),
      )
      const range = LegacyPracticeStats.toRatings(
        row({
          tempoKind: "range",
          tempoBpm: null,
          tempoMinBpm: 108,
          goodCount: 1,
        }),
      )

      expect(single[0]?.bpm).toBe(96)
      expect(range[0]?.bpm).toBe(108)
    })

    it("skips rows without a usable tempo", () => {
      expect(
        LegacyPracticeStats.toRatings(
          row({ tempoKind: "range", tempoMinBpm: null, goodCount: 1 }),
        ),
      ).toEqual([])
    })

    it("spreads ratings from createdAt to lastRatedAt with the last rating last", () => {
      const ratings = LegacyPracticeStats.toRatings(
        row({
          againCount: 1,
          easyCount: 2,
          lastRating: "again",
          createdAt: new Date(1_000),
          lastRatedAt: new Date(3_000),
        }),
      )

      expect(
        ratings.map((rating) => [rating.rating, rating.ratedAt.getTime()]),
      ).toEqual([
        ["easy", 1_000],
        ["easy", 2_000],
        ["again", 3_000],
      ])
    })

    it("gives every rating a deterministic, unique legacy ID", () => {
      const legacy = row({ goodCount: 3, lastRating: "good" })
      const ids = () =>
        LegacyPracticeStats.toRatings(legacy).map((rating) => rating.id)

      expect(ids()).toEqual([
        "legacy_ex_flow_1_123_abc_0",
        "legacy_ex_flow_1_123_abc_1",
        "legacy_ex_flow_1_123_abc_2",
      ])
      expect(ids()).toEqual(ids())
    })

    it("falls back to updatedAt when lastRatedAt is missing", () => {
      const [rating] = LegacyPracticeStats.toRatings(
        row({ goodCount: 1, updatedAt: new Date(5_000) }),
      )

      expect(rating?.ratedAt).toEqual(new Date(5_000))
    })

    it("ignores a lastRating that has no count or isn't a rating", () => {
      for (const lastRating of ["easy", "unknown"]) {
        const ratings = LegacyPracticeStats.toRatings(
          row({ againCount: 1, hardCount: 1, lastRating }),
        )

        expect(ratings.map((rating) => rating.rating)).toEqual([
          "again",
          "hard",
        ])
      }
    })

    it("clamps createdAt after lastRatedAt to a single point in time", () => {
      const ratings = LegacyPracticeStats.toRatings(
        row({
          goodCount: 2,
          lastRating: "good",
          createdAt: new Date(9_000),
          lastRatedAt: new Date(4_000),
        }),
      )

      expect(ratings.map((rating) => rating.ratedAt.getTime())).toEqual([
        4_000, 4_000,
      ])
    })
  })
})
