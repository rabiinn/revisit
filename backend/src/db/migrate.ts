import { migrate } from "drizzle-orm/node-postgres/migrator";
import { fileURLToPath } from "node:url";
import { db, pool } from "./index.ts";

// Find drizzle/ relative to this file, so it works from src/ in development and dist/ in production
const migrationsFolder = fileURLToPath(new URL("../../drizzle", import.meta.url));

try {
  await migrate(db, { migrationsFolder });
  console.log("Migrations applied");
} catch (error) {
  console.error("Migration failed:", error);
  // A non-zero exit code tells the deployment that this step failed
  process.exitCode = 1;
} finally {
  await pool.end();
}
