import { and, inArray } from "drizzle-orm"
import * as Crypto from "expo-crypto"

import { db } from "@/db/client"
import { practiceRatings } from "@/db/schema"

import { PracticeRating } from "./practiceRating"
import { PracticeSession } from "./practiceSession"
import {
  expandFlowDraftToExerciseSpecs,
  GeneratedExerciseSpec,
} from "./service"
import { Flow } from "./types"

export namespace PracticeData {
  // Ratings that could count toward these specs. Narrowed by key and mode in
  // SQL; PracticeRating.matches does the exact filtering.
  export async function listRatings(specs: GeneratedExerciseSpec[]) {
    if (specs.length === 0) {
      return []
    }

    const rows = await db
      .select()
      .from(practiceRatings)
      .where(
        and(
          inArray(practiceRatings.key, [
            ...new Set(specs.map((spec) => spec.key)),
          ]),
          inArray(practiceRatings.mode, [
            ...new Set(specs.map((spec) => spec.mode)),
          ]),
        ),
      )

    return rows.map(serialize).filter((rating) => rating !== null)
  }

  export async function listAllRatings() {
    const rows = await db.select().from(practiceRatings)

    return rows.map(serialize).filter((rating) => rating !== null)
  }

  export async function loadQueue(flow: Flow) {
    const specs = expandFlowDraftToExerciseSpecs(flow.config)
    const ratings = await listRatings(specs)

    console.log("[practice] loaded candidate exercises", {
      flowId: flow.id,
      source: "flow-config",
      candidateCount: specs.length,
      ratingCount: ratings.length,
    })

    return PracticeSession.buildQueue(specs, ratings)
  }

  export async function persistRating(
    flowId: string,
    spec: GeneratedExerciseSpec,
    rating: PracticeRating.Rating,
  ) {
    const practiceRating = PracticeRating.create(
      spec,
      { flowId, rating },
      new Date(),
      Crypto.randomUUID(),
    )

    await db.insert(practiceRatings).values(practiceRating)

    return practiceRating
  }

  function serialize(
    row: typeof practiceRatings.$inferSelect,
  ): PracticeRating.Shape | null {
    if (!PracticeRating.isRating(row.rating)) {
      return null
    }

    return {
      id: row.id,
      key: row.key,
      mode: row.mode as GeneratedExerciseSpec["mode"],
      startOctave: row.startOctave,
      octaves: row.octaves,
      bpm: row.bpm,
      flowId: row.flowId,
      rating: row.rating,
      ratedAt: row.ratedAt,
    }
  }
}
