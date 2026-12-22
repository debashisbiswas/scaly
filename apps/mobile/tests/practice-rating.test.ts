import { describe, expect, it } from "vitest"

import { ExercisePracticeStats } from "@/core/flows/exercisePracticeStats"
import { PracticeRating } from "@/core/flows/practiceRating"
import type { GeneratedExerciseSpec } from "@/core/flows/service"

const spec: GeneratedExerciseSpec = {
  key: "Gb",
  mode: "major",
  startOctave: 4,
  octaves: 2,
  clef: "bass",
  tempo: { kind: "range", minBpm: 108, maxBpm: 111 },
}

describe("PracticeRating", () => {
  describe("create", () => {
    it("records the exercise and the tempo that was played", () => {
      const rating = PracticeRating.create(
        spec,
        { flowId: "flow_1", rating: "hard" },
        new Date(1_000),
        "rating_1",
      )

      expect(rating).toEqual({
        id: "rating_1",
        key: "Gb",
        mode: "major",
        startOctave: 4,
        octaves: 2,
        bpm: 108,
        flowId: "flow_1",
        rating: "hard",
        ratedAt: new Date(1_000),
      })
    })
  })

  describe("SELECTABLE_RATINGS", () => {
    it("offers miss and pass", () => {
      expect(PracticeRating.SELECTABLE_RATINGS).toEqual(["miss", "pass"])
    })
  })

  describe("isRating", () => {
    it("accepts only known ratings", () => {
      expect(PracticeRating.RATINGS.every(PracticeRating.isRating)).toBe(true)
      expect(PracticeRating.isRating("medium")).toBe(false)
      expect(PracticeRating.isRating(null)).toBe(false)
    })
  })
})

describe("ExercisePracticeStats", () => {
  describe("fromRatings", () => {
    it("totals the ratings", () => {
      expect(
        ExercisePracticeStats.fromRatings([
          { rating: "again", ratedAt: new Date(1) },
          { rating: "hard", ratedAt: new Date(2) },
          { rating: "good", ratedAt: new Date(4) },
        ]),
      ).toEqual({
        totalAttempts: 3,
        counts: { miss: 0, pass: 0, again: 1, hard: 1, good: 1, easy: 0 },
        lastRating: "good",
        lastRatedAt: new Date(4),
      })
    })

    it("uses the latest rating as lastRating regardless of order", () => {
      expect(
        ExercisePracticeStats.fromRatings([
          { rating: "easy", ratedAt: new Date(5) },
          { rating: "again", ratedAt: new Date(1) },
        ]),
      ).toMatchObject({ lastRating: "easy", lastRatedAt: new Date(5) })
    })

    it("is null without ratings", () => {
      expect(ExercisePracticeStats.fromRatings([])).toBeNull()
    })
  })
})
