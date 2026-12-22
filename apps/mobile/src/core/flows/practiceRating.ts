import type { Ionicons } from "@expo/vector-icons"

import type { GeneratedExerciseSpec } from "./service"
import { TempoSetting } from "./tempo-setting"

export namespace PracticeRating {
  export const RATINGS = [
    "miss",
    "pass",
    "again",
    "hard",
    "good",
    "easy",
  ] as const

  export type Rating = (typeof RATINGS)[number]

  // Everything the app needs to know about each rating. Old ratings stay in
  // the log forever, so a rating that is no longer offered still needs a
  // definition to be read. Which ratings are offered is up to the practice
  // page.
  //   difficulty: how hard the exercise was, from 0 (easy) to 1 (failed).
  //     Drives how often the exercise comes back.
  //   mastery: the 0-100 score a flow gets when this was an exercise's
  //     latest rating.
  export const DEFINITIONS: Record<
    Rating,
    {
      label: string
      icon?: keyof typeof Ionicons.glyphMap
      color: string
      difficulty: number
      mastery: number
    }
  > = {
    miss: {
      label: "Missed",
      icon: "close",
      color: "#ef4f57",
      difficulty: 1,
      mastery: 15,
    },
    pass: {
      label: "Got it",
      icon: "checkmark",
      color: "#18b57b",
      difficulty: 0.1,
      mastery: 90,
    },
    // The original four-button scale, kept to read older ratings.
    again: {
      label: "Again",
      color: "#9199a6",
      difficulty: 1,
      mastery: 15,
    },
    hard: {
      label: "Hard",
      color: "#ef4f57",
      difficulty: 0.7,
      mastery: 45,
    },
    good: {
      label: "Good",
      color: "#f2ba19",
      difficulty: 0.2,
      mastery: 80,
    },
    easy: {
      label: "Easy",
      color: "#18b57b",
      difficulty: 0,
      mastery: 100,
    },
  }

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
    userId: string | null
  }

  // Ratings migrated from the old stats table have IDs with this prefix.
  // Their timestamps are reconstructed, so anything about when practice
  // happened should leave them out. Outlives the migration code: the entries
  // stay in the log.
  export const LEGACY_ID_PREFIX = "legacy_"

  export function hasRealTimestamp(rating: Pick<Shape, "id">) {
    return !rating.id.startsWith(LEGACY_ID_PREFIX)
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
    input: { flowId: string | null; rating: Rating; userId: string | null },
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
      userId: input.userId,
    }
  }
}
