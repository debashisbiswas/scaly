import { useMemo } from "react"
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native"

import { getClefRangeConfig, type Clef } from "@/core/flows"
import { FlowDraft } from "@/core/flows/flow-draft"
import { formatDisplayPitchLabel } from "@/core/music/accidentals"

import RangeStaff from "@/components/RangeStaff"
import VerticalNoteSlider from "@/components/VerticalNoteSlider"

import { ACCENT, INK, sharedStyles } from "./theme"
import {
  chromaticRangeFor,
  labelToMidi,
  labelToVexflowKey,
  midiToLabel,
  type Draft,
} from "./utils"

export default function RangeEditor({
  clef,
  range,
  onChange,
}: {
  clef: Clef | null
  range: Draft["range"]
  onChange: (range: Draft["range"]) => void
}) {
  const { width: screenWidth } = useWindowDimensions()
  const config = getClefRangeConfig(clef)
  const labels = useMemo(() => chromaticRangeFor(clef), [clef])
  const indexOf = (label: string) =>
    Math.max(0, labels.indexOf(midiToLabel(labelToMidi(label))))
  const lowIndex = indexOf(range.low)
  const highIndex = indexOf(range.high)
  const staffWidth = Math.max(180, Math.min(screenWidth - 260, 420))

  return (
    <View
      style={[sharedStyles.editorCenter, { flexDirection: "row", gap: 16 }]}
    >
      <VerticalNoteSlider
        value={lowIndex}
        min={0}
        max={labels.length - 1}
        upperLimit={highIndex - 1}
        onValueChange={(index) =>
          onChange({ ...range, low: labels[Math.min(index, highIndex - 1)] })
        }
        topLabel={config.maxPitch}
        bottomLabel={config.minPitch}
      />
      <View style={{ alignItems: "center", gap: 8 }}>
        <RangeStaff
          clef={config.staffClef}
          width={staffWidth}
          leftNoteKey={labelToVexflowKey(range.low)}
          rightNoteKey={labelToVexflowKey(range.high)}
        />
        <Text style={styles.rangeReadout}>
          {formatDisplayPitchLabel(range.low)} –{" "}
          {formatDisplayPitchLabel(range.high)}
        </Text>
        <Pressable
          onPress={() =>
            onChange(FlowDraft.getInitialRange(clef ?? "Treble Clef"))
          }
        >
          <Text style={{ color: ACCENT, fontWeight: "600" }}>
            Reset to default
          </Text>
        </Pressable>
      </View>
      <VerticalNoteSlider
        value={highIndex}
        min={0}
        max={labels.length - 1}
        lowerLimit={lowIndex + 1}
        onValueChange={(index) =>
          onChange({ ...range, high: labels[Math.max(index, lowIndex + 1)] })
        }
        topLabel={config.maxPitch}
        bottomLabel={config.minPitch}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  rangeReadout: {
    fontSize: 18,
    fontWeight: "600",
    color: INK,
  },
})
