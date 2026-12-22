import { and, eq, inArray, isNull } from "drizzle-orm"
import Storage from "expo-sqlite/kv-store"

import { api } from "@/api"
import { db } from "@/db/client"
import { practiceRatings } from "@/db/schema"

import { RatingWire } from "./ratingWire"

// Matches the server's page size
const PUSH_BATCH_SIZE = 500

// 11 columns per row keeps each insert under SQLite's historical limit of 999
// bound parameters.
const ROWS_PER_INSERT = 80

function cursorStorageKey(userId: string) {
  return `sync.practiceRatings.cursor.${userId}`
}

// Brings this device and the server's copy of the user's rating log in line:
// pushes what the server is missing, then pulls what this device is missing.
// Safe to rerun or interrupt at any point; both sides ignore duplicates.
export async function syncPracticeRatings(userId: string) {
  // Merge on first sign-in: ratings made with no account signed in are
  // claimed by whoever syncs first. Turning this off later only means not
  // running this update.
  await db
    .update(practiceRatings)
    .set({ userId })
    .where(isNull(practiceRatings.userId))

  let pushed = 0

  while (true) {
    const unsynced = await db
      .select()
      .from(practiceRatings)
      .where(
        and(
          eq(practiceRatings.userId, userId),
          isNull(practiceRatings.syncedAt),
        ),
      )
      .limit(PUSH_BATCH_SIZE)

    if (unsynced.length === 0) {
      break
    }

    const response = await api.sync.ratings.$post({
      json: { ratings: unsynced.map(RatingWire.fromRow) },
    })

    if (!response.ok) {
      throw new Error(`Pushing ratings failed (${response.status})`)
    }

    await db
      .update(practiceRatings)
      .set({ syncedAt: new Date() })
      .where(
        inArray(
          practiceRatings.id,
          unsynced.map((row) => row.id),
        ),
      )
    pushed += unsynced.length
  }

  let cursor = Number(
    (await Storage.getItemAsync(cursorStorageKey(userId))) ?? 0,
  )
  let pulled = 0

  while (true) {
    const response = await api.sync.ratings.$get({
      query: { after: String(cursor) },
    })

    if (!response.ok) {
      throw new Error(`Pulling ratings failed (${response.status})`)
    }

    const page = await response.json()
    const rows = page.ratings.map((rating) =>
      RatingWire.toRow(rating, userId, new Date()),
    )

    for (let start = 0; start < rows.length; start += ROWS_PER_INSERT) {
      // Ratings this device pushed come back too; they're already here.
      const inserted = await db
        .insert(practiceRatings)
        .values(rows.slice(start, start + ROWS_PER_INSERT))
        .onConflictDoNothing()
        .returning({ id: practiceRatings.id })
      pulled += inserted.length
    }

    cursor = page.cursor
    await Storage.setItemAsync(cursorStorageKey(userId), String(cursor))

    if (!page.hasMore) {
      break
    }
  }

  return { pushed, pulled }
}
