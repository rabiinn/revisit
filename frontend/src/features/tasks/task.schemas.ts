import { z } from "zod";

export const CONFIDENCE_LEVELS = ["shaky", "okay", "solid"] as const;
export type Confidence = (typeof CONFIDENCE_LEVELS)[number];

// An empty optional field means "not set", so turn "" into undefined
const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((value) => value || undefined);

export const createTaskFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Enter what you will study")
    .max(200, "Keep the title under 200 characters"),

  subjectName: optionalText(60, "Keep the subject under 60 characters"),

  // Form fields are always text, so convert "45" to 45 and "" to undefined
  estimatedMinutes: z
    .string()
    .trim()
    .transform((value) => (value === "" ? undefined : Number(value)))
    .pipe(
      z
        .number({ error: "Enter the minutes as a number" })
        .int("Enter whole minutes")
        .min(1, "Enter at least 1 minute")
        .max(600, "Keep it under 600 minutes")
        .optional(),
    ),
});

export const loggedTopicFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Enter the topic's name")
      .max(120, "Keep the name under 120 characters"),
    confidence: z.enum(CONFIDENCE_LEVELS),
    question: optionalText(300, "Keep the question under 300 characters"),
    answer: optionalText(2000, "Keep the answer under 2000 characters"),
  })
  // Same rule as the backend: an answer needs its question
  .refine((topic) => !topic.answer || topic.question, {
    message: "Add the question this answer belongs to",
    path: ["answer"],
  });

export const completeTaskFormSchema = z.object({
  topics: z
    .array(loggedTopicFormSchema)
    .max(10, "Add at most 10 topics")
    .refine(
      (topics) =>
        new Set(topics.map((topic) => topic.name.toLowerCase())).size === topics.length,
      "Each topic can only be added once",
    ),
});

export type TaskStatus = "open" | "completed" | "all";

export type Task = {
  id: string;
  title: string;
  estimatedMinutes: number | null;
  completedAt: string | null;
  createdAt: string;
  subjectId: string | null;
  subject: { id: string; name: string } | null;
};

export type UpdateTaskInput = {
  id: string;
  title?: string;
  subjectName?: string | null;
  estimatedMinutes?: number | null;
};

export type CompleteTaskFormInput = z.input<typeof completeTaskFormSchema>;
export type CreateTaskInput = z.output<typeof createTaskFormSchema>;
export type CompleteTaskValues = z.output<typeof completeTaskFormSchema>;

export type CompleteTaskInput = CompleteTaskValues & { id: string };

export type TaskResponse = { task: Task };
export type TasksResponse = { tasks: Task[] };

export type CompleteTaskResponse = {
  task: Task;
  topics: { id: string; name: string; dueAt: string }[];
};
