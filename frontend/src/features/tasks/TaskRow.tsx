import { Link } from "@tanstack/react-router";
import type { Task } from "./task.schemas";
import { useDeleteTask, useReopenTask } from "./tasks.api";
import { TrashIcon } from "../../components/ui/TrashIcon";
import { ArrowIcon } from "../../components/ui/ArrowIcon";

export function TaskRow({ task }: { task: Task }) {
  const reopenTask = useReopenTask();
  const deleteTask = useDeleteTask();

  const isDone = task.completedAt !== null;
  const details = isDone
    ? [
        `Finished ${new Date(task.completedAt!).toLocaleDateString("en-GB", {
          weekday: "short",
          day: "numeric",
          month: "short",
        })}`,
        task.subject?.name,
      ]
    : [task.subject?.name, task.estimatedMinutes && `${task.estimatedMinutes} min`];
  const meta = details.filter(Boolean).join(" · ");

  function handleDelete() {
    const confirmed = window.confirm(
      `Delete "${task.title}"?\n\nTopics you logged from it stay scheduled.`,
    );
    if (confirmed) deleteTask.mutate(task.id);
  }

  const error = reopenTask.error ?? deleteTask.error;

  return (
    <li className="flex flex-wrap items-center gap-3 border-t border-line-soft py-3">
      <div className="min-w-0 flex-[1_1_240px]">
        <p className={`font-semibold ${isDone ? "text-muted" : ""}`}>{task.title}</p>
        {meta && <p className="text-sm text-muted">{meta}</p>}
        {error && (
          <p role="alert" className="text-sm font-medium text-warning">
            {error.message}
          </p>
        )}
      </div>

      <div className="flex items-center gap-1">
        {isDone ? (
          <button
            type="button"
            onClick={() => reopenTask.mutate(task.id)}
            disabled={reopenTask.isPending}
            aria-label={`Reopen: ${task.title}`}
            className="min-h-11 rounded-lg px-3 text-sm font-semibold hover:bg-ink/5 disabled:opacity-60">
            Reopen
          </button>
        ) : (
          <Link
            to="/tasks/$taskId/finish"
            params={{ taskId: task.id }}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-ink px-3.5 font-semibold hover:bg-paper">
            I studied this
            <span className="sr-only">: {task.title}</span>
            <ArrowIcon />
          </Link>
        )}

        <button
          type="button"
          onClick={handleDelete}
          disabled={deleteTask.isPending}
          aria-label={`Delete: ${task.title}`}
          className="flex size-11 flex-none items-center justify-center rounded-lg text-muted hover:bg-ink/5 hover:text-warning disabled:opacity-60">
          <TrashIcon />
        </button>
      </div>
    </li>
  );
}
