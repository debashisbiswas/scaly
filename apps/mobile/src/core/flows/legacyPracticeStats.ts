import { PracticeRating } from "./practiceRating"
import type { GeneratedExerciseSpec } from "./service"

// Converts the old per-exercise totals (exercise_practice_stats joined with
// exercises) into rating log entries. Remove once the legacy tables are
// dropped.
export namespace LegacyPracticeStats {
  // The ratings the old stats table counted, in reconstruction order.
  const LEGACY_RATINGS = ["again", "hard", "good", "easy"] as const

  type LegacyRating = (typeof LEGACY_RATINGS)[number]

  function isLegacyRating(value: unknown): value is LegacyRating {
    return LEGACY_RATINGS.includes(value as LegacyRating)
  }

  export type Row = {
    exerciseId: string
    flowId: string
    key: string
    mode: string
    startOctave: number
    octaves: number
    tempoKind: string
    tempoBpm: number | null
    tempoMinBpm: number | null
    againCount: number
    hardCount: number
    goodCount: number
    easyCount: number
    lastRating: string | null
    lastRatedAt: Date | null
    createdAt: Date
    updatedAt: Date
  }

  // The tempo that was actually played: the single bpm, or the bottom of the
  // tempo bucket (see TempoSetting.practiceBpm).
  function playedBpm(row: Row) {
    if (row.tempoKind === "single") {
      return row.tempoBpm
    }

    if (row.tempoKind === "range") {
      return row.tempoMinBpm
    }

    return null
  }

  // The totals don't record when each rating happened or in what order, so
  // this reconstructs one entry per counted rating:
  // - the last entry is lastRating at lastRatedAt
  // - the rest are spread evenly from createdAt (the first rating), ordered
  //   again → hard → good → easy
  // IDs are derived from the old exercise ID so rerunning the backfill
  // produces the same entries, and the `legacy_` prefix marks them as
  // reconstructed.
  export function toRatings(row: Row): PracticeRating.Shape[] {
    const bpm = playedBpm(row)
    const counts: Record<LegacyRating, number> = {
      again: Math.max(0, row.againCount),
      hard: Math.max(0, row.hardCount),
      good: Math.max(0, row.goodCount),
      easy: Math.max(0, row.easyCount),
    }
    const total = LEGACY_RATINGS.reduce(
      (sum, rating) => sum + counts[rating],
      0,
    )

    if (bpm === null || total === 0) {
      return []
    }

    const end = (row.lastRatedAt ?? row.updatedAt).getTime()
    const start = Math.min(row.createdAt.getTime(), end)
    const lastRating =
      isLegacyRating(row.lastRating) && counts[row.lastRating] > 0
        ? row.lastRating
        : null

    if (lastRating) {
      counts[lastRating] -= 1
    }

    const ordered: LegacyRating[] = LEGACY_RATINGS.flatMap((rating) =>
      Array.from({ length: counts[rating] }, () => rating),
    )

    if (lastRating) {
      ordered.push(lastRating)
    }

    return ordered.map((rating, index) => ({
      id: `${PracticeRating.LEGACY_ID_PREFIX}${row.exerciseId}_${index}`,
      key: row.key,
      mode: row.mode as GeneratedExerciseSpec["mode"],
      startOctave: row.startOctave,
      octaves: row.octaves,
      bpm,
      flowId: row.flowId,
      rating,
      userId: null,
      ratedAt: new Date(
        total === 1
          ? end
          : start + Math.round(((end - start) * index) / (total - 1)),
      ),
    }))
  }
}
