import { calcSleepHours } from "./review";

export type DashboardReviewSignalSeverity = "good" | "watch" | "critical";

export type DashboardReviewSignal = {
  id: string;
  label: string;
  detail: string;
  severity: DashboardReviewSignalSeverity;
  score: number;
};

export type DashboardReviewSignals = {
  headline: string;
  summary: string;
  severity: DashboardReviewSignalSeverity;
  signals: DashboardReviewSignal[];
  metrics: {
    weekProblems: number;
    previousWeekProblems: number;
    todayCompletedProblems: number;
    todayTargetProblems: number;
    todayPomodoros: number;
    avgSleepHours: number | null;
    weekContests: number;
  };
};

function toDateKey(value: Date) {
  return [
    value.getFullYear(),
    String(value.getMonth() + 1).padStart(2, "0"),
    String(value.getDate()).padStart(2, "0"),
  ].join("-");
}

function atLocalMidday(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, (month || 1) - 1, day || 1, 12);
}

function startOfWeek(value: Date) {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - date.getDay());
  return date;
}

function isWithinRange(dateKey: string, start: Date, end: Date) {
  const time = atLocalMidday(dateKey).getTime();
  return time >= start.getTime() && time < end.getTime();
}

function formatHours(value: number) {
  return `${value.toFixed(1)}h`;
}

function pickSeverity(signals: DashboardReviewSignal[]) {
  if (signals.some(signal => signal.severity === "critical")) {
    return "critical";
  }
  if (signals.some(signal => signal.severity === "watch")) {
    return "watch";
  }
  return "good";
}

export function buildDashboardReviewSignals(input: {
  now?: Date;
  problems: Array<{ date: string }>;
  contests: Array<{ date: string }>;
  pomodoroSessions: Array<{ date: string; completed: boolean }>;
  sleepRecords: Array<{ date: string; bedTime: string; wakeTime: string }>;
  dailyGoals: Array<{
    date: string;
    targetProblems: number;
    completedProblems: number;
  }>;
  weeklyProblemTarget?: number;
  dailyPomodoroTarget?: number;
  sleepTargetHours?: number;
}): DashboardReviewSignals {
  const now = input.now ?? new Date();
  const todayKey = toDateKey(now);
  const weekStart = startOfWeek(now);
  const previousWeekStart = new Date(weekStart);
  previousWeekStart.setDate(previousWeekStart.getDate() - 7);
  const nextWeekStart = new Date(weekStart);
  nextWeekStart.setDate(nextWeekStart.getDate() + 7);
  const weeklyProblemTarget = input.weeklyProblemTarget ?? 15;
  const dailyPomodoroTarget = input.dailyPomodoroTarget ?? 8;
  const sleepTargetHours = input.sleepTargetHours ?? 7;

  const weekProblems = input.problems.filter(problem =>
    isWithinRange(problem.date, weekStart, nextWeekStart)
  ).length;
  const previousWeekProblems = input.problems.filter(problem =>
    isWithinRange(problem.date, previousWeekStart, weekStart)
  ).length;
  const weekContests = input.contests.filter(contest =>
    isWithinRange(contest.date, weekStart, nextWeekStart)
  ).length;
  const todayGoal = input.dailyGoals.find(goal => goal.date === todayKey);
  const todayTargetProblems =
    todayGoal?.targetProblems ??
    Math.max(1, Math.ceil(weeklyProblemTarget / 7));
  const todayCompletedProblems = todayGoal?.completedProblems ?? 0;
  const todayPomodoros = input.pomodoroSessions.filter(
    session => session.date === todayKey && session.completed
  ).length;
  const weekSleepRecords = input.sleepRecords.filter(record =>
    isWithinRange(record.date, weekStart, nextWeekStart)
  );
  const avgSleepHours =
    weekSleepRecords.length === 0
      ? null
      : weekSleepRecords.reduce(
          (sum, record) =>
            sum + calcSleepHours(record.bedTime, record.wakeTime),
          0
        ) / weekSleepRecords.length;

  const signals: DashboardReviewSignal[] = [];

  if (avgSleepHours == null) {
    signals.push({
      id: "sleep-missing",
      label: "本周缺少睡眠记录",
      detail:
        "本周暂无睡眠记录，无法判断恢复状态，建议先补记睡眠再做节奏复盘。",
      severity: "watch",
      score: 85,
    });
  } else if (avgSleepHours < sleepTargetHours) {
    signals.push({
      id: "sleep-low",
      label: "睡眠偏低",
      detail: `本周平均睡眠 ${formatHours(avgSleepHours)}，低于 ${sleepTargetHours}h，建议复盘睡眠-专注联动。`,
      severity: "critical",
      score: 100,
    });
  }

  if (todayCompletedProblems < todayTargetProblems) {
    signals.push({
      id: "goal-gap",
      label: "今日目标有缺口",
      detail: `今日刷题 ${todayCompletedProblems}/${todayTargetProblems}，还差 ${todayTargetProblems - todayCompletedProblems} 题。`,
      severity: "watch",
      score: 90,
    });
  }

  if (todayPomodoros < Math.max(1, Math.ceil(dailyPomodoroTarget / 2))) {
    signals.push({
      id: "focus-low",
      label: "专注启动偏慢",
      detail: `今日完成番茄 ${todayPomodoros}/${dailyPomodoroTarget}，适合先启动一轮短专注。`,
      severity: "watch",
      score: 80,
    });
  }

  if (weekProblems === 0) {
    signals.push({
      id: "algorithm-empty",
      label: "本周还没有刷题",
      detail: "本周暂无算法训练记录，建议先补一条轻量题目或复盘阻塞原因。",
      severity: "watch",
      score: 70,
    });
  } else if (previousWeekProblems > 0 && weekProblems < previousWeekProblems) {
    signals.push({
      id: "algorithm-down",
      label: "刷题量下降",
      detail: `本周刷题 ${weekProblems} 题，较上周少 ${previousWeekProblems - weekProblems} 题。`,
      severity: "watch",
      score: 60,
    });
  }

  const prioritizedSignals = signals
    .sort((left, right) => right.score - left.score)
    .slice(0, 3);
  const severity = pickSeverity(prioritizedSignals);

  return {
    headline: prioritizedSignals.length === 0 ? "本周节奏稳定" : "本周建议复盘",
    summary:
      prioritizedSignals.length === 0
        ? "算法、专注和睡眠没有明显预警，可以继续保持当前节奏。"
        : prioritizedSignals.map(signal => signal.label).join(" / "),
    severity,
    signals: prioritizedSignals,
    metrics: {
      weekProblems,
      previousWeekProblems,
      todayCompletedProblems,
      todayTargetProblems,
      todayPomodoros,
      avgSleepHours,
      weekContests,
    },
  };
}
