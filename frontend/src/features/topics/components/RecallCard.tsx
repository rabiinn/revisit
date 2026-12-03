import { Link } from "@tanstack/react-router";
import { daysUntil } from "../topicDates";
import type { Topic } from "../topics.api";

// A rough estimate for planning, like in the prototype
const MINUTES_PER_TOPIC = 3;

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

export function RecallCard({ dueTopics }: { dueTopics: Topic[] }) {
  const overdueCount = dueTopics.filter((topic) => daysUntil(topic.dueAt) < 0).length;

  const bySubject = new Map<string, number>();
  for (const topic of dueTopics) {
    const name = topic.subject?.name ?? "No subject";
    bySubject.set(name, (bySubject.get(name) ?? 0) + 1);
  }

  return (
    <section
      aria-labelledby="recall-heading"
      className="flex flex-wrap items-center justify-between gap-6 rounded-2xl bg-ink p-7 text-white">
      <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-3">
        <p className="text-sm font-semibold text-white/75">Today's recall</p>

        {dueTopics.length === 0 ? (
          <>
            <h2
              id="recall-heading"
              className="text-3xl leading-tight font-bold tracking-tight">
              You're up to date
            </h2>
            <p className="text-white/75">
              Nothing is due right now. Topics come back here when it's time to review
              them.
            </p>
          </>
        ) : (
          <>
            <h2
              id="recall-heading"
              className="text-3xl leading-tight font-bold tracking-tight">
              {plural(dueTopics.length, "topic")} · about{" "}
              {dueTopics.length * MINUTES_PER_TOPIC} minutes
            </h2>
            <ul aria-label="Due topics by subject" className="flex flex-wrap gap-2">
              {[...bySubject].map(([name, count]) => (
                <li key={name} className="rounded-full bg-ink-soft px-3 py-1 text-sm">
                  {name} · {count}
                </li>
              ))}
            </ul>
            {overdueCount > 0 && (
              <p className="text-sm text-highlight">
                {overdueCount === 1 ? "1 is" : `${overdueCount} are`} overdue, so the
                session starts with {overdueCount === 1 ? "that one" : "those"}.
              </p>
            )}
          </>
        )}
      </div>

      {dueTopics.length > 0 && (
        <Link
          to="/review"
          className="inline-flex min-h-14 items-center justify-center gap-2.5 rounded-xl bg-highlight px-7 text-lg font-bold text-ink hover:brightness-95">
          Start recall
          <svg
            aria-hidden="true"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </Link>
      )}
    </section>
  );
}
