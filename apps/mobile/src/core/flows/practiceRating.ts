import type { GeneratedExerciseSpec } from "./service"
import { TempoSetting } from "./tempo-setting"

export namespace PracticeRating {
  export const RATINGS = ["again", "hard", "good", "easy"] as const

  export type Rating = (typeof RATINGS)[number]

  // What makes two exercises the same: the notes that are played. Clef and
  // tempo are left out; tempo is recorded per rating as bpm.
  export type Exercise = Pick<
    GeneratedExerciseSpec,
    "key" | "mode" | "startOctave" | "octaves"
  >

  // One entry in the append-only rating log.
  export type Shape = Exercise & {
    id: string
    bpm: number
    flowId: string | null
    rating: Rating
    ratedAt: Date
  }

  export function isRating(value: unknown): value is Rating {
    return RATINGS.includes(value as Rating)
  }

  // An in-memory grouping key for an exercise. Never persisted, so the format
  // is free to change.
  export function exerciseKey(exercise: Exercise) {
    return [
      exercise.key,
      exercise.mode,
      exercise.startOctave,
      exercise.octaves,
    ].join("|")
  }

  // Whether a rating counts toward a spec: the same exercise, played at a
  // tempo inside the spec's tempo setting.
  export function matches(rating: Shape, spec: GeneratedExerciseSpec) {
    return (
      exerciseKey(rating) === exerciseKey(spec) &&
      TempoSetting.contains(spec.tempo, rating.bpm)
    )
  }

  export function create(
    spec: GeneratedExerciseSpec,
    input: { flowId: string | null; rating: Rating },
    ratedAt: Date,
    id: string,
  ): Shape {
    return {
      id,
      key: spec.key,
      mode: spec.mode,
      startOctave: spec.startOctave,
      octaves: spec.octaves,
      bpm: TempoSetting.practiceBpm(spec.tempo),
      flowId: input.flowId,
      rating: input.rating,
      ratedAt,
    }
  }
}
