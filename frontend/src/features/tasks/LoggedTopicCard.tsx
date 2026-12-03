import { useId } from "react";
import { Input } from "../../components/ui/Input";
import { CONFIDENCE_LEVELS } from "./task.schemas";
import type { Confidence } from "./task.schemas";

// A topic while it's being typed in. Fields stay strings until the form is submitted
export type TopicDraft = {
  key: string;
  name: string;
  confidence: Confidence;
  question: string;
  answer: string;
};

export type TopicErrors = Partial<Record<"name" | "question" | "answer", string>>;

const CONFIDENCE_LABELS: Record<Confidence, string> = {
  shaky: "Shaky",
  okay: "Okay",
  solid: "Solid",
};

function firstReviewLabel(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const day = date.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  return `${day} · ${days === 1 ? "tomorrow" : `in ${days} days`}`;
}

type LoggedTopicCardProps = {
  number: number;
  topic: TopicDraft;
  firstReviewInDays: number;
  errors: TopicErrors;
  canRemove: boolean;
  autoFocus: boolean;
  onChange: (changes: Partial<TopicDraft>) => void;
  onRemove: () => void;
};

export function LoggedTopicCard({
  number,
  topic,
  firstReviewInDays,
  errors,
  canRemove,
  autoFocus,
  onChange,
  onRemove,
}: LoggedTopicCardProps) {
  const headingId = useId();
  const answerId = useId();
  const answerErrorId = `${answerId}-error`;

  // Used in labels, so screen readers know which topic a button belongs to
  const label = topic.name.trim() || `topic ${number}`;

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 id={headingId} className="text-sm font-semibold text-muted">
          Topic {number}
        </h2>
        {canRemove && (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${label}`}
            className="flex size-11 items-center justify-center rounded-lg text-muted hover:bg-ink/5">
            <svg
              aria-hidden="true"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round">
              <path d="M6 6 18 18M18 6 6 18" />
            </svg>
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-start gap-4">
        <Input
          label="Topic"
          value={topic.name}
          onChange={(event) => onChange({ name: event.target.value })}
          placeholder="SQL injection"
          autoComplete="off"
          autoFocus={autoFocus}
          error={errors.name}
          className="min-w-0 flex-[1_1_260px]"
        />

        <div className="flex flex-col gap-1">
          <span className="text-sm font-semibold" aria-hidden="true">
            Confidence
          </span>
          <div
            role="group"
            aria-label={`How well do you know ${label}?`}
            className="flex overflow-hidden rounded-lg border border-field">
            {CONFIDENCE_LEVELS.map((level) => {
              const isSelected = topic.confidence === level;
              return (
                <button
                  key={level}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onChange({ confidence: level })}
                  className={`min-h-11 px-4 font-semibold ${
                    isSelected
                      ? "bg-ink text-white"
                      : "bg-surface text-ink hover:bg-paper"
                  }`}>
                  {CONFIDENCE_LABELS[level]}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <Input
        label="Question to ask yourself (optional)"
        value={topic.question}
        onChange={(event) => onChange({ question: event.target.value })}
        placeholder="Why do prepared statements prevent SQL injection?"
        autoComplete="off"
        error={errors.question}
      />

      <div className="flex flex-col gap-1">
        <label htmlFor={answerId} className="text-sm font-semibold">
          Answer in your own words{" "}
          <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea
          id={answerId}
          value={topic.answer}
          onChange={(event) => onChange({ answer: event.target.value })}
          rows={2}
          aria-invalid={errors.answer ? true : undefined}
          aria-describedby={errors.answer ? answerErrorId : undefined}
          className={`w-full resize-y rounded-lg border bg-surface px-3 py-2 text-base text-ink placeholder:text-muted ${
            errors.answer ? "border-warning" : "border-field"
          }`}
        />
        {errors.answer && (
          <p id={answerErrorId} className="text-sm font-medium text-warning">
            {errors.answer}
          </p>
        )}
      </div>

      <p className="inline-flex items-center gap-2 self-start rounded-full bg-accent-soft px-3 py-1.5 text-sm font-semibold text-accent-ink">
        <svg
          aria-hidden="true"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round">
          <rect x="4" y="5" width="16" height="15" rx="2" />
          <path d="M4 10h16M9 3v4M15 3v4" />
        </svg>
        First review {firstReviewLabel(firstReviewInDays)}
      </p>
    </section>
  );
}
