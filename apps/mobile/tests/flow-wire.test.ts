import { describe, expect, it } from "vitest"

import { FlowWire } from "@/sync/flowWire"

const row = {
  id: "flow-1",
  name: "Scales",
  configJson: '{"keys":["C"]}',
  position: "a0",
  createdAt: new Date("2026-12-20T10:00:00.000Z"),
  updatedAt: new Date("2026-12-21T10:00:00.000Z"),
  userId: "user-1",
  deletedAt: null,
  syncedAt: null,
}

describe("FlowWire", () => {
  it("round-trips a flow, leaving local bookkeeping off the wire", () => {
    const wire = FlowWire.fromRow(row)
    const syncedAt = new Date("2026-12-22T10:00:00.000Z")

    expect(wire).not.toHaveProperty("userId")
    expect(wire).not.toHaveProperty("syncedAt")
    expect(FlowWire.toRow(wire, "user-1", syncedAt)).toEqual({
      ...row,
      syncedAt,
    })
  })

  it("carries deletions", () => {
    const deletedAt = new Date("2026-12-22T10:00:00.000Z")
    const wire = FlowWire.fromRow({ ...row, deletedAt })

    expect(wire.deletedAt).toBe(deletedAt.toISOString())
    expect(FlowWire.toRow(wire, "user-1", deletedAt).deletedAt).toEqual(
      deletedAt,
    )
  })

  it("refuses to send a flow without a position", () => {
    expect(() => FlowWire.fromRow({ ...row, position: null })).toThrow()
  })

  it("recognizes a pulled flow that matches the local one", () => {
    const synced = { ...row, syncedAt: new Date() }
    const remote = FlowWire.fromRow(synced)

    expect(FlowWire.matches(synced, remote)).toBe(true)
    expect(FlowWire.matches(synced, { ...remote, position: "a1" })).toBe(false)
    // Unpushed local changes never count as matching
    expect(FlowWire.matches(row, remote)).toBe(false)
  })

  describe("shouldTakeRemote", () => {
    const remote = FlowWire.fromRow(row)

    it("takes flows this device doesn't have, or hasn't changed", () => {
      expect(FlowWire.shouldTakeRemote(undefined, remote)).toBe(true)
      expect(
        FlowWire.shouldTakeRemote(
          { updatedAt: new Date("2026-12-23T00:00:00Z"), syncedAt: new Date() },
          remote,
        ),
      ).toBe(true)
    })

    it("keeps an unpushed local change unless the remote one is newer", () => {
      expect(
        FlowWire.shouldTakeRemote(
          { updatedAt: new Date("2026-12-22T00:00:00Z"), syncedAt: null },
          remote,
        ),
      ).toBe(false)
      expect(
        FlowWire.shouldTakeRemote(
          { updatedAt: new Date("2026-12-20T00:00:00Z"), syncedAt: null },
          remote,
        ),
      ).toBe(true)
    })
  })
})
