import { useLocalSearchParams, usePreventRemove, useRouter } from "expo-router"
import { ComponentRef, useLayoutEffect, useRef, useState } from "react"
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native"
import Ionicons from "@expo/vector-icons/Ionicons"
import { SymbolView } from "expo-symbols"
import { Host, Picker } from "@expo/ui"
import { SafeAreaView } from "react-native-safe-area-context"

import { getFlowCreationErrorMessage, type Clef } from "@/core/flows"
import { FlowDraft } from "@/core/flows/flow-draft"
import { formatDisplayPitchLabel } from "@/core/music/accidentals"
import { useFlowStore } from "@/providers/FlowStoreProvider"

import Card from "@/components/flow-builder/Card"
import EditorSheet from "@/components/flow-builder/EditorSheet"
import ExercisesEditor from "@/components/flow-builder/ExercisesEditor"
import ExercisesSummary from "@/components/flow-builder/ExercisesSummary"
import KeysEditor from "@/components/flow-builder/KeysEditor"
import KeysSummary from "@/components/flow-builder/KeysSummary"
import RangeEditor from "@/components/flow-builder/RangeEditor"
import TempoInline from "@/components/flow-builder/TempoInline"
import { ACCENT, INK, MUTED, PANEL } from "@/components/flow-builder/theme"
import { CLEF_OPTIONS, isSameDraft } from "@/components/flow-builder/utils"

type Editor = "keys" | "range" | "exercises" | null

const NAME_HINT = "#a3acb9"

export default function FlowBuilder() {
  const router = useRouter()
  const { flowId } = useLocalSearchParams<{ flowId?: string }>()
  const {
    draft: storeDraft,
    updateDraft: update,
    resetDraft,
    startEditingFlow,
    getFlowById,
    saveFlow,
  } = useFlowStore()
  // Resolved once on mount; getFlowById changes whenever the flow list
  // reloads (e.g. right after saving), which must not restart the edit
  const [editingFlow] = useState(() =>
    flowId ? getFlowById(flowId) : undefined,
  )
  const isEditing = editingFlow !== undefined
  const [name, setName] = useState(editingFlow?.name ?? "")
  const [editor, setEditor] = useState<Editor>(null)
  const nameInputRef = useRef<ComponentRef<typeof TextInput>>(null)
  const [isNameFocused, setIsNameFocused] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  // Saving clears the store's draft as soon as it's done; keep showing
  // what was submitted so the values don't visibly reset while navigating back
  const [submittedDraft, setSubmittedDraft] = useState<FlowDraft.Shape | null>(
    null,
  )
  const draft = submittedDraft ?? storeDraft

  // Load the flow being edited, or start from a fresh draft so nothing left
  // over from the wizard or an abandoned edit shows up. Setting the clef
  // through the store restores the last range used with it. Layout effect so
  // the stale draft never paints.
  useLayoutEffect(() => {
    if (editingFlow) {
      startEditingFlow(editingFlow)
      return
    }
    resetDraft()
    update({ clef: "Treble Clef" })
  }, [editingFlow, resetDraft, startEditingFlow, update])

  const [isDiscarding, setIsDiscarding] = useState(false)
  const hasChanges =
    editingFlow !== undefined &&
    (name.trim() !== editingFlow.name ||
      !isSameDraft(draft, editingFlow.config))

  // Covers the back button and the swipe-back gesture. Off while saving, so
  // navigating back after a successful save isn't blocked.
  usePreventRemove(hasChanges && !isCreating && !isDiscarding, ({ repeat }) => {
    Alert.alert("Discard changes?", "Your edits to this flow won’t be saved.", [
      { text: "Keep Editing", style: "cancel" },
      {
        text: "Discard",
        style: "destructive",
        onPress: () => {
          setIsDiscarding(true)
          repeat()
        },
      },
    ])
  })

  const errors = FlowDraft.validate(draft)
  const canCreate = errors.length === 0 && name.trim().length > 0 && !isCreating
  const clef = draft.clef

  const handleCreate = async () => {
    if (!canCreate) return
    setIsCreating(true)
    setSubmittedDraft(storeDraft)

    // saveFlow updates the flow being edited, or creates one when there is none
    const result = await saveFlow(name).catch((error) => {
      console.error("[flow builder] failed to save flow:", error)
      return null
    })

    if (!result?.ok) {
      setSubmittedDraft(null)
      setIsCreating(false)
      Alert.alert(
        isEditing ? "Unable to save flow" : "Unable to create flow",
        result
          ? getFlowCreationErrorMessage(result.errors, name)
          : isEditing
            ? "Unable to save flow."
            : "Unable to create flow.",
      )
      return
    }

    // Stay in the creating state; the screen is on its way out
    router.back()
  }

  return (
    <View style={{ flex: 1, backgroundColor: PANEL }}>
      <SafeAreaView
        edges={["top", "left", "right", "bottom"]}
        style={{ flex: 1 }}
      >
        <View style={styles.header}>
          {/* While editing, leaving with changes asks to discard them */}
          <Pressable
            accessibilityLabel="Back"
            hitSlop={10}
            onPress={() => router.back()}
            style={styles.headerButton}
          >
            <Ionicons name="chevron-back" size={24} color={INK} />
          </Pressable>

          <View style={styles.nameRow}>
            <TextInput
              ref={nameInputRef}
              value={name}
              onChangeText={setName}
              onFocus={() => setIsNameFocused(true)}
              onBlur={() => setIsNameFocused(false)}
              placeholder="Untitled Flow"
              placeholderTextColor={NAME_HINT}
              style={styles.nameInput}
              autoCorrect={false}
              returnKeyType="done"
            />
            {/* Hints that the name is editable; the cursor does that while typing */}
            {!isNameFocused ? (
              <Pressable
                accessibilityLabel="Rename flow"
                hitSlop={10}
                onPress={() => nameInputRef.current?.focus()}
              >
                <SymbolView
                  name={{ ios: "pencil" }}
                  fallback={
                    <Ionicons name="pencil" color={NAME_HINT} size={18} />
                  }
                  size={18}
                  tintColor={NAME_HINT}
                  weight="semibold"
                />
              </Pressable>
            ) : null}
          </View>

          {!canCreate && !isCreating ? (
            <Text style={styles.missingHint}>
              {getFlowCreationErrorMessage(errors, name)}
            </Text>
          ) : null}

          <Pressable
            accessibilityLabel={isEditing ? "Save flow" : "Create flow"}
            disabled={!canCreate}
            onPress={handleCreate}
            style={({ pressed }) => [
              styles.createButton,
              !canCreate && { opacity: 0.35 },
              pressed && { opacity: 0.7 },
            ]}
          >
            <Text style={styles.createLabel}>
              {isEditing ? "Save" : "Create"}
            </Text>
          </Pressable>
        </View>

        <View style={styles.content}>
          <View style={styles.row}>
            <View style={styles.wideColumn}>
              <Card
                label="Keys"
                onPress={() => setEditor("keys")}
                style={{ flex: 1 }}
              >
                <KeysSummary keys={draft.keys} />
              </Card>
            </View>

            <View style={styles.narrowColumn}>
              <View style={[styles.stackHalf, styles.stackTop]}>
                <Card label="Clef" compact style={{ flex: 1 }}>
                  <Host matchContents>
                    <Picker
                      accessibilityLabel="Clef"
                      selectedValue={clef ?? CLEF_OPTIONS[0]}
                      onValueChange={(nextClef) => {
                        if (nextClef === clef) return
                        // Without a range, the store restores the last one
                        // used with this clef, or falls back to its default
                        update({ clef: nextClef as Clef })
                      }}
                    >
                      {CLEF_OPTIONS.map((option) => (
                        <Picker.Item
                          key={option}
                          label={option}
                          value={option}
                        />
                      ))}
                    </Picker>
                  </Host>
                </Card>
              </View>

              <View style={[styles.stackHalf, styles.stackBottom]}>
                <Card
                  label="Range"
                  compact
                  onPress={() => setEditor("range")}
                  style={{ flex: 1 }}
                >
                  <Text style={styles.cardValue}>
                    {formatDisplayPitchLabel(draft.range.low)}
                    {" - "}
                    {formatDisplayPitchLabel(draft.range.high)}
                  </Text>
                </Card>
              </View>
            </View>
          </View>

          <View style={styles.row}>
            <View style={styles.wideColumn}>
              <Card
                label="Exercises"
                onPress={() => setEditor("exercises")}
                style={{ flex: 1 }}
              >
                <ExercisesSummary modes={draft.modes} />
              </Card>
            </View>

            <View style={styles.narrowColumn}>
              <Card label="Tempo" style={{ flex: 1 }}>
                <View style={{ flex: 1, justifyContent: "center" }}>
                  <TempoInline
                    tempo={draft.tempo}
                    onChange={(tempo) => update({ tempo })}
                  />
                </View>
              </Card>
            </View>
          </View>
        </View>
      </SafeAreaView>

      <EditorSheet
        visible={editor === "keys"}
        title="Keys"
        onClose={() => setEditor(null)}
      >
        <KeysEditor keys={draft.keys} onChange={(keys) => update({ keys })} />
      </EditorSheet>

      <EditorSheet
        visible={editor === "exercises"}
        title="Exercises"
        onClose={() => setEditor(null)}
      >
        <ExercisesEditor
          modes={draft.modes}
          onChange={(modes) => update({ modes })}
        />
      </EditorSheet>

      <EditorSheet
        visible={editor === "range"}
        title="Range"
        onClose={() => setEditor(null)}
      >
        <RangeEditor
          clef={clef}
          range={draft.range}
          onChange={(range) => update({ range })}
        />
      </EditorSheet>
    </View>
  )
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  headerButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  nameRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  // Sized to its text rather than filling the row, so the pencil sits right
  // after the name
  nameInput: {
    flexShrink: 1,
    fontSize: 24,
    fontFamily: "Inter",
    fontWeight: "600",
    color: INK,
    paddingVertical: 6,
  },
  createButton: {
    backgroundColor: ACCENT,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  missingHint: {
    fontSize: 13,
    color: MUTED,
  },
  createLabel: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 15,
  },
  // Fills the screen below the header; the two rows split the height evenly
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
    gap: 12,
  },
  row: {
    flex: 1,
    flexDirection: "row",
    gap: 12,
  },
  // Unpadded column wrappers: a card's padding would count toward its flex
  // basis and skew the split, so the columns wouldn't line up across rows
  wideColumn: {
    flex: 1.6,
  },
  narrowColumn: {
    flex: 1.4,
  },
  // Clef and Range halves are absolutely positioned so their content can't
  // stretch the row; they always split its height evenly.
  stackHalf: {
    position: "absolute",
    left: 0,
    right: 0,
  },
  stackTop: {
    top: 0,
    bottom: "50%",
    paddingBottom: 6,
  },
  stackBottom: {
    top: "50%",
    bottom: 0,
    paddingTop: 6,
  },
  cardValue: {
    fontSize: 17,
    fontWeight: "600",
    color: INK,
  },
})
