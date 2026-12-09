import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "../../src/db/index.ts";
import { topics, users } from "../../src/db/schema.ts";
import { DEMO_EMAIL, resetDemoAccount } from "../../src/demo/demoAccount.ts";
import { createTopic, seedUsers, type TestUser } from "../helpers/factories.ts";

let alice: TestUser;
describe("resetDemoAccount", () => {
  it("rebuilds the demo account without touching other users", async () => {
    ({ alice } = await seedUsers());
    await createTopic(alice!.id, { name: "Alice's own topic" });

    // Twice, to check that running it again doesn't create duplicates
    await db.transaction((tx) => resetDemoAccount(tx));
    await db.transaction((tx) => resetDemoAccount(tx));

    const demoUsers = await db.select().from(users).where(eq(users.email, DEMO_EMAIL));
    expect(demoUsers).toHaveLength(1);

    const demoTopics = await db.select().from(topics).where(eq(topics.userId, demoUsers[0]!.id));
    expect(demoTopics.length).toBeGreaterThan(0);

    const aliceTopics = await db.select().from(topics).where(eq(topics.userId, alice!.id));
    expect(aliceTopics.map((topic) => topic.name)).toEqual(["Alice's own topic"]);
  });
});
