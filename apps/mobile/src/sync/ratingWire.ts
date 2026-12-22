// Only ever `import type` from @scaly/server so server code stays out of the
// app bundle.
import type { WireRating } from "@scaly/server"

import type { practiceRatings } from "@/db/schema"

type Row = typeof practiceRatings.$inferSelect
type InsertRow = typeof practiceRatings.$inferInsert

// Converts between local practice_ratings rows and the shape the sync API
// sends. userId and syncedAt are local bookkeeping and never go over the wire:
// the server knows the user from the session.
export namespace RatingWire {
  export function fromRow(row: Row): WireRating {
    return {
      id: row.id,
      key: row.key,
      mode: row.mode,
      startOctave: row.startOctave,
      octaves: row.octaves,
      bpm: row.bpm,
      flowId: row.flowId,
      rating: row.rating,
      ratedAt: row.ratedAt.toISOString(),
    }
  }

  // Rating values are stored as sent, even ones this app version doesn't
  // know; PracticeData skips those when reading.
  export function toRow(
    rating: WireRating,
    userId: string,
    syncedAt: Date,
  ): InsertRow {
    return {
      id: rating.id,
      key: rating.key,
      mode: rating.mode,
      startOctave: rating.startOctave,
      octaves: rating.octaves,
      bpm: rating.bpm,
      flowId: rating.flowId,
      rating: rating.rating,
      ratedAt: new Date(rating.ratedAt),
      userId,
      syncedAt,
    }
  }
}
