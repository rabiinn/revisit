import { useId, useState } from "react";
import type { Topic } from "../topics/topics.api";
import { AddTaskForm } from "./AddTaskForm";
import type { Task } from "./task.schemas";
import { TaskRow } from "./TaskRow";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

export function StudyPlan({ tasks, topics }: { tasks: Task[]; topics: Topic[] }) {
  const [showFinished, setShowFinished] = useState(false);
  const [now] = useState(() => Date.now());
  const finishedListId = useId();

  const plannedTasks = tasks.filter((task) => task.completedAt === null);
  const finishedTasks = tasks
    .filter((task) => task.completedAt !== null)
    .sort((a, b) => b.completedAt!.localeCompare(a.completedAt!));

  const weekAgo = now - WEEK_MS;
  const sessionsThisWeek = finishedTasks.filter(
    (task) => new Date(task.completedAt!).getTime() >= weekAgo,
  ).length;
  const topicsThisWeek = topics.filter(
    (topic) => new Date(topic.createdAt).getTime() >= weekAgo,
  ).length;

  return (
    <section
      aria-labelledby="plan-heading"
      className="flex min-w-0 flex-[999_1_520px] flex-col gap-4 rounded-xl border border-line bg-surface p-6">
      <div>
        <h2 id="plan-heading" className="text-xl font-semibold">
          Study plan
        </h2>
        <p className="text-sm text-muted">
          When you finish a session, log what you learned so Revisit can bring it back.
        </p>
      </div>

      <AddTaskForm />

      {plannedTasks.length === 0 ? (
        <p className="border-t border-line-soft pt-4 text-muted">
          Nothing planned. Add what you'll study next.
        </p>
      ) : (
        <ul aria-label="Planned sessions">
          {plannedTasks.map((task) => (
            <TaskRow key={task.id} task={task} />
          ))}
        </ul>
      )}

      {finishedTasks.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted">
            This week: {plural(sessionsThisWeek, "session")} finished,{" "}
            {plural(topicsThisWeek, "topic")} logged.{" "}
            <button
              type="button"
              onClick={() => setShowFinished((shown) => !shown)}
              aria-expanded={showFinished}
              aria-controls={finishedListId}
              className="font-semibold text-accent hover:text-accent-ink">
              {showFinished ? "Hide finished" : "Show finished"}
            </button>
          </p>

          <ul id={finishedListId} hidden={!showFinished} aria-label="Finished sessions">
            {finishedTasks.map((task) => (
              <TaskRow key={task.id} task={task} />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
