import { randomUUID } from "node:crypto"
import { inArray } from "drizzle-orm"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { app } from "../app"
import { db } from "../db"
import { user } from "../db/schema"
import {
  parseFlowsPush,
  pullFlows,
  pushFlows,
  type WireFlow,
} from "./flows"

function wireFlow(overrides: Partial<WireFlow> = {}): WireFlow {
  return {
    id: randomUUID(),
    name: "Scales",
    configJson: '{"keys":["C"]}',
    position: "a0",
    createdAt: "2026-12-20T10:00:00.000Z",
    updatedAt: "2026-12-20T10:00:00.000Z",
    deletedAt: null,
    ...overrides,
  }
}

describe("parseFlowsPush", () => {
  it("accepts well-formed flows, including tombstones", () => {
    const flows = [
      wireFlow(),
      wireFlow({ deletedAt: "2026-12-21T10:00:00.000Z" }),
    ]

    expect(parseFlowsPush({ flows })).toEqual(flows)
  })

  it("rejects malformed bodies", () => {
    expect(parseFlowsPush(null)).toBeNull()
    expect(parseFlowsPush({ flows: [wireFlow({ name: "" })] })).toBeNull()
    expect(parseFlowsPush({ flows: [wireFlow({ position: "" })] })).toBeNull()
    expect(
      parseFlowsPush({ flows: [wireFlow({ updatedAt: "later" })] }),
    ).toBeNull()
  })

  it("rejects the same flow twice in one push", () => {
    const flow = wireFlow()

    expect(parseFlowsPush({ flows: [flow, flow] })).toBeNull()
  })
})

describe("/sync/flows", () => {
  it("requires a session", async () => {
    expect((await app.request("/sync/flows")).status).toBe(401)
  })
})

// Needs a database; run with DATABASE_URL set (e.g. the local compose one).
describe.skipIf(!process.env.DATABASE_URL)("flow push and pull", () => {
  const alice = `test_${randomUUID()}`

  beforeAll(async () => {
    await db
      .insert(user)
      .values({ id: alice, name: alice, email: `${alice}@example.com` })
  })

  afterAll(async () => {
    // Cascades to their flows and order
    await db.delete(user).where(inArray(user.id, [alice]))
  })

  it("keeps the newest version of each flow", async () => {
    const original = wireFlow()
    const edited = {
      ...original,
      name: "Edited",
      updatedAt: "2026-12-21T10:00:00.000Z",
    }
    const stale = {
      ...original,
      name: "Stale",
      updatedAt: "2026-12-20T12:00:00.000Z",
    }

    await pushFlows(alice, [original])
    const first = await pullFlows(alice, 0)
    expect(first.flows).toContainEqual(original)

    await pushFlows(alice, [edited])
    await pushFlows(alice, [stale])

    // Only the change since the last pull comes back, at its newest
    const second = await pullFlows(alice, first.cursor)
    expect(second.flows).toEqual([edited])

    // An ignored push doesn't move the cursor
    const third = await pullFlows(alice, second.cursor)
    expect(third.flows).toEqual([])
  })

  it("carries a move as a change to the moved flow", async () => {
    const flow = wireFlow({ position: "a0" })
    await pushFlows(alice, [flow])
    const before = await pullFlows(alice, 0)

    const moved = {
      ...flow,
      position: "Zz",
      updatedAt: "2026-12-22T09:00:00.000Z",
    }
    await pushFlows(alice, [moved])

    expect((await pullFlows(alice, before.cursor)).flows).toEqual([moved])
  })

  it("syncs deletions as tombstones", async () => {
    const flow = wireFlow()
    await pushFlows(alice, [flow])
    const before = await pullFlows(alice, 0)

    const deleted = {
      ...flow,
      updatedAt: "2026-12-22T10:00:00.000Z",
      deletedAt: "2026-12-22T10:00:00.000Z",
    }
    await pushFlows(alice, [deleted])

    expect((await pullFlows(alice, before.cursor)).flows).toEqual([deleted])
  })
})
