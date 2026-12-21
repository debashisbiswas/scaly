import { Exercise } from "./exercise"
import { ExercisePracticeStats } from "./exercisePracticeStats"
import { PracticeSession } from "./practiceSession"
import {
  expandFlowDraftToExerciseSpecs,
  GeneratedExerciseSpec,
} from "./service"
import { Flow } from "./types"

export namespace PracticeData {
  export async function loadQueue(flow: Flow) {
    const specs = expandFlowDraftToExerciseSpecs(flow.config)
    const storedExercises = await Exercise.list(flow.id)
    const storedStats = await ExercisePracticeStats.listByExerciseIDs(
      storedExercises.map((exercise) => exercise.id),
    )

    console.log("[practice] loaded candidate exercises", {
      flowId: flow.id,
      source: "flow-config",
      candidateCount: specs.length,
      persistedExerciseCount: storedExercises.length,
      persistedStatsCount: storedStats.length,
    })

    return PracticeSession.buildQueue(specs, storedExercises, storedStats)
  }

  export async function persistRating(
    flowId: string,
    spec: GeneratedExerciseSpec,
    rating: ExercisePracticeStats.Rating,
  ) {
    const exercise = await Exercise.upsert(flowId, spec)

    if (!exercise) {
      throw new Error("Failed to upsert exercise.")
    }

    const stats = await ExercisePracticeStats.recordExerciseRating(
      exercise.id,
      rating,
    )

    if (!stats) {
      throw new Error("Failed to record exercise rating.")
    }

    return { exercise, stats }
  }
}
