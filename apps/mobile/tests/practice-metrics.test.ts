import { describe, expect, it } from "vitest"

import { PracticeMetrics } from "@/core/flows/practiceMetrics"
import { PracticeRating } from "@/core/flows/practiceRating"

let nextId = 0

function rating(
  overrides: Partial<PracticeRating.Shape> = {},
): PracticeRating.Shape {
  return {
    id: `rating_${nextId++}`,
    key: "C",
    mode: "major",
    startOctave: 4,
    octaves: 1,
    bpm: 80,
    flowId: "flow_1",
    rating: "pass",
    ratedAt: new Date(2026, 11, 21, 10),
    userId: null,
    ...overrides,
  }
}

function on(month: number, day: number, overrides = {}) {
  return rating({ ratedAt: new Date(2026, month, day, 10), ...overrides })
}

const today = new Date(2026, 11, 21, 18) // a Monday

describe("countsByDay", () => {
  it("counts ratings per local day, leaving out legacy ratings", () => {
    const counts = PracticeMetrics.countsByDay([
      on(11, 20),
      on(11, 20),
      on(11, 21),
      on(11, 19, { id: "legacy_exercise_1_0" }),
    ])

    expect(Object.fromEntries(counts)).toEqual({
      "2026-12-20": 2,
      "2026-12-21": 1,
    })
  })
})

describe("streaks", () => {
  const streaksFor = (days: number[][]) =>
    PracticeMetrics.streaks(
      PracticeMetrics.countsByDay(days.map(([month, day]) => on(month!, day!))),
      today,
    )

  it("counts back from today", () => {
    expect(
      streaksFor([
        [11, 19],
        [11, 20],
        [11, 21],
      ]).current,
    ).toBe(3)
  })

  it("keeps the streak alive when the last practice was yesterday", () => {
    expect(
      streaksFor([
        [11, 19],
        [11, 20],
      ]).current,
    ).toBe(2)
  })

  it("is broken by a missed day", () => {
    expect(streaksFor([[11, 18]]).current).toBe(0)
  })

  it("finds the longest run, across month ends", () => {
    expect(
      streaksFor([
        [10, 29],
        [10, 30],
        [11, 1],
        [11, 2],
        [11, 10],
        [11, 21],
      ]).longest,
    ).toBe(4)
  })
})

describe("calendar", () => {
  it("ends with the week containing today, with later days empty", () => {
    const weeks = PracticeMetrics.calendar(
      PracticeMetrics.countsByDay([on(11, 21), on(11, 21), on(11, 14)]),
      today,
      2,
    )

    expect(weeks).toHaveLength(2)
    expect(weeks[0]![0]!.date).toEqual(new Date(2026, 11, 13))
    expect(weeks[0]![1]!.count).toBe(1)
    expect(weeks[1]![1]).toEqual({ date: new Date(2026, 11, 21), count: 2 })
    expect(weeks[1]!.slice(2)).toEqual([null, null, null, null, null])
  })
})

describe("keyModeGrid", () => {
  it("orders keys chromatically and modes by the catalog", () => {
    const grid = PracticeMetrics.keyModeGrid([
      rating({ key: "C#", mode: "minor" }),
      rating({ key: "Gb" }),
      rating({ key: "F#" }),
      rating({ key: "C", mode: "harmonic minor" }),
      rating({ key: "C" }),
      rating({ key: "C" }),
    ])

    // Every major tonic, plus the minor-only C#
    expect(grid.keys).toEqual([
      "C",
      "C#",
      "Db",
      "D",
      "Eb",
      "E",
      "F",
      "F#",
      "Gb",
      "G",
      "Ab",
      "A",
      "Bb",
      "B",
    ])
    expect(grid.modes).toEqual(["major", "minor", "harmonic minor"])
    expect(grid.counts.get(PracticeMetrics.gridCellKey("C", "major"))).toBe(2)
    expect(grid.max).toBe(2)
  })
})

describe("exercisesToWorkOn", () => {
  it("ranks the hardest exercises tried enough times", () => {
    const missed = { key: "Eb" }
    const mixed = { key: "D" }
    const triedOnce = { key: "A" }

    const result = PracticeMetrics.exercisesToWorkOn(
      [
        ...[1, 2, 3].map(() => rating({ ...missed, rating: "miss" })),
        rating({ ...mixed, rating: "miss" }),
        rating({ ...mixed }),
        rating({ ...mixed }),
        rating({ ...triedOnce, rating: "miss" }),
        ...[1, 2, 3].map(() => rating({ key: "C", rating: "easy" })),
      ],
      5,
    )

    expect(result.map((item) => item.exercise.key)).toEqual(["Eb", "D"])
  })
})

describe("summary", () => {
  it("totals the week and the tempo", () => {
    expect(
      PracticeMetrics.summary(
        [
          on(11, 21),
          on(11, 15),
          on(11, 14),
          rating({ id: "legacy_x_0", bpm: 160, key: "G" }),
        ],
        today,
      ),
    ).toEqual({
      currentStreak: 1,
      longestStreak: 2,
      ratedThisWeek: 2,
      exercisesTried: 2,
      fastestBpm: 160,
    })
  })
})
