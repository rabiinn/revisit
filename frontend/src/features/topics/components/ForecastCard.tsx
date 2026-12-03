import type { ForecastDay } from "../TopicStats";

// The tallest bar's height in pixels
const MAX_BAR_HEIGHT = 112;

function dayName(day: ForecastDay) {
  return day.isToday
    ? "Today"
    : day.date.toLocaleDateString("en-GB", { weekday: "short" });
}

export function ForecastCard({ days }: { days: ForecastDay[] }) {
  const highest = Math.max(1, ...days.map((day) => day.count));
  const total = days.reduce((sum, day) => sum + day.count, 0);
  const busiest = days.reduce(
    (top, day) => (day.count > top.count ? day : top),
    days[0]!,
  );

  const summary = days.map((day) => `${dayName(day)} ${day.count}`).join(", ");

  return (
    <section
      aria-labelledby="forecast-heading"
      className="flex min-w-0 flex-[1_1_340px] flex-col gap-4 rounded-xl border border-line bg-surface p-6">
      <div>
        <h2 id="forecast-heading" className="text-xl font-semibold">
          Next 7 days
        </h2>
        <p className="text-sm text-muted">Reviews scheduled per day</p>
      </div>

      <div
        role="img"
        aria-label={`Reviews per day: ${summary}`}
        className="grid h-40 grid-cols-7 items-end gap-2">
        {days.map((day) => (
          <div
            key={day.date.toISOString()}
            aria-hidden="true"
            className="flex flex-col items-center gap-1">
            <span className={`text-[13px] ${day.isToday ? "font-bold" : ""}`}>
              {day.count}
            </span>
            <span
              className={`w-full rounded-md ${day.isToday ? "bg-accent" : "bg-accent/35"}`}
              style={{
                height: `${Math.max(2, (day.count / highest) * MAX_BAR_HEIGHT)}px`,
              }}
            />
            <span
              className={`text-[13px] ${day.isToday ? "font-semibold" : "text-muted"}`}>
              {dayName(day)}
            </span>
          </div>
        ))}
      </div>

      <p className="text-sm text-muted">
        {total === 0
          ? "No reviews are scheduled this week."
          : `${busiest.isToday ? "Today" : busiest.date.toLocaleDateString("en-GB", { weekday: "long" })} is your busiest day, with ${busiest.count} ${busiest.count === 1 ? "review" : "reviews"}.`}
      </p>
    </section>
  );
}
