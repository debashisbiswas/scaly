import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core"

export const flows = sqliteTable("flows", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  configJson: text("config_json").notNull(),
  // Fractional index; flows are listed by (position, id). Null only until
  // the one-time backfill from the old stored order runs.
  position: text("position"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  // The account the device's data belonged to when the flow was created, or
  // null if none. Set once; editing a flow doesn't change its owner.
  userId: text("user_id"),
  // Deleted flows stay as tombstones so the deletion can sync
  deletedAt: integer("deleted_at", { mode: "timestamp_ms" }),
  // When this version was last confirmed to be on the server; null after any
  // local change. Local bookkeeping only, never synced.
  syncedAt: integer("synced_at", { mode: "timestamp_ms" }),
})

// Legacy: only read by the practice ratings backfill. Drop in a later release.
export const exercises = sqliteTable(
  "exercises",
  {
    id: text("id").primaryKey(),
    flowId: text("flow_id")
      .notNull()
      .references(() => flows.id, { onDelete: "cascade" }),
    exerciseKey: text("exercise_key").notNull(),
    key: text("key").notNull(),
    mode: text("mode").notNull(),
    startOctave: integer("start_octave").notNull(),
    octaves: integer("octaves").notNull(),
    clef: text("clef").notNull(),
    tempoKind: text("tempo_kind").notNull(),
    tempoBpm: integer("tempo_bpm"),
    tempoMinBpm: integer("tempo_min_bpm"),
    tempoMaxBpm: integer("tempo_max_bpm"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    archivedAt: integer("archived_at", { mode: "timestamp_ms" }),
  },
  (table) => [
    uniqueIndex("exercises_flow_key_uq").on(table.flowId, table.exerciseKey),
    index("exercises_flow_idx").on(table.flowId),
    index("exercises_due_archived_idx").on(table.archivedAt),
  ],
)

// Legacy: only read by the practice ratings backfill. Drop in a later release.
export const exercisePracticeStats = sqliteTable(
  "exercise_practice_stats",
  {
    exerciseId: text("exercise_id")
      .primaryKey()
      .references(() => exercises.id, { onDelete: "cascade" }),
    totalAttempts: integer("total_attempts").notNull(),
    againCount: integer("again_count").notNull(),
    hardCount: integer("hard_count").notNull(),
    goodCount: integer("good_count").notNull(),
    easyCount: integer("easy_count").notNull(),
    lastRating: text("last_rating"),
    lastRatedAt: integer("last_rated_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("exercise_practice_stats_last_rated_idx").on(table.lastRatedAt),
  ],
)

// Append-only log of every rating. An exercise is identified by what is
// played (key, mode, start octave, octave count), so ratings count toward that
// exercise in every flow. bpm is the tempo it was played at; flowId only
// records which flow it was practiced in. userId is the account the device's
// data belonged to when the rating was made, or null if none (signed out, or
// migrated from the old tables); sync uses it to decide what goes where.
export const practiceRatings = sqliteTable(
  "practice_ratings",
  {
    id: text("id").primaryKey(),
    key: text("key").notNull(),
    mode: text("mode").notNull(),
    startOctave: integer("start_octave").notNull(),
    octaves: integer("octaves").notNull(),
    bpm: integer("bpm").notNull(),
    flowId: text("flow_id"),
    rating: text("rating").notNull(),
    ratedAt: integer("rated_at", { mode: "timestamp_ms" }).notNull(),
    userId: text("user_id"),
    // When this rating was last confirmed to be on the server; null until
    // pushed. Local bookkeeping only, never synced.
    syncedAt: integer("synced_at", { mode: "timestamp_ms" }),
  },
  (table) => [
    index("practice_ratings_exercise_idx").on(
      table.key,
      table.mode,
      table.startOctave,
      table.octaves,
    ),
    index("practice_ratings_rated_at_idx").on(table.ratedAt),
  ],
)
