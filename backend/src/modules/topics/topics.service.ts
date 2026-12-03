import { and, asc, desc, eq, lte } from "drizzle-orm";
import { db } from "../../db/index.ts";
import { questions, reviews, topics } from "../../db/schema.ts";
import { AppError } from "../../lib/errors.ts";
import { recallProbability, reviewOptions, scheduleReview, type MemoryState } from "../../lib/scheduling.ts";
import { findOrCreateSubject } from "../subjects/subjects.service.ts";
import type { CreateReviewInput, ListTopicsQuery, UpdateTopicInput, SetQuestionInput } from "./topics.schemas.ts";

const withLinks = {
  subject: { columns: { id: true, name: true } },
  task: { columns: { id: true, title: true } },
} as const;

// A topic has one question for now. The oldest one is its main question
const withFirstQuestion = {
  questions: {
    columns: { id: true, question: true, answer: true },
    orderBy: asc(questions.createdAt),
    limit: 1,
  },
} as const;

function ownedTopic(userId: string, topicId: string) {
  return and(eq(topics.id, topicId), eq(topics.userId, userId));
}

// Adds what the frontend shows for each topic: the memory bar and the rating buttons
function withMemoryInfo<T extends MemoryState>(topic: T, now: Date) {
  return {
    ...topic,
    recallProbability: recallProbability(topic, now),
    reviewOptions: reviewOptions(topic, now),
  };
}

export async function listTopics(userId: string, query: ListTopicsQuery) {
  const now = new Date();

  const rows = await db.query.topics.findMany({
    where: and(
      eq(topics.userId, userId),
      query.subjectId ? eq(topics.subjectId, query.subjectId) : undefined,
      query.dueOnly ? lte(topics.dueAt, now) : undefined,
    ),
    with: { ...withLinks, ...withFirstQuestion },
    orderBy: [asc(topics.dueAt), asc(topics.name)],
  });

  return rows.map(({ questions: topicQuestions, ...topic }) =>
    withMemoryInfo({ ...topic, question: topicQuestions[0] ?? null }, now),
  );
}

export async function getTopic(userId: string, topicId: string) {
  const topic = await db.query.topics.findFirst({
    where: ownedTopic(userId, topicId),
    with: {
      ...withLinks,
      questions: { orderBy: [asc(questions.createdAt)] },
      reviews: { orderBy: [desc(reviews.reviewedAt)], limit: 10 },
    },
  });

  if (!topic) throw new AppError(404, "Topic not found");
  return withMemoryInfo(topic, new Date());
}

export async function updateTopic(userId: string, topicId: string, input: UpdateTopicInput) {
  await db.transaction(async (tx) => {
    let subjectId: string | null | undefined;
    if (input.subjectName === null) {
      subjectId = null;
    } else if (input.subjectName) {
      subjectId = (await findOrCreateSubject(tx, userId, input.subjectName)).id;
    }

    const [updated] = await tx
      .update(topics)
      .set({
        name: input.name,
        note: input.note === undefined ? undefined : input.note || null,
        subjectId,
      })
      .where(ownedTopic(userId, topicId))
      .returning({ id: topics.id });

    if (!updated) throw new AppError(404, "Topic not found");
  });

  return getTopic(userId, topicId);
}

export async function deleteTopic(userId: string, topicId: string) {
  const [deleted] = await db.delete(topics).where(ownedTopic(userId, topicId)).returning({ id: topics.id });

  if (!deleted) throw new AppError(404, "Topic not found");
}

export async function reviewTopic(userId: string, topicId: string, input: CreateReviewInput) {
  return db.transaction(async (tx) => {
    const now = new Date();
    // Lock the row so simultaneous reviews can't overwrite each other
    const [topic] = await tx.select().from(topics).where(ownedTopic(userId, topicId)).for("update");

    if (!topic) throw new AppError(404, "Topic not found");

    if (input.questionId) {
      const question = await tx.query.questions.findFirst({
        where: and(eq(questions.id, input.questionId), eq(questions.topicId, topic.id)),
        columns: { id: true },
      });
      if (!question) throw new AppError(400, "Question does not belong to this topic");
    }

    const { memory, log } = scheduleReview(topic, input.rating, now);

    const [updated] = await tx.update(topics).set(memory).where(eq(topics.id, topic.id)).returning();

    const [review] = await tx
      .insert(reviews)
      .values({
        topicId: topic.id,
        questionId: input.questionId,
        ...log,
        scheduledDays: memory.scheduledDays,
      })
      .returning();

    if (!updated || !review) throw new Error("Review could not be saved");
    return { topic: withMemoryInfo(updated, now), review };
  });
}

const questionColumns = {
  id: questions.id,
  question: questions.question,
  answer: questions.answer,
};

export async function setTopicQuestion(userId: string, topicId: string, input: SetQuestionInput) {
  return db.transaction(async (tx) => {
    // Lock the topic, so two requests can't both create a question for it
    const [topic] = await tx.select({ id: topics.id }).from(topics).where(ownedTopic(userId, topicId)).for("update");

    if (!topic) throw new AppError(404, "Topic not found");

    const existing = await tx.query.questions.findFirst({
      where: eq(questions.topicId, topic.id),
      orderBy: asc(questions.createdAt),
      columns: { id: true },
    });

    const [saved] = existing
      ? await tx
          .update(questions)
          .set({ question: input.question, answer: input.answer })
          .where(eq(questions.id, existing.id))
          .returning(questionColumns)
      : await tx
          .insert(questions)
          .values({ topicId: topic.id, question: input.question, answer: input.answer })
          .returning(questionColumns);

    if (!saved) throw new Error("Question could not be saved");
    return saved;
  });
}
