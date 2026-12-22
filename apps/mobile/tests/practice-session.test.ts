import { describe, expect, test } from "vitest"

import { ExercisePracticeStats } from "@/core/flows/exercisePracticeStats"
import { toExerciseKey } from "@/core/flows/exerciseKey"
import { PracticeRating } from "@/core/flows/practiceRating"
import { PracticeSession } from "@/core/flows/practiceSession"
import type { GeneratedExerciseSpec } from "@/core/flows/service"

function spec(overrides: Partial<GeneratedExerciseSpec> = {}) {
  return {
    key: "C",
    mode: "major",
    startOctave: 4,
    octaves: 1,
    clef: "treble",
    tempo: { kind: "single", bpm: 80 },
    ...overrides,
  } as GeneratedExerciseSpec
}

let nextRatingId = 0

function rating(
  ratedSpec: GeneratedExerciseSpec,
  overrides: Partial<PracticeRating.Shape> = {},
): PracticeRating.Shape {
  return {
    ...PracticeRating.create(
      ratedSpec,
      { flowId: "flow_1", rating: "good", userId: null },
      new Date(1_000),
      `rating_${nextRatingId++}`,
    ),
    ...overrides,
  }
}

function stats(value: PracticeRating.Rating = "good") {
  return ExercisePracticeStats.add(null, {
    rating: value,
    ratedAt: new Date(1_000),
  })
}

function item(
  overrides: Partial<PracticeSession.PracticeExercise> & { key: string },
): PracticeSession.PracticeExercise {
  const { key, ...rest } = overrides
  const itemSpec = spec({ key })

  return {
    exerciseKey: toExerciseKey(itemSpec),
    spec: itemSpec,
    stats: null,
    ...rest,
  }
}

describe("buildQueue", () => {
  test("attaches stats from each exercise's ratings", () => {
    const c = spec({ key: "C" })
    const g = spec({ key: "G" })

    const queue = PracticeSession.buildQueue(
      [c, g],
      [
        rating(c, { rating: "hard", ratedAt: new Date(1_000) }),
        rating(c, { rating: "easy", ratedAt: new Date(2_000) }),
      ],
    )

    expect(queue[0]).toMatchObject({
      exerciseKey: toExerciseKey(c),
      spec: c,
      stats: {
        totalAttempts: 2,
        counts: { hard: 1, easy: 1 },
        lastRating: "easy",
      },
    })
    expect(queue[1]).toEqual({
      exerciseKey: toExerciseKey(g),
      spec: g,
      stats: null,
    })
  })

  test("splits ratings between tempo buckets by bpm", () => {
    const slow = spec({ tempo: { kind: "range", minBpm: 80, maxBpm: 83 } })
    const fast = spec({ tempo: { kind: "range", minBpm: 84, maxBpm: 87 } })

    const queue = PracticeSession.buildQueue(
      [slow, fast],
      [rating(slow), rating(slow), rating(fast)],
    )

    expect(queue.map((exercise) => exercise.stats?.totalAttempts)).toEqual([
      2, 1,
    ])
  })

  test("shares ratings across clefs and flows", () => {
    const bass = spec({ clef: "bass" })

    const [exercise] = PracticeSession.buildQueue(
      [bass],
      [rating(spec({ clef: "treble" }), { flowId: "other_flow" })],
    )

    expect(exercise?.stats?.totalAttempts).toBe(1)
  })

  test("ignores ratings for other exercises", () => {
    const queue = PracticeSession.buildQueue(
      [spec({ key: "C" })],
      [
        rating(spec({ key: "F#" })),
        rating(spec({ mode: "minor" })),
        rating(spec({ startOctave: 5 })),
        rating(spec({ octaves: 2 })),
        rating(spec({ tempo: { kind: "single", bpm: 96 } })),
      ],
    )

    expect(queue[0]?.stats).toBeNull()
  })
})

describe("start", () => {
  test("has no current exercise for an empty queue", () => {
    const session = PracticeSession.start([])

    expect(session.currentIndex).toBe(-1)
    expect(PracticeSession.current(session)).toBeNull()
  })

  test("picks an exercise from the queue", () => {
    const queue = [item({ key: "C" }), item({ key: "G" })]

    const session = PracticeSession.start(queue, () => 0)

    expect(PracticeSession.current(session)).toBe(queue[0])
  })
})

describe("applyRating", () => {
  test("adds the rating to the matching exercise and leaves the rest alone", () => {
    const c = item({ key: "C", stats: stats("hard") })
    const g = item({ key: "G" })
    const session = { queue: [c, g], currentIndex: 0 }

    const next = PracticeSession.applyRating(
      session,
      rating(c.spec, { rating: "good", ratedAt: new Date(2_000) }),
    )

    expect(next.queue[0]?.stats).toMatchObject({
      totalAttempts: 2,
      counts: { hard: 1, good: 1 },
      lastRating: "good",
    })
    expect(next.queue[1]).toBe(g)
    expect(next.currentIndex).toBe(0)
    expect(session.queue[0]).toBe(c)
  })
})

describe("advance", () => {
  test("never repeats the current exercise", () => {
    const session = {
      queue: [
        item({ key: "C", stats: stats() }),
        item({ key: "G", stats: stats() }),
        item({ key: "D", stats: stats() }),
      ],
      currentIndex: 1,
    }

    for (const r of [0, 0.25, 0.5, 0.75, 0.999]) {
      expect(PracticeSession.advance(session, () => r).currentIndex).not.toBe(1)
    }
  })

  test("prefers exercises that have never been rated", () => {
    const session = {
      queue: [
        item({ key: "C", stats: stats() }),
        item({ key: "G", stats: stats() }),
        item({ key: "D" }),
      ],
      currentIndex: 0,
    }

    for (const r of [0, 0.5, 0.999]) {
      expect(PracticeSession.advance(session, () => r).currentIndex).toBe(2)
    }
  })

  test("stays on the only exercise", () => {
    const session = { queue: [item({ key: "C" })], currentIndex: 0 }

    expect(PracticeSession.advance(session).currentIndex).toBe(0)
  })
})

describe("getExercisePracticeWeight", () => {
  test("weights harder exercises above easier ones", () => {
    const ratedThreeTimes = (value: PracticeRating.Rating) =>
      ExercisePracticeStats.fromRatings(
        [1, 2, 3].map((time) => ({ rating: value, ratedAt: new Date(time) })),
      )

    expect(
      PracticeSession.getExercisePracticeWeight(ratedThreeTimes("hard")),
    ).toBeGreaterThan(
      PracticeSession.getExercisePracticeWeight(ratedThreeTimes("easy")),
    )
  })
})
