import {
  CLEF_RANGE_CONFIG,
  FLAT_KEY_SIGNATURE_OPTIONS,
  SHARP_KEY_SIGNATURE_OPTIONS,
  getClefRangeConfig,
  type Clef,
  type KeySignature,
} from "@/core/flows"
import { FlowDraft } from "@/core/flows/flow-draft"
import { Pitch } from "@/core/flows/pitch"

export type Draft = FlowDraft.Shape

export const ALL_KEYS: KeySignature[] = [
  "C",
  ...SHARP_KEY_SIGNATURE_OPTIONS,
  "F#/Gb",
  ...FLAT_KEY_SIGNATURE_OPTIONS,
]

export const ORDERED_KEYS: KeySignature[] = [
  "C",
  "G",
  "D",
  "A",
  "E",
  "B",
  "F#/Gb",
  "F",
  "Bb",
  "Eb",
  "Ab",
  "Db",
]

export const CLEF_OPTIONS = Object.keys(CLEF_RANGE_CONFIG) as Clef[]

const CHROMATIC_NAMES = [
  "C",
  "Db",
  "D",
  "Eb",
  "E",
  "F",
  "Gb",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
]

export function labelToMidi(label: string) {
  const pitch = Pitch.fromLabel(label)
  return pitch ? Pitch.midi(pitch) : 0
}

export function midiToLabel(midi: number) {
  return `${CHROMATIC_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`
}

export function labelToVexflowKey(label: string) {
  const match = label.match(/^([A-G])([#b]?)(\d+)$/)
  if (!match) return "c/4"
  return `${match[1].toLowerCase()}${match[2]}/${match[3]}`
}

export function chromaticRangeFor(clef: Clef | null) {
  const config = getClefRangeConfig(clef)
  const labels: string[] = []
  for (
    let midi = labelToMidi(config.minPitch);
    midi <= labelToMidi(config.maxPitch);
    midi += 1
  ) {
    labels.push(midiToLabel(midi))
  }
  return labels
}

// Order-insensitive, since toggling a key off and on again moves it to the end
export function isSameDraft(a: Draft, b: Draft) {
  const canonical = (draft: Draft) =>
    JSON.stringify({
      ...draft,
      keys: [...new Set(draft.keys)].sort(),
      modes: [...new Set(draft.modes)].sort(),
    })
  return canonical(a) === canonical(b)
}

export function toggleIn<T>(list: readonly T[], value: T) {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value]
}
