import { Hono } from "hono"
import { validator } from "hono/validator"
import { requireSession } from "../auth"
import { parseFlowsPush, pullFlows, pushFlows } from "./flows"
import { parseRatingsPush, pullRatings, pushRatings } from "./ratings"

export type { WireFlow } from "./flows"
export type { WireRating } from "./ratings"

const cursorQuery = validator("query", (value, c) => {
  const after = Number(value.after ?? 0)

  if (!Number.isSafeInteger(after) || after < 0) {
    return c.json({ error: "invalid cursor" }, 400)
  }

  return { after: String(after) }
})

export const sync = new Hono()
  .use(requireSession)
  .post(
    "/ratings",
    validator("json", (value, c) => {
      const ratings = parseRatingsPush(value)

      if (!ratings) {
        return c.json({ error: "invalid ratings" }, 400)
      }

      return { ratings }
    }),
    async (c) => {
      await pushRatings(c.get("user").id, c.req.valid("json").ratings)

      return c.json({ ok: true })
    },
  )
  .get("/ratings", cursorQuery, async (c) => {
    const after = Number(c.req.valid("query").after)

    return c.json(await pullRatings(c.get("user").id, after))
  })
  .post(
    "/flows",
    validator("json", (value, c) => {
      const flows = parseFlowsPush(value)

      if (!flows) {
        return c.json({ error: "invalid flows" }, 400)
      }

      return { flows }
    }),
    async (c) => {
      await pushFlows(c.get("user").id, c.req.valid("json").flows)

      return c.json({ ok: true })
    },
  )
  .get("/flows", cursorQuery, async (c) => {
    const after = Number(c.req.valid("query").after)

    return c.json(await pullFlows(c.get("user").id, after))
  })
