import { StyleSheet } from "react-native"

export const INK = "#202633"
export const MUTED = "#667085"
export const ACCENT = "#3B82F6"
export const PANEL = "#ebeef3"

// Styles used by more than one builder component
export const sharedStyles = StyleSheet.create({
  cardHint: {
    fontSize: 13,
    color: MUTED,
  },
  editorCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 24,
    paddingHorizontal: 16,
  },
  selectAllButton: {
    width: 150,
    height: 44,
  },
})
