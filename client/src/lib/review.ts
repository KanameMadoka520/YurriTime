export type ReviewPeriod = "week" | "month";

export type TimeBucket = {
  key: string;
  label: string;
  rangeLabel: string;
  start: Date;
  end: Date;
};

function atLocalMidday(value: Date | string) {
  if (value instanceof Date) {
    return new Date(value.getFullYear(), value.getMonth(), value.getDate(), 12);
  }

  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, (month || 1) - 1, day || 1, 12);
}

function startOfWeek(value: Date) {
  const date = atLocalMidday(value);
  date.setDate(date.getDate() - date.getDay());
  date.setHours(0, 0, 0, 0);
  return date;
}

function startOfMonth(value: Date) {
  return new Date(value.getFullYear(), value.getMonth(), 1);
}

function addDays(value: Date, days: number) {
  const next = new Date(value);
  next.setDate(next.getDate() + days);
  return next;
}

function addMonths(value: Date, months: number) {
  return new Date(value.getFullYear(), value.getMonth() + months, 1);
}

function formatShortDate(value: Date) {
  return `${String(value.getMonth() + 1).padStart(2, "0")}/${String(
    value.getDate()
  ).padStart(2, "0")}`;
}

function formatMonthLabel(value: Date) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}`;
}

export function createTimeBuckets(period: ReviewPeriod): TimeBucket[] {
  const now = new Date();

  if (period === "week") {
    const currentWeekStart = startOfWeek(now);
    return Array.from({ length: 8 }, (_, index) => {
      const offset = 7 - index;
      const start = addDays(currentWeekStart, -offset * 7);
      const end = addDays(start, 7);
      return {
        key: start.toISOString(),
        label: formatShortDate(start),
        rangeLabel: `${formatShortDate(start)} - ${formatShortDate(addDays(end, -1))}`,
        start,
        end,
      };
    });
  }

  const currentMonthStart = startOfMonth(now);
  return Array.from({ length: 6 }, (_, index) => {
    const offset = 5 - index;
    const start = addMonths(currentMonthStart, -offset);
    const end = addMonths(start, 1);
    return {
      key: start.toISOString(),
      label: `${start.getMonth() + 1}月`,
      rangeLabel: formatMonthLabel(start),
      start,
      end,
    };
  });
}

export function getBucketIndexForDateKey(dateKey: string, buckets: TimeBucket[]) {
  const target = atLocalMidday(dateKey);
  return buckets.findIndex(
    (bucket) => target.getTime() >= bucket.start.getTime() && target.getTime() < bucket.end.getTime()
  );
}

export function calcSleepHours(bedTime: string, wakeTime: string) {
  const [bedHour, bedMinute] = bedTime.split(":").map(Number);
  const [wakeHour, wakeMinute] = wakeTime.split(":").map(Number);
  let hours = wakeHour - bedHour + (wakeMinute - bedMinute) / 60;
  if (hours < 0) hours += 24;
  return Math.round(hours * 10) / 10;
}

export function formatHours(hours: number) {
  return `${hours.toFixed(hours >= 10 ? 0 : 1)}h`;
}

export function formatDelta(value: number, digits = 1) {
  if (!Number.isFinite(value)) return "0";
  const normalized =
    Math.abs(value) >= 10 ? value.toFixed(0) : value.toFixed(digits);
  return `${value > 0 ? "+" : ""}${normalized}`;
}

export function clampPercent(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}
