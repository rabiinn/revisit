import { Link } from "@tanstack/react-router";
import type { SubjectSummary } from "../TopicStats";

export function SubjectCards({ subjects }: { subjects: SubjectSummary[] }) {
  return (
    <section aria-labelledby="subjects-heading" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="subjects-heading" className="text-xl font-semibold">
          Your subjects
        </h2>
        <Link
          to="/topics"
          className="text-sm font-semibold text-accent hover:text-accent-ink">
          All topics
        </Link>
      </div>

      {subjects.length === 0 ? (
        <p className="text-muted">
          Your subjects appear here once you log topics from a study session.
        </p>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-3">
          {subjects.map((subject) => {
            const recall = Math.round(subject.averageRecall * 100);
            return (
              <li key={subject.id ?? "none"}>
                <Link
                  to="/topics"
                  search={subject.id ? { subject: subject.id } : {}}
                  className="flex h-full flex-col gap-2.5 rounded-xl border border-line bg-surface p-4 hover:border-ink">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-bold">{subject.name}</span>
                    <span
                      className={`text-[13px] font-semibold whitespace-nowrap ${
                        subject.dueCount > 0 ? "text-warning" : "text-muted"
                      }`}>
                      {subject.dueCount > 0 ? `${subject.dueCount} due` : "Up to date"}
                    </span>
                  </span>
                  <span className="text-sm text-muted">
                    {subject.topicCount} {subject.topicCount === 1 ? "topic" : "topics"}
                  </span>
                  <span className="flex items-center gap-2.5 text-[13px] text-muted">
                    <span
                      aria-hidden="true"
                      className="h-2 flex-1 overflow-hidden rounded bg-line-soft">
                      <span
                        className={`block h-2 ${recall < 85 ? "bg-warning" : "bg-accent"}`}
                        style={{ width: `${recall}%` }}
                      />
                    </span>
                    Memory {recall}%
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
