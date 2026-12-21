import type { ExercisePracticeStats } from "./exercisePracticeStats"
import { toExerciseKey } from "./exerciseKey"
import type { GeneratedExerciseSpec } from "./service"

export namespace PracticeSession {
  export type PracticeExercise = {
    id: string | null
    exerciseKey: string
    spec: GeneratedExerciseSpec
    stats: ExercisePracticeStats.Shape | null
  }

  export type Shape = {
    queue: PracticeExercise[]
    currentIndex: number
  }

  export type StoredExercise = {
    id: string
    exerciseKey: string
  }

  export const empty: Shape = { queue: [], currentIndex: -1 }

  // Joins the exercises a flow can generate with the exercises and stats that
  // have already been persisted for it.
  export function buildQueue(
    specs: GeneratedExerciseSpec[],
    storedExercises: StoredExercise[],
    storedStats: ExercisePracticeStats.Shape[],
  ): PracticeExercise[] {
    const exerciseIdByKey = new Map(
      storedExercises.map((exercise) => [exercise.exerciseKey, exercise.id]),
    )
    const statsByExerciseId = new Map(
      storedStats.map((stats) => [stats.exerciseId, stats]),
    )

    return specs.map((spec) => {
      const exerciseKey = toExerciseKey(spec)
      const id = exerciseIdByKey.get(exerciseKey) ?? null

      return {
        id,
        exerciseKey,
        spec,
        stats: id !== null ? (statsByExerciseId.get(id) ?? null) : null,
      }
    })
  }

  export function start(
    queue: PracticeExercise[],
    random: () => number = Math.random,
  ): Shape {
    return {
      queue,
      currentIndex: pickWeightedExerciseIndex(queue, -1, random),
    }
  }

  export function current(session: Shape) {
    return session.queue[session.currentIndex] ?? null
  }

  // Records a persisted rating on the matching queue item. Matching by key
  // rather than index keeps this correct if the queue changed while saving.
  export function applyRating(
    session: Shape,
    storedExercise: StoredExercise,
    stats: ExercisePracticeStats.Shape,
  ): Shape {
    return {
      ...session,
      queue: session.queue.map((exercise) =>
        exercise.exerciseKey === storedExercise.exerciseKey
          ? { ...exercise, id: storedExercise.id, stats }
          : exercise,
      ),
    }
  }

  export function advance(
    session: Shape,
    random: () => number = Math.random,
  ): Shape {
    return {
      ...session,
      currentIndex: pickWeightedExerciseIndex(
        session.queue,
        session.currentIndex,
        random,
      ),
    }
  }

  export function pickWeightedExerciseIndex(
    exercises: PracticeExercise[],
    currentIndex: number,
    random: () => number = Math.random,
  ) {
    if (exercises.length === 0) {
      return -1
    }

    if (exercises.length === 1) {
      return 0
    }

    const nonCurrentCandidates = exercises
      .map((exercise, index) => ({
        index,
        exercise,
        weight: getExercisePracticeWeight(exercise.stats),
      }))
      .filter((candidate) => candidate.index !== currentIndex)
    const unseenCandidates = nonCurrentCandidates.filter(
      (candidate) => candidate.exercise.id === null,
    )

    const weightedCandidates =
      unseenCandidates.length > 0 ? unseenCandidates : nonCurrentCandidates

    const totalWeight = weightedCandidates.reduce(
      (sum, candidate) => sum + candidate.weight,
      0,
    )

    if (totalWeight <= 0) {
      return (currentIndex + 1) % exercises.length
    }

    const target = random() * totalWeight
    let runningWeight = 0

    for (const candidate of weightedCandidates) {
      runningWeight += candidate.weight

      if (target <= runningWeight) {
        return candidate.index
      }
    }

    return weightedCandidates[weightedCandidates.length - 1]?.index ?? 0
  }

  export function getExercisePracticeWeight(
    stats: ExercisePracticeStats.Shape | null,
  ) {
    if (!stats || stats.totalAttempts <= 0) {
      return 2.25
    }

    const total = stats.totalAttempts
    const difficultyRatio =
      (stats.againCount * 1 + stats.hardCount * 0.7 + stats.goodCount * 0.2) /
      total
    const familiarityBoost = Math.min(1, 4 / Math.sqrt(total + 1))

    return 0.5 + difficultyRatio * 2.2 + familiarityBoost
  }
}
