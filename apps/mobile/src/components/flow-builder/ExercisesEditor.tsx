import { StyleSheet, View } from "react-native"

import {
  EXERCISE_CATALOG,
  MODE_OPTIONS,
  type ExerciseSelection,
} from "@/core/flows"

import SelectableButton from "@/components/SelectableButton"

import { sharedStyles } from "./theme"
import { toggleIn } from "./utils"

export default function ExercisesEditor({
  modes,
  onChange,
}: {
  modes: ExerciseSelection[]
  onChange: (modes: ExerciseSelection[]) => void
}) {
  const allSelected = MODE_OPTIONS.every((mode) => modes.includes(mode))

  return (
    <View style={sharedStyles.editorCenter}>
      <View style={styles.exerciseWrap}>
        {EXERCISE_CATALOG.map((exercise) => (
          <SelectableButton
            key={exercise.selection}
            label={exercise.pickerLabel}
            selected={modes.includes(exercise.selection)}
            onPress={() => onChange(toggleIn(modes, exercise.selection))}
            style={styles.exerciseButton}
            labelStyle={{ fontSize: 16, textAlign: "center" }}
          />
        ))}
      </View>
      <SelectableButton
        label="Select All"
        selected={allSelected}
        onPress={() => onChange(allSelected ? [] : [...MODE_OPTIONS])}
        style={sharedStyles.selectAllButton}
        labelStyle={{ fontSize: 16 }}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  exerciseWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 12,
    maxWidth: 660,
  },
  exerciseButton: {
    width: 150,
    height: 56,
  },
})
