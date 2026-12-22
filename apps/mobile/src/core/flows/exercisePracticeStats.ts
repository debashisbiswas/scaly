import { PracticeRating } from "./practiceRating"

// Per-exercise totals, derived from the rating log rather than stored.
export namespace ExercisePracticeStats {
  export type Shape = {
    totalAttempts: number
    counts: Record<PracticeRating.Rating, number>
    lastRating: PracticeRating.Rating | null
    lastRatedAt: Date | null
  }

  export function add(
    stats: Shape | null,
    rating: Pick<PracticeRating.Shape, "rating" | "ratedAt">,
  ): Shape {
    const previous = stats ?? {
      totalAttempts: 0,
      counts: emptyCounts(),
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
      counts: {
        ...previous.counts,
        [rating.rating]: previous.counts[rating.rating] + 1,
      },
      lastRating: isLatest ? rating.rating : previous.lastRating,
      lastRatedAt: isLatest ? rating.ratedAt : previous.lastRatedAt,
    }
  }

  // The average difficulty of the ratings, from 0 (all easy) to 1 (all
  // failed).
  export function difficultyRatio(stats: Shape) {
    if (stats.totalAttempts <= 0) {
      return 0
    }

    const totalDifficulty = PracticeRating.RATINGS.reduce(
      (sum, rating) =>
        sum +
        stats.counts[rating] * PracticeRating.DEFINITIONS[rating].difficulty,
      0,
    )

    return totalDifficulty / stats.totalAttempts
  }

  export function fromRatings(
    ratings: Pick<PracticeRating.Shape, "rating" | "ratedAt">[],
  ) {
    return ratings.reduce<Shape | null>(add, null)
  }
}

function emptyCounts() {
  return Object.fromEntries(
    PracticeRating.RATINGS.map((rating) => [rating, 0]),
  ) as Record<PracticeRating.Rating, number>
}
