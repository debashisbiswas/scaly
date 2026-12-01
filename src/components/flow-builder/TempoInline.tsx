import { StyleSheet, Text, View } from "react-native"
import { SegmentedControl } from "@expo/ui/community/segmented-control"
import { Slider } from "@miblanchard/react-native-slider"

import { MAX_BPM, MIN_BPM } from "@/core/flows"

import { INK, MUTED } from "./theme"
import { type Draft } from "./utils"

export default function TempoInline({
  tempo,
  onChange,
}: {
  tempo: Draft["tempo"]
  onChange: (tempo: Draft["tempo"]) => void
}) {
  const values =
    tempo.kind === "single" ? [tempo.bpm] : [tempo.minBpm, tempo.maxBpm]

  return (
    <View style={{ gap: 6 }}>
      <View style={styles.tempoTopRow}>
        <Text style={styles.tempoValue}>
          {tempo.kind === "single"
            ? tempo.bpm
            : `${tempo.minBpm}–${tempo.maxBpm}`}
          <Text style={styles.tempoUnit}> BPM</Text>
        </Text>
        <SegmentedControl
          values={["Single", "Range"]}
          selectedIndex={tempo.kind === "single" ? 0 : 1}
          style={{ width: 150 }}
          onChange={({ nativeEvent }) => {
            const kind =
              nativeEvent.selectedSegmentIndex === 0 ? "single" : "range"
            if (kind === tempo.kind) return
            if (kind === "range" && tempo.kind === "single") {
              onChange({
                kind: "range",
                minBpm: Math.max(MIN_BPM, tempo.bpm - 10),
                maxBpm: Math.min(MAX_BPM, tempo.bpm + 10),
              })
            } else if (tempo.kind === "range") {
              onChange({
                kind: "single",
                bpm: Math.round((tempo.minBpm + tempo.maxBpm) / 2),
              })
            }
          }}
        />
      </View>
      <Slider
        value={values}
        minimumValue={MIN_BPM}
        maximumValue={MAX_BPM}
        step={1}
        onValueChange={(next) => {
          const [a, b] = Array.isArray(next) ? next : [next]
          if (tempo.kind === "single") {
            onChange({ kind: "single", bpm: Math.round(a) })
          } else {
            onChange({
              kind: "range",
              minBpm: Math.round(Math.min(a, b ?? a)),
              maxBpm: Math.round(Math.max(a, b ?? a)),
            })
          }
        }}
        minimumTrackTintColor={INK}
        maximumTrackTintColor="#cbd2dc"
        trackStyle={{ height: 6, borderRadius: 999 }}
        thumbStyle={{
          width: 20,
          height: 20,
          borderRadius: 10,
          backgroundColor: INK,
        }}
        containerStyle={{ height: 32 }}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  tempoTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  tempoValue: {
    fontSize: 24,
    fontWeight: "600",
    color: INK,
  },
  tempoUnit: {
    fontSize: 14,
    color: MUTED,
  },
})
