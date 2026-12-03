import { eq, inArray } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../../src/db/index.ts";
import { tasks, topics, reviews, questions } from "../../src/db/schema.ts";
import { daysFromToday } from "../../src/lib/scheduling.ts";
import { api, loginAs } from "../helpers/auth.ts";
import { createTask, seedUsers } from "../helpers/factories.ts";
import type { TestUser } from "../helpers/factories.ts";

type Agent = Awaited<ReturnType<typeof loginAs>>;

let alice: TestUser;
let bob: TestUser;
let agent: Agent;

beforeEach(async () => {
  ({ alice, bob } = await seedUsers());
  agent = await loginAs(alice);
});

it("requires authentication", async () => {
  await api().get("/api/tasks").expect(401);
});

describe("POST /api/tasks", () => {
  it("creates a task with a subject", async () => {
    const res = await agent.post("/api/tasks").send({
      title: "Read DBMS chapter 7",
      subjectName: "Databases",
      estimatedMinutes: 45,
    });

    expect(res.status).toBe(201);
    expect(res.body.task).toMatchObject({
      title: "Read DBMS chapter 7",
      estimatedMinutes: 45,
      completedAt: null,
      subject: { name: "Databases" },
    });
  });

  it("reuses a subject regardless of letter case", async () => {
    const first = await agent.post("/api/tasks").send({ title: "Read chapter 7", subjectName: "Databases" });
    const second = await agent.post("/api/tasks").send({ title: "Read chapter 8", subjectName: "  databases " });
    expect(second.body.task.subject.id).toBe(first.body.task.subject.id);

    const subjects = await agent.get("/api/subjects");
    expect(subjects.body.subjects).toHaveLength(1);
  });

  it("rejects an empty title", async () => {
    await agent.post("/api/tasks").send({ title: "   " }).expect(400);
  });
});

describe("GET /api/tasks", () => {
  it("filters by status", async () => {
    await createTask(alice.id, { title: "Open task" });
    await createTask(alice.id, { title: "Done task", completedAt: new Date() });

    const res = await agent.get("/api/tasks?status=open");

    expect(res.status).toBe(200);
    expect(res.body.tasks.map((task: { title: string }) => task.title)).toEqual(["Open task"]);
  });

  it("rejects an unknown status", async () => {
    await agent.get("/api/tasks?status=unknown").expect(400);
  });

  it("only returns the user's own tasks", async () => {
    await createTask(bob.id, { title: "Bob's task" });

    const res = await agent.get("/api/tasks");
    expect(res.body.tasks).toEqual([]);
  });
});

describe("task ownership", () => {
  it("returns 404 for another user's task", async () => {
    const bobsTask = await createTask(bob.id);
    const path = `/api/tasks/${bobsTask.id}`;

    await agent.get(path).expect(404);
    await agent.patch(path).send({ title: "Changed" }).expect(404);
    await agent.delete(path).expect(404);
    await agent.post(`${path}/complete`).send({}).expect(404);

    const unchanged = await db.query.tasks.findFirst({
      where: eq(tasks.id, bobsTask.id),
    });
    expect(unchanged?.title).toBe(bobsTask.title);
  });

  it("returns 400 for an invalid task ID", async () => {
    await agent.get("/api/tasks/not-a-uuid").expect(400);
  });
});

describe("PATCH /api/tasks/:id", () => {
  it("updates fields and can remove the subject", async () => {
    const created = await agent.post("/api/tasks").send({ title: "Old title", subjectName: "Databases" });

    const res = await agent.patch(`/api/tasks/${created.body.task.id}`).send({ title: "New title", subjectName: null });

    expect(res.status).toBe(200);
    expect(res.body.task).toMatchObject({ title: "New title", subject: null });
  });

  it("rejects an empty update", async () => {
    const task = await createTask(alice.id);
    await agent.patch(`/api/tasks/${task.id}`).send({}).expect(400);
  });
});

describe("DELETE /api/tasks/:id", () => {
  it("deletes the task", async () => {
    const task = await createTask(alice.id);

    await agent.delete(`/api/tasks/${task.id}`).expect(204);
    await agent.get(`/api/tasks/${task.id}`).expect(404);
  });

  it("keeps the topics learned from the task", async () => {
    const task = await createTask(alice.id);
    await agent
      .post(`/api/tasks/${task.id}/complete`)
      .send({ topics: [{ name: "Hash joins" }] })
      .expect(200);

    await agent.delete(`/api/tasks/${task.id}`).expect(204);

    const remaining = await db.select().from(topics).where(eq(topics.userId, alice.id));
    expect(remaining).toHaveLength(1);
    expect(remaining[0]?.taskId).toBeNull();
  });
});

describe("POST /api/tasks/:id/complete", () => {
  const completePath = (taskId: string) => `/api/tasks/${taskId}/complete`;

  it("schedules each topic from its own confidence", async () => {
    const task = await createTask(alice.id);
    const { options } = (await agent.get("/api/scheduling/first-review-options")).body;

    const res = await agent.post(completePath(task.id)).send({
      topics: [
        { name: "SQL injection", confidence: "okay" },
        { name: "Cross-site scripting", confidence: "shaky" },
        { name: "CSRF", confidence: "solid" },
      ],
    });

    expect(res.status).toBe(200);
    expect(res.body.task.completedAt).not.toBeNull();

    const [sqlInjection, xss, csrf] = res.body.topics;
    expect(sqlInjection).toMatchObject({
      name: "SQL injection",
      taskId: task.id,
      reps: 1,
      scheduledDays: options.okay,
      dueAt: daysFromToday(options.okay).toISOString(),
    });
    expect(xss.scheduledDays).toBe(options.shaky);
    expect(csrf.scheduledDays).toBe(options.solid);
  });

  it("logs each topic's confidence as its first review", async () => {
    const task = await createTask(alice.id);

    const res = await agent.post(completePath(task.id)).send({
      topics: [
        { name: "SQL injection", confidence: "shaky" },
        { name: "CSRF", confidence: "solid" },
      ],
    });

    const [sqlInjection, csrf] = res.body.topics;
    const logged = await db
      .select()
      .from(reviews)
      .where(inArray(reviews.topicId, [sqlInjection.id, csrf.id]));

    const ratingByTopic = Object.fromEntries(logged.map((review) => [review.topicId, review]));
    // Shaky counts as Hard and Solid as Easy, and both topics were new before
    expect(ratingByTopic[sqlInjection.id]).toMatchObject({ rating: "hard", stateBefore: 0 });
    expect(ratingByTopic[csrf.id]).toMatchObject({ rating: "easy", stateBefore: 0 });
  });

  it("saves a topic's question and answer", async () => {
    const task = await createTask(alice.id);

    const res = await agent.post(completePath(task.id)).send({
      topics: [
        {
          name: "SQL injection",
          question: "Why do prepared statements prevent SQL injection?",
          answer: "User input is only sent as parameters, never as SQL.",
        },
      ],
    });

    const saved = await db.select().from(questions).where(eq(questions.topicId, res.body.topics[0].id));

    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      question: "Why do prepared statements prevent SQL injection?",
      answer: "User input is only sent as parameters, never as SQL.",
    });
  });

  it("saves a question without an answer", async () => {
    const task = await createTask(alice.id);

    const res = await agent.post(completePath(task.id)).send({
      topics: [{ name: "Session management", question: "How should session IDs be stored?" }],
    });

    const [saved] = await db.select().from(questions).where(eq(questions.topicId, res.body.topics[0].id));

    expect(saved).toMatchObject({ question: "How should session IDs be stored?", answer: null });
  });

  it("saves no question when the question fields are empty", async () => {
    const task = await createTask(alice.id);

    const res = await agent
      .post(completePath(task.id))
      .send({ topics: [{ name: "CSRF", question: "  ", answer: "" }] });

    expect(res.status).toBe(200);
    const saved = await db.select().from(questions).where(eq(questions.topicId, res.body.topics[0].id));
    expect(saved).toEqual([]);
  });

  it("rejects an answer without a question", async () => {
    const task = await createTask(alice.id);

    await agent
      .post(completePath(task.id))
      .send({ topics: [{ name: "CSRF", answer: "Tokens prove the request came from us." }] })
      .expect(400);
  });

  it("completes a task without topics", async () => {
    const task = await createTask(alice.id);

    const res = await agent.post(completePath(task.id)).send({});

    expect(res.status).toBe(200);
    expect(res.body.topics).toEqual([]);
  });

  it("rejects completing a task twice", async () => {
    const task = await createTask(alice.id);

    await agent.post(completePath(task.id)).send({}).expect(200);
    await agent.post(completePath(task.id)).send({}).expect(409);
  });

  it("rejects duplicate topic names", async () => {
    const task = await createTask(alice.id);

    await agent
      .post(completePath(task.id))
      .send({ topics: [{ name: "Joins" }, { name: "joins" }] })
      .expect(400);
  });
});

describe("POST /api/tasks/:id/reopen", () => {
  it("reopens the task and keeps its topics", async () => {
    const task = await createTask(alice.id);
    await agent
      .post(`/api/tasks/${task.id}/complete`)
      .send({ topics: [{ name: "Hash joins" }] })
      .expect(200);

    const res = await agent.post(`/api/tasks/${task.id}/reopen`);

    expect(res.status).toBe(200);
    expect(res.body.task.completedAt).toBeNull();

    const kept = await db.select().from(topics).where(eq(topics.taskId, task.id));
    expect(kept).toHaveLength(1);
  });
});
