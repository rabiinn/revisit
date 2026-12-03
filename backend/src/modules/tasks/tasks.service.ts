import { and, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "../../db/index.ts";
import { tasks, topics, reviews, questions } from "../../db/schema.ts";
import { AppError } from "../../lib/errors.ts";
import { scheduleFirstReview } from "../../lib/scheduling.ts";
import { findOrCreateSubject } from "../subjects/subjects.service.ts";
import type {
  CompleteTaskInput,
  LoggedTopicInput,
  CreateTaskInput,
  ListTasksQuery,
  UpdateTaskInput,
} from "./tasks.schemas.ts";
import type { DbTransaction } from "../../db/index.ts";

const withSubject = { subject: { columns: { id: true, name: true } } } as const;

// Every query includes the user ID, so users can only reach their own tasks
function ownedTask(userId: string, taskId: string) {
  return and(eq(tasks.id, taskId), eq(tasks.userId, userId));
}

export function listTasks(userId: string, status: ListTasksQuery["status"]) {
  // If status == all, returned all tasks(undefined here means drizzle will discard the condition)
  const statusFilter =
    status === "open" ? isNull(tasks.completedAt) : status === "completed" ? isNotNull(tasks.completedAt) : undefined;

  return db.query.tasks.findMany({
    where: and(eq(tasks.userId, userId), statusFilter),
    with: withSubject,
    // Open tasks first, then newest first
    orderBy: [sql`${tasks.completedAt} is not null`, desc(tasks.createdAt)],
  });
}

export async function getTask(userId: string, taskId: string) {
  const task = await db.query.tasks.findFirst({
    where: ownedTask(userId, taskId),
    with: withSubject,
  });

  if (!task) throw new AppError(404, "Task not found");
  return task;
}

export async function createTask(userId: string, input: CreateTaskInput) {
  const taskId = await db.transaction(async (tx) => {
    const subject = input.subjectName ? await findOrCreateSubject(tx, userId, input.subjectName) : undefined;

    const [task] = await tx
      .insert(tasks)
      .values({
        userId,
        title: input.title,
        estimatedMinutes: input.estimatedMinutes,
        subjectId: subject?.id,
      })
      .returning({ id: tasks.id });

    if (!task) throw new Error("Task insert returned no row");
    return task.id;
  });

  return getTask(userId, taskId);
}
export async function updateTask(userId: string, taskId: string, input: UpdateTaskInput) {
  await db.transaction(async (tx) => {
    let subjectId: string | null | undefined;
    if (input.subjectName === null) {
      subjectId = null;
    } else if (input.subjectName) {
      subjectId = (await findOrCreateSubject(tx, userId, input.subjectName)).id;
    }

    // Drizzle skips undefined values, so missing fields stay unchanged
    const [updated] = await tx
      .update(tasks)
      .set({
        title: input.title,
        estimatedMinutes: input.estimatedMinutes,
        subjectId,
      })
      .where(ownedTask(userId, taskId))
      .returning({ id: tasks.id });

    // Throwing here also rolls back a subject created above
    if (!updated) throw new AppError(404, "Task not found");
  });

  return getTask(userId, taskId);
}

export async function deleteTask(userId: string, taskId: string) {
  const [deleted] = await db.delete(tasks).where(ownedTask(userId, taskId)).returning({ id: tasks.id });

  if (!deleted) throw new AppError(404, "Task not found");
}

// Saves one topic from a finished session: its FSRS state, first review, and question
async function saveLoggedTopic(
  tx: DbTransaction,
  userId: string,
  task: { id: string; subjectId: string | null },
  loggedTopic: LoggedTopicInput,
  now: Date,
) {
  const { memory, log } = scheduleFirstReview(loggedTopic.confidence, now);

  const [topic] = await tx
    .insert(topics)
    .values({
      userId,
      taskId: task.id,
      subjectId: task.subjectId,
      name: loggedTopic.name,
      ...memory,
    })
    .returning();
  if (!topic) throw new Error(`Could not save topic "${loggedTopic.name}"`);

  await tx.insert(reviews).values({
    topicId: topic.id,
    ...log,
    scheduledDays: memory.scheduledDays,
  });

  if (loggedTopic.question) {
    await tx.insert(questions).values({
      topicId: topic.id,
      question: loggedTopic.question,
      answer: loggedTopic.answer ?? null,
    });
  }

  return topic;
}

export async function completeTask(userId: string, taskId: string, input: CompleteTaskInput) {
  const createdTopics = await db.transaction(async (tx) => {
    const now = new Date();

    // The completedAt check makes two simultaneous requests safe
    const [task] = await tx
      .update(tasks)
      .set({ completedAt: now })
      .where(and(ownedTask(userId, taskId), isNull(tasks.completedAt)))
      .returning();

    if (!task) {
      const exists = await tx.query.tasks.findFirst({
        where: ownedTask(userId, taskId),
        columns: { id: true },
      });
      throw exists ? new AppError(409, "Task is already completed") : new AppError(404, "Task not found");
    }

    // One at a time: a transaction runs on a single database connection
    const created = [];
    for (const loggedTopic of input.topics) {
      created.push(await saveLoggedTopic(tx, userId, task, loggedTopic, now));
    }
    return created;
  });

  return { task: await getTask(userId, taskId), topics: createdTopics };
}

export async function reopenTask(userId: string, taskId: string) {
  const [task] = await db
    .update(tasks)
    .set({ completedAt: null })
    .where(ownedTask(userId, taskId))
    .returning({ id: tasks.id });

  if (!task) throw new AppError(404, "Task not found");
  return getTask(userId, taskId);
}
