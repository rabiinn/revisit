import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { LoggedTopicCard } from "./LoggedTopicCard";
import type { TopicDraft, TopicErrors } from "./LoggedTopicCard";
import { firstReviewOptionsQueryOptions, useCompleteTask } from "./tasks.api";
import type { Task } from "./task.schemas";
import { completeTaskFormSchema } from "./task.schemas";

const MAX_TOPICS = 10;
const TOPIC_FIELDS = ["name", "question", "answer"] as const;

function newDraft(): TopicDraft {
  return {
    key: crypto.randomUUID(),
    name: "",
    confidence: "okay",
    question: "",
    answer: "",
  };
}

// A card counts as soon as anything has been typed into it
function isFilledIn(topic: TopicDraft) {
  return [topic.name, topic.question, topic.answer].some((value) => value.trim() !== "");
}

function shortDay(daysFromNow: number) {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  return date.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

type FinishTaskFormProps = {
  task: Task;
  onDone: () => void;
};

export function FinishTaskForm({ task, onDone }: FinishTaskFormProps) {
  const completeTask = useCompleteTask();
  const { data: suggestedDays } = useSuspenseQuery(firstReviewOptionsQueryOptions);

  const [topics, setTopics] = useState<TopicDraft[]>(() => [newDraft()]);
  // The card whose name field should get the cursor: the first one, then each new one
  const [focusKey, setFocusKey] = useState<string | null>(() => topics[0]?.key ?? null);
  const [errors, setErrors] = useState<Record<string, TopicErrors>>({});
  const [formError, setFormError] = useState<string>();

  const filledTopics = topics.filter(isFilledIn);

  function updateTopic(key: string, changes: Partial<TopicDraft>) {
    setTopics((current) =>
      current.map((topic) => (topic.key === key ? { ...topic, ...changes } : topic)),
    );
    // Editing a card hides its old errors
    setErrors((current) => ({ ...current, [key]: {} }));
  }

  function addTopic() {
    const draft = newDraft();
    setTopics((current) => [...current, draft]);
    setFocusKey(draft.key);
  }

  function removeTopic(key: string) {
    setTopics((current) => current.filter((topic) => topic.key !== key));
  }

  function save() {
    const result = completeTaskFormSchema.safeParse({
      topics: filledTopics.map(({ name, confidence, question, answer }) => ({
        name,
        confidence,
        question,
        answer,
      })),
    });

    if (!result.success) {
      const nextErrors: Record<string, TopicErrors> = {};
      let nextFormError: string | undefined;

      // An issue's path, like ["topics", 1, "answer"], says which card and field it belongs to
      for (const issue of result.error.issues) {
        const [, index, field] = issue.path;
        const topic = typeof index === "number" ? filledTopics[index] : undefined;
        const fieldName = TOPIC_FIELDS.find((name) => name === field);

        if (topic && fieldName) {
          nextErrors[topic.key] = {
            [fieldName]: issue.message,
            ...nextErrors[topic.key],
          };
        } else {
          nextFormError ??= issue.message;
        }
      }

      setErrors(nextErrors);
      setFormError(nextFormError);
      completeTask.reset();
      return;
    }

    setErrors({});
    setFormError(undefined);
    completeTask.mutate({ id: task.id, ...result.data }, { onSuccess: onDone });
  }

  function skip() {
    setErrors({});
    setFormError(undefined);
    completeTask.mutate({ id: task.id, topics: [] }, { onSuccess: onDone });
  }

  const isSkipping =
    completeTask.isPending && completeTask.variables?.topics.length === 0;
  const isSaving = completeTask.isPending && !isSkipping;
  const errorMessage = formError ?? completeTask.error?.message;

  const reviewDays = filledTopics.map((topic) => suggestedDays[topic.confidence]);
  const firstDay = Math.min(...reviewDays);
  const lastDay = Math.max(...reviewDays);
  const topicCount = filledTopics.length;

  return (
    <div className="flex flex-col gap-5">
      {errorMessage && (
        <div role="alert" className="rounded-lg bg-notice px-4 py-3 text-sm font-medium">
          {errorMessage}
        </div>
      )}

      {topics.map((topic, index) => (
        <LoggedTopicCard
          key={topic.key}
          number={index + 1}
          topic={topic}
          firstReviewInDays={suggestedDays[topic.confidence]}
          errors={errors[topic.key] ?? {}}
          canRemove={topics.length > 1}
          autoFocus={topic.key === focusKey}
          onChange={(changes) => updateTopic(topic.key, changes)}
          onRemove={() => removeTopic(topic.key)}
        />
      ))}

      <button
        type="button"
        onClick={addTopic}
        disabled={topics.length >= MAX_TOPICS}
        className="flex min-h-13 items-center justify-center gap-2 rounded-xl border border-field bg-surface font-semibold hover:border-ink disabled:opacity-60">
        <svg
          aria-hidden="true"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
        Add another topic
      </button>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ink px-5 py-4 text-white">
        <p>
          {topicCount === 0 ? (
            <span className="text-white/75">
              Add the topics you covered, or skip if there's nothing to review.
            </span>
          ) : (
            <>
              <strong>
                {topicCount} {topicCount === 1 ? "topic" : "topics"}
              </strong>
              <span className="text-white/75">
                {" · "}
                {firstDay === lastDay
                  ? `first review ${shortDay(firstDay)}`
                  : `first reviews from ${shortDay(firstDay)} to ${shortDay(lastDay)}`}
              </span>
            </>
          )}
        </p>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={skip}
            disabled={completeTask.isPending}
            aria-busy={isSkipping || undefined}
            className="min-h-11 rounded-lg px-4 font-semibold text-white hover:bg-white/10 disabled:opacity-60">
            Skip, nothing to review
          </button>
          <Button
            variant="highlight"
            onClick={save}
            isLoading={isSaving}
            disabled={topicCount === 0 || completeTask.isPending}>
            {topicCount === 0
              ? "Save topics"
              : `Save ${topicCount} ${topicCount === 1 ? "topic" : "topics"}`}
          </Button>
        </div>
      </div>
    </div>
  );
}
