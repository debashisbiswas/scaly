import { StyleSheet, Text, View } from "react-native"

import { type KeySignature } from "@/core/flows"
import { formatDisplayPitchLabel } from "@/core/music/accidentals"

import { ACCENT, sharedStyles } from "./theme"
import { ALL_KEYS, ORDERED_KEYS } from "./utils"

// Circle-of-fifths order, six keys per line
const KEY_ROWS = [ORDERED_KEYS.slice(0, 6), ORDERED_KEYS.slice(6)]

export default function KeysSummary({ keys }: { keys: KeySignature[] }) {
  return (
    <View style={{ gap: 8 }}>
      {KEY_ROWS.map((row, index) => (
        <View key={index} style={styles.keyDots}>
          {row.map((key) => {
            const selected = keys.includes(key)
            return (
              <View
                key={key}
                style={[styles.keyDot, selected && styles.keyDotSelected]}
              >
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[
                    styles.keyDotLabel,
                    selected && styles.keyDotLabelSelected,
                  ]}
                >
                  {formatDisplayPitchLabel(key)}
                </Text>
              </View>
            )
          })}
        </View>
      ))}
      <Text style={sharedStyles.cardHint}>
        {keys.length === 0
          ? "Tap to choose keys"
          : keys.length === ALL_KEYS.length
            ? "All 12 keys"
            : `${keys.length} of 12 keys`}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  keyDots: {
    flexDirection: "row",
    gap: 6,
  },
  keyDot: {
    flex: 1,
    minWidth: 0,
    maxWidth: 44,
    height: 28,
    borderRadius: 8,
    backgroundColor: "#eef1f5",
    alignItems: "center",
    justifyContent: "center",
  },
  keyDotSelected: {
    backgroundColor: ACCENT,
  },
  keyDotLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#9aa3b2",
  },
  keyDotLabelSelected: {
    color: "#fff",
  },
})
