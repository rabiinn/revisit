import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Button } from "../../../components/ui/Button";
import { daysUntil, dueLabel } from "../topicDates";
import { useReviewTopic } from "../topics.api";
import type { ReviewRating, Topic } from "../topics.api";

const RATINGS: { rating: ReviewRating; label: string }[] = [
  { rating: "again", label: "Forgot" },
  { rating: "hard", label: "Hard" },
  { rating: "good", label: "Good" },
  { rating: "easy", label: "Easy" },
];

const RATING_LABELS = Object.fromEntries(
  RATINGS.map(({ rating, label }) => [rating, label]),
) as Record<ReviewRating, string>;

type SessionResult = { rating: ReviewRating; days: number };

const linkButtonClasses =
  "inline-flex min-h-11 items-center rounded-lg bg-accent px-5 font-semibold text-white hover:bg-accent-ink";

function formatInterval(days: number) {
  if (days === 1) return "1 day";
  if (days < 14) return `${days} days`;
  if (days < 60) return `${Math.round(days / 7)} weeks`;
  return `${Math.round(days / 30)} months`;
}

export function RecallSession({ topics }: { topics: Topic[] }) {
  // Keep the list from when the session started, even as the due list refetches
  const [queue] = useState(topics);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [isRevealed, setIsRevealed] = useState(false);
  const [results, setResults] = useState<Record<string, SessionResult>>({});
  const reviewTopic = useReviewTopic();
  const headingRef = useRef<HTMLHeadingElement>(null);

  const topic = queue[index];

  // Move keyboard and screen reader focus to each new topic
  useEffect(() => {
    headingRef.current?.focus();
  }, [index]);

  function rate(rating: ReviewRating) {
    if (!topic) return;

    reviewTopic.mutate(
      { topicId: topic.id, rating, questionId: topic.question?.id },
      {
        onSuccess: ({ topic: updated }) => {
          setResults((current) => ({
            ...current,
            [topic.id]: { rating, days: updated.scheduledDays },
          }));
          setIndex((current) => current + 1);
          setAnswer("");
          setIsRevealed(false);
        },
      },
    );
  }

  if (!topic) {
    return <SessionFinished queue={queue} results={results} headingRef={headingRef} />;
  }

  const recall = Math.round(topic.recallProbability * 100);
  const savedAnswer = topic.question?.answer;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <span className="font-mono text-sm text-muted">
          {index + 1} of {queue.length}
        </span>
        <div
          role="progressbar"
          aria-label="Session progress"
          aria-valuemin={0}
          aria-valuemax={queue.length}
          aria-valuenow={index}
          className="grid min-w-0 flex-[1_1_240px] gap-1"
          style={{ gridTemplateColumns: `repeat(${queue.length}, minmax(0, 1fr))` }}>
          {queue.map((item, position) => (
            <span
              key={item.id}
              className={`h-1.5 rounded-full ${
                position < index ? "bg-accent" : position === index ? "bg-ink" : "bg-line"
              }`}
            />
          ))}
        </div>
        <Link
          to="/"
          className="inline-flex min-h-11 items-center rounded-lg px-3 font-semibold hover:bg-ink/5">
          End session
        </Link>
      </div>

      <div className="flex flex-wrap items-start gap-6">
        <section className="flex min-w-0 flex-[999_1_560px] flex-col gap-6 rounded-2xl border border-line bg-surface p-7">
          <div className="flex flex-wrap justify-between gap-2 text-sm text-muted">
            <span>
              {topic.subject?.name ?? "No subject"} · {topic.name}
            </span>
            <span>
              Chance you remember it today:{" "}
              <strong className={recall < 85 ? "text-warning" : "text-ink"}>
                {recall}%
              </strong>
            </span>
          </div>

          <div>
            <p className="text-sm font-bold text-accent-ink">
              {topic.question ? "Your question" : "No question saved yet"}
            </p>
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="mt-1.5 text-[28px] leading-tight font-bold tracking-tight">
              {topic.question?.question ?? `Explain "${topic.name}" in your own words.`}
            </h1>
          </div>

          <div className={`grid gap-4 ${isRevealed ? "sm:grid-cols-2" : ""}`}>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="recall-answer" className="text-sm font-semibold">
                Your answer, from memory
              </label>
              <textarea
                id="recall-answer"
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                rows={5}
                className="w-full flex-1 resize-y rounded-lg border border-field bg-surface px-3 py-2 text-base text-ink"
              />
            </div>

            {isRevealed && (
              <div className="flex flex-col gap-1.5">
                <p className="text-sm font-semibold">
                  {savedAnswer
                    ? topic.task
                      ? `Your answer from "${topic.task.title}"`
                      : "Your saved answer"
                    : "Check your notes"}
                </p>
                <div className="flex-1 rounded-lg bg-accent-soft p-3">
                  {savedAnswer ??
                    "You didn't save an answer for this topic. Compare with your notes, and add one from Topics."}
                </div>
              </div>
            )}
          </div>

          {!isRevealed ? (
            <Button size="lg" onClick={() => setIsRevealed(true)}>
              Check my answer
            </Button>
          ) : (
            <div
              role="group"
              aria-labelledby="rating-heading"
              className="flex flex-col gap-2.5 border-t border-line-soft pt-5">
              <p id="rating-heading" className="font-bold">
                How did that go?
              </p>

              {reviewTopic.error && (
                <p
                  role="alert"
                  className="rounded-lg bg-notice px-4 py-3 text-sm font-medium">
                  {reviewTopic.error.message}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {RATINGS.map(({ rating, label }) => (
                  <button
                    key={rating}
                    type="button"
                    onClick={() => rate(rating)}
                    disabled={reviewTopic.isPending}
                    className="flex min-h-18 flex-col items-center justify-center rounded-lg border border-ink bg-surface p-2 hover:bg-paper disabled:opacity-60">
                    <span className="font-bold">{label}</span>
                    <span className="font-mono text-[13px] text-muted">
                      {formatInterval(topic.reviewOptions[rating])}
                    </span>
                  </button>
                ))}
              </div>
              <p className="text-sm text-muted">
                Be honest: a lower rating now brings it back sooner, before it fades.
              </p>
            </div>
          )}
        </section>

        <SessionList queue={queue} index={index} results={results} />
      </div>
    </div>
  );
}

function SessionList({
  queue,
  index,
  results,
}: {
  queue: Topic[];
  index: number;
  results: Record<string, SessionResult>;
}) {
  return (
    <aside
      aria-labelledby="session-heading"
      className="flex min-w-0 flex-[1_1_280px] flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
      <h2 id="session-heading" className="text-lg font-semibold">
        This session
      </h2>
      <ol className="flex flex-col gap-1">
        {queue.map((item, position) => {
          const result = results[item.id];
          const isCurrent = position === index;
          const days = daysUntil(item.dueAt);

          let detail = item.subject?.name ?? "No subject";
          if (result)
            detail = `${RATING_LABELS[result.rating]} · next in ${formatInterval(result.days)}`;
          else if (isCurrent) detail = "Now";
          else if (days < 0) detail = dueLabel(days);

          return (
            <li
              key={item.id}
              aria-current={isCurrent ? "step" : undefined}
              className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 ${isCurrent ? "bg-paper" : ""}`}>
              <span aria-hidden="true" className="flex w-5 justify-center">
                {result ? (
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="text-accent">
                    <path d="M5 12.5 10 17.5 19 7" />
                  </svg>
                ) : (
                  <span
                    className={`size-2.5 rounded-full ${isCurrent ? "bg-ink" : "border-2 border-field"}`}
                  />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={`block ${isCurrent ? "font-bold" : result ? "font-semibold" : ""}`}>
                  {result && <span className="sr-only">Done: </span>}
                  {item.name}
                </span>
                <span
                  className={`block text-[13px] ${!result && !isCurrent && days < 0 ? "text-warning" : "text-muted"}`}>
                  {detail}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}

function SessionFinished({
  queue,
  results,
  headingRef,
}: {
  queue: Topic[];
  results: Record<string, SessionResult>;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const counts = RATINGS.map(({ rating, label }) => ({
    label,
    count: Object.values(results).filter((result) => result.rating === rating).length,
  }));

  return (
    <section className="mx-auto mt-12 flex max-w-xl flex-col items-start gap-4 rounded-2xl border border-line bg-surface p-8">
      <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-bold tracking-tight">
        {queue.length === 0 ? "Nothing to review right now" : "Session finished"}
      </h1>
      {queue.length === 0 ? (
        <p>You're up to date. New topics appear here when they're due.</p>
      ) : (
        <>
          <p>Each topic has a new review date, based on how the recall went.</p>
          <ul className="flex flex-wrap gap-2">
            {counts.map(({ label, count }) => (
              <li
                key={label}
                className="rounded-full bg-paper px-3 py-1 text-sm font-semibold">
                {label}: {count}
              </li>
            ))}
          </ul>
        </>
      )}
      <Link to="/" className={linkButtonClasses}>
        Back to today
      </Link>
    </section>
  );
}
