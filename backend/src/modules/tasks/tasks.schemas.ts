import { z } from "zod";
import { CONFIDENCE_LEVELS } from "../../lib/scheduling.ts";

const title = z.string().trim().min(1, "Title is required").max(200);
const subjectName = z.string().trim().min(1).max(60);
const estimatedMinutes = z.number().int().min(1).max(600);

// Empty strings from the form mean "not filled in"
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => value || undefined);

export const taskIdParamsSchema = z.object({ id: z.uuid() });

export const listTasksQuerySchema = z.object({
  status: z.enum(["open", "completed", "all"]).default("all"),
});

export const createTaskSchema = z.object({
  title,
  subjectName: subjectName.optional(),
  estimatedMinutes: estimatedMinutes.optional(),
});

export const updateTaskSchema = z
  .object({
    title: title.optional(),
    subjectName: subjectName.nullable().optional(),
    estimatedMinutes: estimatedMinutes.nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

const loggedTopicSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    confidence: z.enum(CONFIDENCE_LEVELS).default("okay"),
    question: optionalText(300),
    answer: optionalText(2000),
  })
  // An answer only makes sense together with its question
  .refine((topic) => !topic.answer || topic.question, {
    message: "Add the question this answer belongs to",
    path: ["answer"],
  });

export const completeTaskSchema = z.object({
  topics: z
    .array(loggedTopicSchema)
    .max(10)
    .default([])
    .refine((topics) => new Set(topics.map((topic) => topic.name.toLowerCase())).size === topics.length, {
      message: "Topic names must be unique",
    }),
});

export type TaskIdParams = z.infer<typeof taskIdParamsSchema>;
export type ListTasksQuery = z.infer<typeof listTasksQuerySchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type CompleteTaskInput = z.infer<typeof completeTaskSchema>;
export type LoggedTopicInput = CompleteTaskInput["topics"][number];
