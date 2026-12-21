import { describe, expect, test } from "vitest"

import type { ExercisePracticeStats } from "@/core/flows/exercisePracticeStats"
import { toExerciseKey } from "@/core/flows/exerciseKey"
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

function stats(
  exerciseId: string,
  overrides: Partial<ExercisePracticeStats.Shape> = {},
): ExercisePracticeStats.Shape {
  const now = new Date(0)

  return {
    exerciseId,
    totalAttempts: 1,
    againCount: 0,
    hardCount: 0,
    goodCount: 1,
    easyCount: 0,
    lastRating: "good",
    lastRatedAt: now,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  }
}

function item(
  overrides: Partial<PracticeSession.PracticeExercise> & { key: string },
): PracticeSession.PracticeExercise {
  const { key, ...rest } = overrides
  const itemSpec = spec({ key })

  return {
    id: null,
    exerciseKey: toExerciseKey(itemSpec),
    spec: itemSpec,
    stats: null,
    ...rest,
  }
}

describe("buildQueue", () => {
  test("joins specs with stored exercises and their stats", () => {
    const c = spec({ key: "C" })
    const g = spec({ key: "G" })
    const cStats = stats("ex_c")

    const queue = PracticeSession.buildQueue(
      [c, g],
      [{ id: "ex_c", exerciseKey: toExerciseKey(c) }],
      [cStats],
    )

    expect(queue).toEqual([
      { id: "ex_c", exerciseKey: toExerciseKey(c), spec: c, stats: cStats },
      { id: null, exerciseKey: toExerciseKey(g), spec: g, stats: null },
    ])
  })

  test("leaves stats null for a stored exercise without stats", () => {
    const c = spec()

    const [exercise] = PracticeSession.buildQueue(
      [c],
      [{ id: "ex_c", exerciseKey: toExerciseKey(c) }],
      [],
    )

    expect(exercise).toMatchObject({ id: "ex_c", stats: null })
  })

  test("ignores stored exercises the flow no longer generates", () => {
    const queue = PracticeSession.buildQueue(
      [spec({ key: "C" })],
      [{ id: "ex_old", exerciseKey: toExerciseKey(spec({ key: "F#" })) }],
      [stats("ex_old")],
    )

    expect(queue).toHaveLength(1)
    expect(queue[0]).toMatchObject({ id: null, stats: null })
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
  test("updates the matching exercise and leaves the rest alone", () => {
    const c = item({ key: "C" })
    const g = item({ key: "G" })
    const session = { queue: [c, g], currentIndex: 0 }
    const cStats = stats("ex_c")

    const next = PracticeSession.applyRating(
      session,
      { id: "ex_c", exerciseKey: c.exerciseKey },
      cStats,
    )

    expect(next.queue[0]).toEqual({ ...c, id: "ex_c", stats: cStats })
    expect(next.queue[1]).toBe(g)
    expect(next.currentIndex).toBe(0)
    expect(session.queue[0]).toBe(c)
  })
})

describe("advance", () => {
  test("never repeats the current exercise", () => {
    const session = {
      queue: [
        item({ key: "C", id: "ex_c", stats: stats("ex_c") }),
        item({ key: "G", id: "ex_g", stats: stats("ex_g") }),
        item({ key: "D", id: "ex_d", stats: stats("ex_d") }),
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
        item({ key: "C", id: "ex_c", stats: stats("ex_c") }),
        item({ key: "G", id: "ex_g", stats: stats("ex_g") }),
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
    const hard = stats("a", { hardCount: 3, goodCount: 0, totalAttempts: 3 })
    const easy = stats("b", { easyCount: 3, goodCount: 0, totalAttempts: 3 })

    expect(PracticeSession.getExercisePracticeWeight(hard)).toBeGreaterThan(
      PracticeSession.getExercisePracticeWeight(easy),
    )
  })
})
