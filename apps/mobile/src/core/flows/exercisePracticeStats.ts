import type { PracticeRating } from "./practiceRating"

// Per-exercise totals, derived from the rating log rather than stored.
export namespace ExercisePracticeStats {
  export type Shape = {
    totalAttempts: number
    againCount: number
    hardCount: number
    goodCount: number
    easyCount: number
    lastRating: PracticeRating.Rating | null
    lastRatedAt: Date | null
  }

  export function add(
    stats: Shape | null,
    rating: Pick<PracticeRating.Shape, "rating" | "ratedAt">,
  ): Shape {
    const previous = stats ?? {
      totalAttempts: 0,
      againCount: 0,
      hardCount: 0,
      goodCount: 0,
      easyCount: 0,
      lastRating: null,
      lastRatedAt: null,
    }
    // Ratings can arrive out of order (e.g. from another device), so the
    // latest one wins rather than the last one added.
    const isLatest =
      previous.lastRatedAt === null ||
      rating.ratedAt.getTime() >= previous.lastRatedAt.getTime()

    return {
      totalAttempts: previous.totalAttempts + 1,
      againCount: previous.againCount + (rating.rating === "again" ? 1 : 0),
      hardCount: previous.hardCount + (rating.rating === "hard" ? 1 : 0),
      goodCount: previous.goodCount + (rating.rating === "good" ? 1 : 0),
      easyCount: previous.easyCount + (rating.rating === "easy" ? 1 : 0),
      lastRating: isLatest ? rating.rating : previous.lastRating,
      lastRatedAt: isLatest ? rating.ratedAt : previous.lastRatedAt,
    }
  }

  export function fromRatings(
    ratings: Pick<PracticeRating.Shape, "rating" | "ratedAt">[],
  ) {
    return ratings.reduce<Shape | null>(add, null)
  }
}
