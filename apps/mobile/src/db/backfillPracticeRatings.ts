import { useEffect, useState } from "react"
import { eq } from "drizzle-orm"
import Storage from "expo-sqlite/kv-store"

import { LegacyPracticeStats } from "@/core/flows/legacyPracticeStats"
import { db } from "@/db/client"
import { exercisePracticeStats, exercises, practiceRatings } from "@/db/schema"

const BACKFILL_DONE_STORAGE_KEY = "db.practiceRatingsBackfilled"

// 10 columns per row keeps each insert under SQLite's historical limit of 999
// bound parameters.
const ROWS_PER_INSERT = 90

// Copies the old per-exercise totals into the practice_ratings log. Entries
// have deterministic IDs and are inserted with ON CONFLICT DO NOTHING, so a
// partial or repeated run is harmless; the stored flag just skips the work on
// later launches. The legacy tables are left in place.
async function backfillPracticeRatings() {
  if ((await Storage.getItemAsync(BACKFILL_DONE_STORAGE_KEY)) === "true") {
    return
  }

  const rows = await db
    .select({
      exerciseId: exercises.id,
      flowId: exercises.flowId,
      key: exercises.key,
      mode: exercises.mode,
      startOctave: exercises.startOctave,
      octaves: exercises.octaves,
      tempoKind: exercises.tempoKind,
      tempoBpm: exercises.tempoBpm,
      tempoMinBpm: exercises.tempoMinBpm,
      againCount: exercisePracticeStats.againCount,
      hardCount: exercisePracticeStats.hardCount,
      goodCount: exercisePracticeStats.goodCount,
      easyCount: exercisePracticeStats.easyCount,
      lastRating: exercisePracticeStats.lastRating,
      lastRatedAt: exercisePracticeStats.lastRatedAt,
      createdAt: exercisePracticeStats.createdAt,
      updatedAt: exercisePracticeStats.updatedAt,
    })
    .from(exercisePracticeStats)
    .innerJoin(exercises, eq(exercises.id, exercisePracticeStats.exerciseId))
  const ratings = rows.flatMap(LegacyPracticeStats.toRatings)

  await db.transaction(async (tx) => {
    for (let start = 0; start < ratings.length; start += ROWS_PER_INSERT) {
      await tx
        .insert(practiceRatings)
        .values(ratings.slice(start, start + ROWS_PER_INSERT))
        .onConflictDoNothing()
    }
  })

  await Storage.setItemAsync(BACKFILL_DONE_STORAGE_KEY, "true")

  console.log("[db] backfilled practice ratings", {
    legacyExerciseCount: rows.length,
    ratingCount: ratings.length,
  })
}

// Runs the backfill once migrations have been applied. A failure is logged
// rather than thrown: the legacy data is untouched, so the next launch retries.
export function usePracticeRatingsBackfill(migrationsApplied: boolean) {
  const [isDone, setIsDone] = useState(false)

  useEffect(() => {
    if (!migrationsApplied) {
      return
    }

    backfillPracticeRatings()
      .catch((error) => {
        console.error("[db] practice ratings backfill failed", error)
      })
      .finally(() => setIsDone(true))
  }, [migrationsApplied])

  return isDone
}
