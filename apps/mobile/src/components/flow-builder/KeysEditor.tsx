import { StyleSheet, View } from "react-native"

import {
  FLAT_KEY_SIGNATURE_OPTIONS,
  SHARP_KEY_SIGNATURE_OPTIONS,
  type KeySignature,
} from "@/core/flows"
import { formatDisplayPitchLabel } from "@/core/music/accidentals"

import SelectableButton from "@/components/SelectableButton"

import { sharedStyles } from "./theme"
import { ALL_KEYS, toggleIn } from "./utils"

export default function KeysEditor({
  keys,
  onChange,
}: {
  keys: KeySignature[]
  onChange: (keys: KeySignature[]) => void
}) {
  const allSelected = ALL_KEYS.every((key) => keys.includes(key))
  const keyButton = (key: KeySignature) => (
    <SelectableButton
      key={key}
      label={formatDisplayPitchLabel(key)}
      selected={keys.includes(key)}
      onPress={() => onChange(toggleIn(keys, key))}
      style={styles.keyButton}
    />
  )

  return (
    <View style={sharedStyles.editorCenter}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 24 }}>
        {keyButton("C")}
        <View style={{ gap: 14 }}>
          <View style={{ flexDirection: "row", gap: 24 }}>
            {SHARP_KEY_SIGNATURE_OPTIONS.map(keyButton)}
          </View>
          <View style={{ flexDirection: "row", gap: 24 }}>
            {FLAT_KEY_SIGNATURE_OPTIONS.map(keyButton)}
          </View>
        </View>
        {keyButton("F#/Gb")}
      </View>
      <SelectableButton
        label="Select All"
        selected={allSelected}
        onPress={() => onChange(allSelected ? [] : [...ALL_KEYS])}
        style={sharedStyles.selectAllButton}
        labelStyle={{ fontSize: 16 }}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  keyButton: {
    width: 65,
    height: 50,
  },
})
