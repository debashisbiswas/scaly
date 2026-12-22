import { KEY_SIGNATURE_OPTIONS } from "./constants"
import { EXERCISE_CATALOG, type ExerciseMode } from "./exerciseCatalog"
import { ExercisePracticeStats } from "./exercisePracticeStats"
import { Note } from "./note"
import { PracticeRating } from "./practiceRating"

// Numbers for the stats page, derived from the rating log. Days are local
// calendar days; `today` is passed in so results don't depend on the clock.
export namespace PracticeMetrics {
  export type Summary = {
    currentStreak: number
    longestStreak: number
    ratedThisWeek: number
    exercisesTried: number
    fastestBpm: number | null
  }

  // A day in the calendar, or null for days after today
  export type CalendarDay = { date: Date; count: number } | null

  export type KeyModeGrid = {
    keys: string[]
    modes: ExerciseMode[]
    counts: Map<string, number>
    max: number
  }

  export type ExerciseToWorkOn = {
    exercise: PracticeRating.Exercise
    stats: ExercisePracticeStats.Shape
    difficulty: number
  }

  export function dayKey(date: Date) {
    const month = String(date.getMonth() + 1).padStart(2, "0")
    const day = String(date.getDate()).padStart(2, "0")

    return `${date.getFullYear()}-${month}-${day}`
  }

  function addDays(date: Date, days: number) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
  }

  // Ratings per day, leaving out ratings whose timestamps were reconstructed
  export function countsByDay(ratings: PracticeRating.Shape[]) {
    const counts = new Map<string, number>()

    for (const rating of ratings) {
      if (!PracticeRating.hasRealTimestamp(rating)) {
        continue
      }

      const key = dayKey(rating.ratedAt)
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }

    return counts
  }

  // Consecutive days with practice. The current streak is still alive if the
  // last practice was yesterday, so it doesn't reset before today's session.
  export function streaks(counts: Map<string, number>, today: Date) {
    let current = 0
    let day = counts.has(dayKey(today)) ? today : addDays(today, -1)

    while (counts.has(dayKey(day))) {
      current += 1
      day = addDays(day, -1)
    }

    const days = [...counts.keys()].sort()
    let longest = 0
    let run = 0
    let previous: string | null = null

    for (const key of days) {
      const [year, month, date] = key.split("-").map(Number)
      const expected =
        previous === null
          ? null
          : dayKey(addDays(new Date(year!, month! - 1, date!), -1))

      run = previous !== null && expected === previous ? run + 1 : 1
      longest = Math.max(longest, run)
      previous = key
    }

    return { current, longest }
  }

  // `weeks` columns of seven days, Sunday first, ending with the week that
  // contains today
  export function calendar(
    counts: Map<string, number>,
    today: Date,
    weeks: number,
  ): CalendarDay[][] {
    const lastSunday = addDays(today, -today.getDay())
    const firstSunday = addDays(lastSunday, -(weeks - 1) * 7)
    const todayKey = dayKey(today)

    return Array.from({ length: weeks }, (_, week) =>
      Array.from({ length: 7 }, (_, weekday) => {
        const date = addDays(firstSunday, week * 7 + weekday)
        const key = dayKey(date)

        if (date > today && key !== todayKey) {
          return null
        }

        return { date, count: counts.get(key) ?? 0 }
      }),
    )
  }

  export function gridCellKey(key: string, mode: string) {
    return `${key}|${mode}`
  }

  // Every major-key tonic a flow can pick, so keys never practiced still show
  const MAJOR_TONICS = KEY_SIGNATURE_OPTIONS.flatMap(
    (keySignature) => Note.tonicsForKeySignature(keySignature) ?? [],
  ).map(Note.fullName)

  function chromaticOrder(a: string, b: string) {
    const noteA = Note.fromLabel(a)
    const noteB = Note.fromLabel(b)

    if (!noteA || !noteB) {
      return Number(!noteA) - Number(!noteB)
    }

    return (
      Note.pitchClass(noteA) - Note.pitchClass(noteB) ||
      // Sharps before their enharmonic flats
      Number(noteB.alter === "sharp") - Number(noteA.alter === "sharp")
    )
  }

  // How much each key and mode has been practiced. Columns are every major
  // tonic plus any other key practiced (like minor-only C#), chromatically
  // from C. Rows are the modes practiced, in catalog order.
  export function keyModeGrid(ratings: PracticeRating.Shape[]): KeyModeGrid {
    const counts = new Map<string, number>()
    const keys = new Set<string>(MAJOR_TONICS)
    const modes = new Set<string>()

    for (const rating of ratings) {
      const cell = gridCellKey(rating.key, rating.mode)
      counts.set(cell, (counts.get(cell) ?? 0) + 1)
      keys.add(rating.key)
      modes.add(rating.mode)
    }

    return {
      keys: [...keys].sort(chromaticOrder),
      modes: EXERCISE_CATALOG.map((exercise) => exercise.mode).filter((mode) =>
        modes.has(mode),
      ),
      counts,
      max: [...counts.values()].reduce((max, count) => Math.max(max, count), 0),
    }
  }

  // The exercises the practice weighting finds hardest, among those tried
  // enough times to judge
  export function exercisesToWorkOn(
    ratings: PracticeRating.Shape[],
    limit: number,
    minAttempts = 3,
  ): ExerciseToWorkOn[] {
    const groups = new Map<string, PracticeRating.Shape[]>()

    for (const rating of ratings) {
      const key = PracticeRating.exerciseKey(rating)
      const group = groups.get(key)

      if (group) {
        group.push(rating)
      } else {
        groups.set(key, [rating])
      }
    }

    return [...groups.values()]
      .map((group) => {
        const stats = ExercisePracticeStats.fromRatings(group)!

        return {
          exercise: group[0]!,
          stats,
          difficulty: ExercisePracticeStats.difficultyRatio(stats),
        }
      })
      .filter(
        (item) =>
          item.stats.totalAttempts >= minAttempts && item.difficulty > 0,
      )
      .sort(
        (a, b) =>
          b.difficulty - a.difficulty ||
          b.stats.totalAttempts - a.stats.totalAttempts,
      )
      .slice(0, limit)
      .map(({ exercise, stats, difficulty }) => ({
        exercise: {
          key: exercise.key,
          mode: exercise.mode,
          startOctave: exercise.startOctave,
          octaves: exercise.octaves,
        },
        stats,
        difficulty,
      }))
  }

  export function summary(
    ratings: PracticeRating.Shape[],
    today: Date,
  ): Summary {
    const counts = countsByDay(ratings)
    const { current, longest } = streaks(counts, today)
    let ratedThisWeek = 0

    for (let offset = 0; offset < 7; offset++) {
      ratedThisWeek += counts.get(dayKey(addDays(today, -offset))) ?? 0
    }

    return {
      currentStreak: current,
      longestStreak: longest,
      ratedThisWeek,
      exercisesTried: new Set(ratings.map(PracticeRating.exerciseKey)).size,
      fastestBpm: ratings.reduce<number | null>(
        (fastest, rating) => Math.max(fastest ?? 0, rating.bpm),
        null,
      ),
    }
  }
}
