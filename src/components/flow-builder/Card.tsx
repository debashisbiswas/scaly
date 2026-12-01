import { ReactNode } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import Ionicons from "@expo/vector-icons/Ionicons"

import { MUTED } from "./theme"

export default function Card({
  label,
  onPress,
  children,
  style,
  compact = false,
}: {
  label: string
  onPress?: () => void
  children: ReactNode
  style?: object
  // Single-line layout: label on the left, value and chevron on the right
  compact?: boolean
}) {
  if (compact) {
    return (
      <Pressable
        disabled={!onPress}
        onPress={onPress}
        style={({ pressed }) => [
          styles.card,
          styles.cardCompact,
          style,
          pressed && onPress ? { opacity: 0.7 } : null,
        ]}
      >
        <Text style={styles.cardLabel}>{label}</Text>
        <View style={styles.cardCompactValue}>
          {children}
          {onPress ? (
            <Ionicons name="chevron-forward" size={14} color={MUTED} />
          ) : null}
        </View>
      </Pressable>
    )
  }

  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        style,
        pressed && onPress ? { opacity: 0.7 } : null,
      ]}
    >
      <View style={styles.cardHeader}>
        <Text style={styles.cardLabel}>{label}</Text>
        {onPress ? (
          <Ionicons name="chevron-forward" size={14} color={MUTED} />
        ) : null}
      </View>
      {children}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
  cardCompact: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
  },
  cardCompactValue: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardLabel: {
    fontSize: 12,
    color: MUTED,
  },
})
