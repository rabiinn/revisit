import { daysUntil } from "./topicDates";
import type { Topic } from "./topics.api";

const DAY_MS = 24 * 60 * 60 * 1000;

// Due today or overdue
export function dueTopicsOf(topics: Topic[], now = new Date()) {
  return topics.filter((topic) => daysUntil(topic.dueAt, now) <= 0);
}

export type SubjectSummary = {
  id: string | null;
  name: string;
  topicCount: number;
  dueCount: number;
  // Average chance of remembering this subject's topics today, from 0 to 1
  averageRecall: number;
};

export function summarizeSubjects(topics: Topic[], now = new Date()): SubjectSummary[] {
  const summaries = new Map<string, SubjectSummary>();
  const recallTotals = new Map<string, number>();

  for (const topic of topics) {
    const key = topic.subject?.id ?? "none";
    const summary = summaries.get(key) ?? {
      id: topic.subject?.id ?? null,
      name: topic.subject?.name ?? "No subject",
      topicCount: 0,
      dueCount: 0,
      averageRecall: 0,
    };

    summary.topicCount += 1;
    if (daysUntil(topic.dueAt, now) <= 0) summary.dueCount += 1;
    summaries.set(key, summary);
    recallTotals.set(key, (recallTotals.get(key) ?? 0) + topic.recallProbability);
  }

  for (const [key, summary] of summaries) {
    summary.averageRecall = (recallTotals.get(key) ?? 0) / summary.topicCount;
  }

  // Subjects with the most due topics first, then alphabetically
  return [...summaries.values()].sort(
    (a, b) => b.dueCount - a.dueCount || a.name.localeCompare(b.name),
  );
}

export type ForecastDay = {
  date: Date;
  count: number;
  isToday: boolean;
};

export function reviewForecast(
  topics: Topic[],
  days = 7,
  now = new Date(),
): ForecastDay[] {
  const counts = Array.from({ length: days }, () => 0);

  for (const topic of topics) {
    // Overdue topics still need reviewing, so they count towards today
    const day = Math.max(0, daysUntil(topic.dueAt, now));
    if (day < days) counts[day] = (counts[day] ?? 0) + 1;
  }

  return counts.map((count, day) => ({
    date: new Date(now.getTime() + day * DAY_MS),
    count,
    isToday: day === 0,
  }));
}
