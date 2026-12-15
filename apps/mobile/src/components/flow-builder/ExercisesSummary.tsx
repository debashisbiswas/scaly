import { StyleSheet, Text, View } from "react-native"

import { EXERCISE_CATALOG, type ExerciseSelection } from "@/core/flows"

import { INK, MUTED, sharedStyles } from "./theme"

export default function ExercisesSummary({
  modes,
}: {
  modes: ExerciseSelection[]
}) {
  if (modes.length === 0) {
    return <Text style={sharedStyles.cardHint}>Tap to choose exercises</Text>
  }

  const limit = 4
  const shown = EXERCISE_CATALOG.filter((exercise) =>
    modes.includes(exercise.selection),
  ).slice(0, limit)

  return (
    <View style={styles.chipWrap}>
      {shown.map((exercise) => (
        <View key={exercise.selection} style={styles.chip}>
          <Text style={styles.chipLabel}>{exercise.pickerLabel}</Text>
        </View>
      ))}
      {modes.length > limit ? (
        <View style={[styles.chip, { backgroundColor: "transparent" }]}>
          <Text style={[styles.chipLabel, { color: MUTED }]}>
            +{modes.length - limit} more
          </Text>
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  chip: {
    backgroundColor: "#eef1f5",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: INK,
  },
})
