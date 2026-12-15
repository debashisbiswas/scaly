import { ReactNode, useEffect, useRef } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import {
  BottomSheetModal,
  BottomSheetView,
} from "@expo/ui/community/bottom-sheet"

import { ACCENT, INK } from "./theme"

export default function EditorSheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const sheetRef = useRef<BottomSheetModal>(null)

  useEffect(() => {
    if (visible) {
      sheetRef.current?.present()
    } else {
      sheetRef.current?.dismiss()
    }
  }, [visible])

  return (
    <BottomSheetModal
      ref={sheetRef}
      snapPoints={["100%"]}
      enableDynamicSizing={false}
      enablePanDownToClose
      onDismiss={onClose}
    >
      <BottomSheetView style={{ flex: 1 }}>
        <View style={styles.sheetHeader}>
          <View style={{ width: 60 }} />
          <Text style={styles.sheetTitle}>{title}</Text>
          <Pressable onPress={onClose} hitSlop={10} style={{ width: 60 }}>
            <Text style={styles.sheetDone}>Done</Text>
          </Pressable>
        </View>
        <View style={{ flex: 1 }}>{children}</View>
      </BottomSheetView>
    </BottomSheetModal>
  )
}

const styles = StyleSheet.create({
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#d5dae1",
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: "600",
    color: INK,
  },
  sheetDone: {
    fontSize: 17,
    fontWeight: "600",
    color: ACCENT,
    textAlign: "right",
  },
})
