import type { AiRunRecord } from "@shared/ai";

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function getLocalDateParts(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
  };
}

export function getAiRunDateKey(value: string) {
  const parts = getLocalDateParts(value);
  if (!parts) {
    return value.slice(0, 10);
  }
  return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}`;
}

export function formatAiRunDateLabel(dateKey: string) {
  const date = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return dateKey;
  }

  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  }).format(date);
}

export function groupAiRunsByDate(runs: AiRunRecord[]) {
  const groups = new Map<
    string,
    {
      dateKey: string;
      label: string;
      runs: AiRunRecord[];
    }
  >();

  for (const run of runs) {
    const dateKey = getAiRunDateKey(run.createdAt);
    const group = groups.get(dateKey) ?? {
      dateKey,
      label: formatAiRunDateLabel(dateKey),
      runs: [],
    };
    group.runs.push(run);
    groups.set(dateKey, group);
  }

  return Array.from(groups.values())
    .sort((left, right) => right.dateKey.localeCompare(left.dateKey))
    .map(group => ({
      ...group,
      runs: [...group.runs].sort((left, right) =>
        right.createdAt.localeCompare(left.createdAt)
      ),
    }));
}
