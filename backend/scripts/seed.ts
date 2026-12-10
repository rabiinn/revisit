import { sql } from "drizzle-orm";
import { db, pool } from "../src/db/index.ts";
import { users } from "../src/db/schema.ts";
import { DEMO_EMAIL, DEMO_PASSWORD, resetDemoAccount } from "../src/demo/demoAccount.ts";
import type { DemoTopicSummary } from "../src/demo/demoAccount.ts";
import { env, isProd } from "../src/env.ts";

function assertLocalDatabase(url: string) {
  const { hostname } = new URL(url);
  if (isProd() || !["127.0.0.1", "localhost"].includes(hostname)) {
    throw new Error(`Refusing to seed "${hostname}". The seed only runs against a local database.`);
  }
}

try {
  assertLocalDatabase(env.DATABASE_URL);

  const summary: DemoTopicSummary[] = await db.transaction(async (tx) => {
    // Development only: start from a completely empty database
    await tx.execute(sql`truncate table ${users} restart identity cascade`);
    return resetDemoAccount(tx);
  });

  console.log(`\nSeeded the demo account: ${DEMO_EMAIL} / ${DEMO_PASSWORD}\n`);
  console.table(summary.sort((a, b) => a.dueOn.localeCompare(b.dueOn)));
} finally {
  await pool.end();
}
