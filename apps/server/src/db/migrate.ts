import { fileURLToPath } from "node:url"
import { migrate } from "drizzle-orm/node-postgres/migrator"
import { db, pool } from "."

// Runs as Fly's release_command before each deploy, and by hand locally.
await migrate(db, {
  migrationsFolder: fileURLToPath(new URL("../../drizzle", import.meta.url)),
})
await pool.end()
console.log("migrations applied")
