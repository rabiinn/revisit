import { db, pool } from "../db/index.ts";
import { DEMO_EMAIL, resetDemoAccount } from "./demoAccount.ts";

try {
  const summary = await db.transaction((tx) => resetDemoAccount(tx));
  console.log(`Reset ${DEMO_EMAIL} with ${summary.length} topics`);
} catch (error) {
  console.error("Demo reset failed:", error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
