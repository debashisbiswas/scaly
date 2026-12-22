import { describe, expect, it } from "vitest"

import { FlowOrder } from "@/core/flows/flowOrder"

const flows = [
  { id: "a", position: "a0" },
  { id: "b", position: "a1" },
  { id: "c", position: "a2" },
  { id: "d", position: "a3" },
]

// Applies planned changes and returns the resulting display order
function reorder(
  current: { id: string; position: string }[],
  orderedIds: string[],
) {
  const changes = FlowOrder.planReorder(current, orderedIds)
  const changed = new Map(changes.map((c) => [c.id, c.position]))
  const result = current
    .map((flow) => ({
      ...flow,
      position: changed.get(flow.id) ?? flow.position,
    }))
    .sort(FlowOrder.compare)
    .map((flow) => flow.id)

  return { changes, result }
}

describe("FlowOrder.planReorder", () => {
  it("only repositions the flow that moved", () => {
    const up = reorder(flows, ["c", "a", "b", "d"])
    expect(up.result).toEqual(["c", "a", "b", "d"])
    expect(up.changes.map((c) => c.id)).toEqual(["c"])

    const down = reorder(flows, ["b", "c", "a", "d"])
    expect(down.result).toEqual(["b", "c", "a", "d"])
    expect(down.changes.map((c) => c.id)).toEqual(["a"])

    const toEnd = reorder(flows, ["b", "c", "d", "a"])
    expect(toEnd.result).toEqual(["b", "c", "d", "a"])
    expect(toEnd.changes.map((c) => c.id)).toEqual(["a"])
  })

  it("swaps neighbours with one change", () => {
    const swap = reorder(flows, ["b", "a", "c", "d"])
    expect(swap.result).toEqual(["b", "a", "c", "d"])
    expect(swap.changes).toHaveLength(1)
  })

  it("changes nothing when the order is the same", () => {
    expect(FlowOrder.planReorder(flows, ["a", "b", "c", "d"])).toEqual([])
  })

  it("repositions everything when more than one flow moved", () => {
    const { changes, result } = reorder(flows, ["d", "c", "b", "a"])
    expect(result).toEqual(["d", "c", "b", "a"])
    expect(changes).toHaveLength(4)
  })

  it("repositions everything when neighbours share a position", () => {
    // Two devices can create flows at the same spot at the same time
    const tied = [
      { id: "a", position: "a0" },
      { id: "b", position: "a0" },
      { id: "c", position: "a1" },
    ]
    const { result } = reorder(tied, ["a", "c", "b"])
    expect(result).toEqual(["a", "c", "b"])
  })
})

describe("FlowOrder.compare", () => {
  it("sorts by position, then id", () => {
    const sorted = [
      { id: "b", position: "a0" },
      { id: "a", position: "a0" },
      { id: "c", position: "Zz" },
    ].sort(FlowOrder.compare)

    expect(sorted.map((flow) => flow.id)).toEqual(["c", "a", "b"])
  })
})

describe("FlowOrder.first", () => {
  it("sorts before every existing position", () => {
    const position = FlowOrder.first(["a1", null, "a0"])
    expect(position < "a0").toBe(true)
    expect(FlowOrder.first([])).toBe("a0")
  })
})

describe("FlowOrder.backfill", () => {
  it("follows the old order, with flows missing from it first", () => {
    const positions = FlowOrder.backfill(
      ["a", "b", "c"],
      ["gone", "c", "a"],
      null,
    )
    const order = [...positions].sort(FlowOrder.compare).map((p) => p.id)

    expect(order).toEqual(["b", "c", "a"])
  })

  it("places backfilled flows before ones that already have positions", () => {
    const positions = FlowOrder.backfill(["a", "b"], [], "a0")

    expect(positions.every((p) => p.position < "a0")).toBe(true)
  })
})

describe("FlowOrder.parseIds", () => {
  it("reads stored ids and tolerates bad data", () => {
    expect(FlowOrder.parseIds('["a","b"]')).toEqual(["a", "b"])
    expect(FlowOrder.parseIds('["a",1]')).toEqual(["a"])
    expect(FlowOrder.parseIds("not json")).toEqual([])
    expect(FlowOrder.parseIds(null)).toEqual([])
  })
})
