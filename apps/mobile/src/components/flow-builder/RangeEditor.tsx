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
import { type Draft } from "./utils"

// The sliders step through natural notes; the sharp/flat buttons next to each
// slider raise or lower the selected note by a semitone.

type Accidental = -1 | 0 | 1
type RangeConfig = ReturnType<typeof getClefRangeConfig>
type Bound = { index: number; accidental: Accidental }

const NATURAL_NOTE_OFFSET: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
}

function parsePitchLabel(label: string) {
  const match = label.match(/^([A-G])([#b]?)(\d+)$/)

  if (!match) {
    return { noteName: "C", accidental: 0 as Accidental, octave: 4 }
  }

  return {
    noteName: match[1],
    accidental: (match[2] === "#"
      ? 1
      : match[2] === "b"
        ? -1
        : 0) as Accidental,
    octave: Number(match[3]),
  }
}

function pitchLabelToMidi(label: string) {
  const { noteName, accidental, octave } = parsePitchLabel(label)
  return (octave + 1) * 12 + NATURAL_NOTE_OFFSET[noteName] + accidental
}

// Natural notes from the lowest one at or above the clef's minimum to the
// highest one at or below its maximum. A flat minimum like Bb1 is reached by
// flattening the first step (B1).
function getNaturalStepsForClef(rangeConfig: RangeConfig) {
  const minMidi = pitchLabelToMidi(rangeConfig.minPitch)
  const maxMidi = pitchLabelToMidi(rangeConfig.maxPitch)
  const steps: string[] = []

  for (let octave = 0; octave <= 8; octave += 1) {
    for (const noteName of Object.keys(NATURAL_NOTE_OFFSET)) {
      const label = `${noteName}${octave}`
      const midi = pitchLabelToMidi(label)
      if (midi >= minMidi && midi <= maxMidi) {
        steps.push(label)
      }
    }
  }

  return steps
}

function toBound(label: string, steps: string[]): Bound {
  const { noteName, accidental, octave } = parsePitchLabel(label)
  return {
    index: Math.max(0, steps.indexOf(`${noteName}${octave}`)),
    accidental,
  }
}

function toLabel(bound: Bound, steps: string[]) {
  const { noteName, octave } = parsePitchLabel(steps[bound.index])
  const suffix =
    bound.accidental === 1 ? "#" : bound.accidental === -1 ? "b" : ""
  return `${noteName}${suffix}${octave}`
}

function toVexflowKey(label: string) {
  const { noteName, accidental, octave } = parsePitchLabel(label)
  const suffix = accidental === 1 ? "#" : accidental === -1 ? "b" : ""
  return `${noteName.toLowerCase()}${suffix}/${octave}`
}

function AccidentalControls({
  value,
  onChange,
}: {
  value: Accidental
  onChange: (next: Accidental) => void
}) {
  return (
    <View style={{ gap: 8 }}>
      <Pressable
        accessibilityLabel="Sharp"
        accessibilityState={{ selected: value === 1 }}
        onPress={() => onChange(value === 1 ? 0 : 1)}
        style={[styles.accidental, value === 1 && styles.accidentalActive]}
      >
        <Text
          style={[
            styles.accidentalLabel,
            value === 1 && styles.accidentalLabelActive,
          ]}
        >
          ♯
        </Text>
      </Pressable>

      <Pressable
        accessibilityLabel="Flat"
        accessibilityState={{ selected: value === -1 }}
        onPress={() => onChange(value === -1 ? 0 : -1)}
        style={[styles.accidental, value === -1 && styles.accidentalActive]}
      >
        <Text
          style={[
            styles.accidentalLabel,
            value === -1 && styles.accidentalLabelActive,
          ]}
        >
          ♭
        </Text>
      </Pressable>
    </View>
  )
}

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
  const rangeConfig = getClefRangeConfig(clef)
  const steps = useMemo(
    () => getNaturalStepsForClef(rangeConfig),
    [rangeConfig],
  )
  const low = toBound(range.low, steps)
  const high = toBound(range.high, steps)
  const minMidi = pitchLabelToMidi(rangeConfig.minPitch)
  const maxMidi = pitchLabelToMidi(rangeConfig.maxPitch)

  // Applies a change only if the result stays within the clef and the low
  // note stays below the high note
  const apply = (nextLow: Bound, nextHigh: Bound) => {
    const lowLabel = toLabel(nextLow, steps)
    const highLabel = toLabel(nextHigh, steps)
    const lowMidi = pitchLabelToMidi(lowLabel)
    const highMidi = pitchLabelToMidi(highLabel)

    if (lowMidi < minMidi || highMidi > maxMidi || lowMidi >= highMidi) {
      return
    }

    onChange({ low: lowLabel, high: highLabel })
  }

  const staffWidth = Math.max(180, Math.min(screenWidth - 340, 420))

  return (
    <View style={[sharedStyles.editorCenter, { flexDirection: "row" }]}>
      <View style={styles.side}>
        <VerticalNoteSlider
          value={low.index}
          min={0}
          max={steps.length - 1}
          upperLimit={high.index}
          onValueChange={(index) => apply({ ...low, index }, high)}
          topLabel={rangeConfig.maxPitch}
          bottomLabel={rangeConfig.minPitch}
        />
        <AccidentalControls
          value={low.accidental}
          onChange={(accidental) => apply({ ...low, accidental }, high)}
        />
      </View>

      <View style={{ alignItems: "center", gap: 12 }}>
        <RangeStaff
          clef={rangeConfig.staffClef}
          width={staffWidth}
          leftNoteKey={toVexflowKey(range.low)}
          rightNoteKey={toVexflowKey(range.high)}
        />
        <Text style={styles.readout}>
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

      <View style={styles.side}>
        <AccidentalControls
          value={high.accidental}
          onChange={(accidental) => apply(low, { ...high, accidental })}
        />
        <VerticalNoteSlider
          value={high.index}
          min={0}
          max={steps.length - 1}
          lowerLimit={low.index}
          onValueChange={(index) => apply(low, { ...high, index })}
          topLabel={rangeConfig.maxPitch}
          bottomLabel={rangeConfig.minPitch}
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  side: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 12,
  },
  accidental: {
    width: 40,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#cbd2dc",
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  accidentalActive: {
    borderColor: INK,
    backgroundColor: INK,
  },
  accidentalLabel: {
    fontFamily: "BravuraText",
    fontSize: 18,
    color: INK,
  },
  accidentalLabelActive: {
    color: "#fff",
  },
  readout: {
    fontSize: 18,
    fontWeight: "600",
    color: INK,
  },
})
