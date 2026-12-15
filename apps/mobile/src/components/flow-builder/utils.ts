import {
  CLEF_RANGE_CONFIG,
  FLAT_KEY_SIGNATURE_OPTIONS,
  SHARP_KEY_SIGNATURE_OPTIONS,
  type Clef,
  type KeySignature,
} from "@/core/flows"
import { FlowDraft } from "@/core/flows/flow-draft"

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
