import { useRouter } from "expo-router"
import { useEffect, useState } from "react"
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native"
import Ionicons from "@expo/vector-icons/Ionicons"
import { SafeAreaView } from "react-native-safe-area-context"

import Card from "@/components/flow-builder/Card"
import { INK, MUTED, PANEL } from "@/components/flow-builder/theme"
import { getExerciseDefinitionByMode } from "@/core/flows"
import { PracticeData } from "@/core/flows/practiceData"
import { PracticeMetrics } from "@/core/flows/practiceMetrics"
import type { PracticeRating } from "@/core/flows/practiceRating"

const CALENDAR_WEEKS = 26
const CALENDAR_CELL = 13
const CALENDAR_GAP = 3
const GRID_CELL = 30

// Empty, then light to dark blue
const LEVEL_COLORS = ["#e6eaf0", "#c7dafc", "#93b8f8", "#5b93f4", "#2563eb"]

// Shades relative to the busiest cell, so the scale works for any amount of
// practice
function levelColor(count: number, max: number) {
  if (count <= 0 || max <= 0) {
    return LEVEL_COLORS[0]
  }

  return LEVEL_COLORS[Math.min(4, Math.ceil((count / max) * 4))]
}

function StatTile(props: { label: string; value: string; detail?: string }) {
  return (
    <Card label={props.label} style={{ flex: 1 }}>
      <Text style={styles.statValue}>{props.value}</Text>
      {props.detail ? (
        <Text style={styles.statDetail}>{props.detail}</Text>
      ) : null}
    </Card>
  )
}

function PracticeCalendar(props: { weeks: PracticeMetrics.CalendarDay[][] }) {
  const max = props.weeks
    .flat()
    .reduce((most, day) => Math.max(most, day?.count ?? 0), 0)

  return (
    <View style={{ gap: 6 }}>
      {/* Month names above the first week of each month. The first column
          is skipped: its month is usually cut short and would crowd the
          next label. */}
      <View style={{ flexDirection: "row", gap: CALENDAR_GAP, height: 14 }}>
        {props.weeks.map((week, index) => {
          const firstDay = week[0]
          const previousFirstDay = props.weeks[index - 1]?.[0]
          const isNewMonth =
            firstDay &&
            previousFirstDay &&
            firstDay.date.getMonth() !== previousFirstDay.date.getMonth()

          return (
            <View key={index} style={{ width: CALENDAR_CELL }}>
              {isNewMonth ? (
                <Text numberOfLines={1} style={styles.calendarMonth}>
                  {firstDay.date.toLocaleDateString(undefined, {
                    month: "short",
                  })}
                </Text>
              ) : null}
            </View>
          )
        })}
      </View>

      <View style={{ flexDirection: "row", gap: CALENDAR_GAP }}>
        {props.weeks.map((week, weekIndex) => (
          <View key={weekIndex} style={{ gap: CALENDAR_GAP }}>
            {week.map((day, dayIndex) => (
              <View
                key={dayIndex}
                style={{
                  width: CALENDAR_CELL,
                  height: CALENDAR_CELL,
                  borderRadius: 3,
                  backgroundColor: day
                    ? levelColor(day.count, max)
                    : "transparent",
                }}
              />
            ))}
          </View>
        ))}
      </View>
    </View>
  )
}

function KeyModeGrid(props: { grid: PracticeMetrics.KeyModeGrid }) {
  const { grid } = props

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: "row", gap: 4 }}>
          <View style={styles.gridModeLabel} />
          {grid.keys.map((key) => (
            <Text key={key} style={styles.gridKeyLabel}>
              {key}
            </Text>
          ))}
        </View>

        {grid.modes.map((mode) => (
          <View
            key={mode}
            style={{ flexDirection: "row", gap: 4, alignItems: "center" }}
          >
            <Text numberOfLines={1} style={styles.gridModeLabel}>
              {getExerciseDefinitionByMode(mode).pickerLabel}
            </Text>
            {grid.keys.map((key) => {
              const count =
                grid.counts.get(PracticeMetrics.gridCellKey(key, mode)) ?? 0
              const color = levelColor(count, grid.max)

              return (
                <View
                  key={key}
                  style={[styles.gridCell, { backgroundColor: color }]}
                >
                  {count > 0 ? (
                    <Text
                      style={[
                        styles.gridCount,
                        {
                          color: count / grid.max > 0.5 ? "#fff" : "#1e3a8a",
                        },
                      ]}
                    >
                      {count}
                    </Text>
                  ) : null}
                </View>
              )
            })}
          </View>
        ))}
      </View>
    </ScrollView>
  )
}

function ExercisesToWorkOn(props: {
  items: PracticeMetrics.ExerciseToWorkOn[]
}) {
  if (props.items.length === 0) {
    return (
      <Text style={styles.emptyHint}>
        Nothing stands out yet. Keep practicing!
      </Text>
    )
  }

  return (
    <View style={{ gap: 10 }}>
      {props.items.map(({ exercise, stats }) => (
        <View key={exerciseLabel(exercise)} style={styles.workOnRow}>
          <Text style={styles.workOnKey}>{exercise.key}</Text>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={styles.workOnName}>
              {getExerciseDefinitionByMode(exercise.mode).pickerLabel}
            </Text>
            <Text style={styles.workOnDetail}>
              {exercise.octaves} {exercise.octaves === 1 ? "octave" : "octaves"}{" "}
              · {stats.totalAttempts} tries
            </Text>
          </View>
        </View>
      ))}
    </View>
  )
}

function exerciseLabel(exercise: PracticeRating.Exercise) {
  return `${exercise.key} ${exercise.mode} ${exercise.startOctave} ${exercise.octaves}`
}

export default function Stats() {
  const router = useRouter()
  // `today` is captured with the data so rendering stays pure
  const [loaded, setLoaded] = useState<{
    ratings: PracticeRating.Shape[]
    today: Date
  } | null>(null)

  useEffect(() => {
    let cancelled = false

    PracticeData.listAllRatings()
      .then((ratings) => {
        if (!cancelled) {
          setLoaded({ ratings, today: new Date() })
        }
      })
      .catch((error) => {
        console.error("[stats] failed to load ratings", { error })
        if (!cancelled) {
          setLoaded({ ratings: [], today: new Date() })
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <View style={{ flex: 1, backgroundColor: PANEL }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.header}>
          <Pressable
            accessibilityLabel="Back"
            hitSlop={10}
            onPress={() => router.back()}
            style={styles.headerButton}
          >
            <Ionicons name="chevron-back" size={24} color={INK} />
          </Pressable>
          <Text style={styles.title}>Stats</Text>
        </View>

        {loaded === null ? null : loaded.ratings.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="bar-chart-outline" size={40} color={MUTED} />
            <Text style={styles.emptyHint}>
              Practice a flow and your stats will show up here.
            </Text>
          </View>
        ) : (
          <StatsContent ratings={loaded.ratings} today={loaded.today} />
        )}
      </SafeAreaView>
    </View>
  )
}

function StatsContent(props: { ratings: PracticeRating.Shape[]; today: Date }) {
  const { ratings, today } = props
  const summary = PracticeMetrics.summary(ratings, today)
  const weeks = PracticeMetrics.calendar(
    PracticeMetrics.countsByDay(ratings),
    today,
    CALENDAR_WEEKS,
  )

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.row}>
        <StatTile
          label="Day streak"
          value={String(summary.currentStreak)}
          detail={summary.currentStreak === 1 ? "day" : "days"}
        />
        <StatTile
          label="Longest streak"
          value={String(summary.longestStreak)}
          detail={summary.longestStreak === 1 ? "day" : "days"}
        />
        <StatTile
          label="This week"
          value={String(summary.ratedThisWeek)}
          detail="exercises played"
        />
        <StatTile
          label="Exercises tried"
          value={String(summary.exercisesTried)}
          detail="so far"
        />
        <StatTile
          label="Fastest tempo"
          value={summary.fastestBpm === null ? "–" : String(summary.fastestBpm)}
          detail="BPM"
        />
      </View>

      <View style={styles.row}>
        <Card label="Practice calendar" style={{ flex: 1 }}>
          <PracticeCalendar weeks={weeks} />
        </Card>
        <Card label="Needs work" style={{ width: 260 }}>
          <ExercisesToWorkOn
            items={PracticeMetrics.exercisesToWorkOn(ratings, 4)}
          />
        </Card>
      </View>

      <Card label="Keys and exercises">
        <KeyModeGrid grid={PracticeMetrics.keyModeGrid(ratings)} />
      </Card>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  headerButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 24,
    fontFamily: "Inter",
    fontWeight: "600",
    color: INK,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 12,
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  statValue: {
    fontSize: 32,
    fontWeight: "700",
    color: INK,
    fontVariant: ["tabular-nums"],
  },
  statDetail: {
    fontSize: 13,
    color: MUTED,
    marginTop: -8,
  },
  calendarMonth: {
    fontSize: 11,
    color: MUTED,
    width: 40,
  },
  gridModeLabel: {
    width: 150,
    fontSize: 13,
    color: INK,
  },
  gridKeyLabel: {
    width: GRID_CELL,
    textAlign: "center",
    fontSize: 12,
    fontWeight: "600",
    color: MUTED,
  },
  gridCell: {
    width: GRID_CELL,
    height: GRID_CELL,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  gridCount: {
    fontSize: 11,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  workOnRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  workOnKey: {
    width: 36,
    fontSize: 22,
    fontWeight: "700",
    color: INK,
  },
  workOnName: {
    fontSize: 14,
    fontWeight: "600",
    color: INK,
  },
  workOnDetail: {
    fontSize: 12,
    color: MUTED,
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  emptyHint: {
    fontSize: 14,
    color: MUTED,
  },
})
