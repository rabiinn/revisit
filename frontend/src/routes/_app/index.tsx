/* eslint-disable react-refresh/only-export-components */
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { StudyPlan } from "../../features/tasks/StudyPlan";
import { tasksQueryOptions } from "../../features/tasks/tasks.api";
import { ForecastCard } from "../../features/topics/components/ForecastCard";
import { RecallCard } from "../../features/topics/components/RecallCard";
import { SubjectCards } from "../../features/topics/components/SubjectCards";
import { topicsQueryOptions } from "../../features/topics/topics.api";
import {
  dueTopicsOf,
  reviewForecast,
  summarizeSubjects,
} from "../../features/topics/TopicStats";
// All topics: the due list, the subject cards, and the forecast all come from this one list
const allTopicsQuery = topicsQueryOptions();

export const Route = createFileRoute("/_app/")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.query(tasksQueryOptions()),
      context.queryClient.query(allTopicsQuery),
    ]),
  errorComponent: () => (
    <p role="alert" className="rounded-lg bg-notice px-4 py-3 font-medium">
      Today's data could not be loaded. Please refresh the page.
    </p>
  ),
  component: TodayPage,
});

function greeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function TodayPage() {
  const { data: tasks } = useSuspenseQuery(tasksQueryOptions());
  const { data: topics } = useSuspenseQuery(allTopicsQuery);

  // Read the clock once, and use the same moment for every calculation on the page
  const [now] = useState(() => new Date());

  const dueTopics = dueTopicsOf(topics, now);
  const subjects = summarizeSubjects(topics, now);
  const forecast = reviewForecast(topics, 7, now);

  const dueCount = dueTopics.length;
  const headline =
    dueCount === 0
      ? "Nothing to review today."
      : `${dueCount} ${dueCount === 1 ? "topic is" : "topics are"} waiting for you.`;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="font-mono text-sm text-muted">
          {now.toLocaleDateString("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </p>
        <h1 className="mt-1 text-4xl leading-tight font-bold tracking-tight">
          {greeting(now.getHours())}. {headline}
        </h1>
      </div>

      <RecallCard dueTopics={dueTopics} />

      <SubjectCards subjects={subjects} />

      <div className="flex flex-wrap items-start gap-6">
        <StudyPlan tasks={tasks} topics={topics} />
        <ForecastCard days={forecast} />
      </div>
    </div>
  );
}
