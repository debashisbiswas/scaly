import { serve } from "@hono/node-server"
import { app } from "./app"
import { pool } from "./db"

const port = Number(process.env.PORT ?? 3000)

const server = serve({ fetch: app.fetch, port }, (info) => {
  console.log(`Listening on http://localhost:${info.port}`)
})

// As PID 1 in the container, Node ignores stop signals unless it handles
// them. Stop accepting connections, let in-flight requests finish, then
// close the database pool.
function shutdown(signal: NodeJS.Signals) {
  console.log(`${signal} received, shutting down`)
  server.close(() => {
    pool.end().finally(() => process.exit(0))
  })
}

process.once("SIGINT", shutdown)
process.once("SIGTERM", shutdown)
