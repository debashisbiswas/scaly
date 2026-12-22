import { generateKeyBetween, generateNKeysBetween } from "fractional-indexing"

type Positioned = { id: string; position: string }

// Flows are ordered by a fractional index ("position"): a string key that
// sorts between its neighbours, so moving a flow only changes that flow.
export namespace FlowOrder {
  // Plain code-unit comparison, matching SQLite's default BINARY collation
  export function compare(a: Positioned, b: Positioned) {
    if (a.position !== b.position) {
      return a.position < b.position ? -1 : 1
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
  }

  // A position that sorts before every existing one, for a new flow
  export function first(existing: (string | null)[]) {
    const positions = existing.filter((p): p is string => p !== null).sort()
    return generateKeyBetween(null, positions.at(0) ?? null)
  }

  // The position changes that turn `current` (in display order) into
  // `orderedIds`. A drag moves one flow, so that's normally one change; if
  // the orders differ some other way, or neighbours share a position, every
  // flow is given a fresh position instead.
  export function planReorder(
    current: Positioned[],
    orderedIds: string[],
  ): Positioned[] {
    const currentIds = current.map((flow) => flow.id)

    if (sameIds(currentIds, orderedIds)) {
      return []
    }

    const positionById = new Map(
      current.map((flow) => [flow.id, flow.position]),
    )
    const movedId = findSingleMove(currentIds, orderedIds)

    if (movedId !== null) {
      const index = orderedIds.indexOf(movedId)
      const before = positionById.get(orderedIds[index - 1]) ?? null
      const after = positionById.get(orderedIds[index + 1]) ?? null

      if (before === null || after === null || before < after) {
        return [{ id: movedId, position: generateKeyBetween(before, after) }]
      }
    }

    const keys = generateNKeysBetween(null, null, orderedIds.length)
    return orderedIds.map((id, index) => ({ id, position: keys[index] }))
  }

  // The flow whose removal makes both orders identical, if there is one
  function findSingleMove(currentIds: string[], orderedIds: string[]) {
    if (currentIds.length !== orderedIds.length) {
      return null
    }

    let start = 0
    while (currentIds[start] === orderedIds[start]) start++

    const candidates = [orderedIds[start], currentIds[start]]

    return (
      candidates.find((id) =>
        sameIds(
          currentIds.filter((other) => other !== id),
          orderedIds.filter((other) => other !== id),
        ),
      ) ?? null
    )
  }

  function sameIds(a: string[], b: string[]) {
    return a.length === b.length && a.every((id, index) => id === b[index])
  }

  // Positions for flows created before positions existed, following the old
  // stored order: flows missing from it first (as it showed them), then the
  // stored order. Placed before any flow that already has a position.
  export function backfill(
    unpositionedIds: string[],
    storedOrder: string[],
    firstExisting: string | null,
  ): Positioned[] {
    const unpositioned = new Set(unpositionedIds)
    const ordered = storedOrder.filter((id) => unpositioned.has(id))
    const inOrder = new Set(ordered)
    const ids = [
      ...unpositionedIds.filter((id) => !inOrder.has(id)),
      ...ordered,
    ]
    const keys = generateNKeysBetween(null, firstExisting, ids.length)

    return ids.map((id, index) => ({ id, position: keys[index] }))
  }

  export function parseIds(raw: string | null): string[] {
    if (!raw) {
      return []
    }

    try {
      const parsed: unknown = JSON.parse(raw)
      return Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === "string")
        : []
    } catch {
      // A corrupt preference should not prevent the flow library from loading.
      return []
    }
  }
}
