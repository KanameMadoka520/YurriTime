/**
 * YurriTime Data Store (Zustand + localStorage persistence)
 * Manages: Algorithm training, Schedule, Pomodoro, Dashboard data
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";

// ===== Types =====

export interface ContestRecord {
  id: string;
  date: string; // ISO date
  platform: "codeforces" | "atcoder" | "leetcode";
  type: string; // Div.1, Div.2, Div.3, Edu, etc.
  solved: number;
  ratingBefore: number;
  ratingAfter: number;
  ratingChange: number;
  notes: string;
}

export interface ProblemRecord {
  id: string;
  date: string;
  title: string;
  link: string;
  difficulty: number; // 800, 1000, 1200, ...
  tags: string[];
  status: "AC" | "WA" | "TLE" | "RE" | "MLE";
  notes: string;
}

export interface DailyGoal {
  date: string; // ISO date
  targetProblems: number;
  completedProblems: number;
}

export interface ScheduleBlock {
  id: string;
  title: string;
  category: "study" | "algorithm" | "dl" | "exercise" | "sleep" | "meal" | "break" | "other";
  dayOfWeek: number; // 0=Sun, 1=Mon, ...6=Sat
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
  color: string;
}

export interface PomodoroSession {
  id: string;
  date: string;
  startTime: string;
  duration: number; // minutes
  category: "algorithm" | "dl" | "research" | "reading" | "other";
  taskNote: string;
  completed: boolean;
}

export interface SleepRecord {
  id: string;
  date: string;
  bedTime: string; // HH:mm
  wakeTime: string; // HH:mm
  napMinutes: number;
  quality: number; // 1-5
}

// ===== Store =====

interface AppState {
  // Algorithm Training
  contests: ContestRecord[];
  problems: ProblemRecord[];
  dailyGoals: DailyGoal[];
  addContest: (c: Omit<ContestRecord, "id">) => void;
  removeContest: (id: string) => void;
  addProblem: (p: Omit<ProblemRecord, "id">) => void;
  removeProblem: (id: string) => void;
  setDailyGoal: (date: string, target: number) => void;
  completeProblemForDay: (date: string) => void;

  // Schedule
  scheduleBlocks: ScheduleBlock[];
  addScheduleBlock: (b: Omit<ScheduleBlock, "id">) => void;
  removeScheduleBlock: (id: string) => void;
  updateScheduleBlock: (id: string, updates: Partial<ScheduleBlock>) => void;

  // Pomodoro
  pomodoroSessions: PomodoroSession[];
  addPomodoroSession: (s: Omit<PomodoroSession, "id">) => void;
  pomodoroSettings: {
    workMinutes: number;
    breakMinutes: number;
    dailyTarget: number;
  };
  updatePomodoroSettings: (s: Partial<AppState["pomodoroSettings"]>) => void;

  // Sleep
  sleepRecords: SleepRecord[];
  addSleepRecord: (r: Omit<SleepRecord, "id">) => void;
  removeSleepRecord: (id: string) => void;
}

const genId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

// Default schedule template
const defaultScheduleBlocks: ScheduleBlock[] = [
  { id: "s1", title: "起床 & 早餐", category: "meal", dayOfWeek: 1, startHour: 6, startMinute: 30, endHour: 7, endMinute: 30, color: "#f59e0b" },
  { id: "s2", title: "算法训练", category: "algorithm", dayOfWeek: 1, startHour: 19, startMinute: 30, endHour: 22, endMinute: 30, color: "#4f46e5" },
  { id: "s3", title: "起床 & 早餐", category: "meal", dayOfWeek: 2, startHour: 6, startMinute: 30, endHour: 7, endMinute: 30, color: "#f59e0b" },
  { id: "s4", title: "算法训练", category: "algorithm", dayOfWeek: 2, startHour: 19, startMinute: 30, endHour: 22, endMinute: 30, color: "#4f46e5" },
  { id: "s5", title: "跑步", category: "exercise", dayOfWeek: 2, startHour: 18, startMinute: 0, endHour: 19, endMinute: 0, color: "#059669" },
  { id: "s6", title: "起床 & 早餐", category: "meal", dayOfWeek: 3, startHour: 6, startMinute: 30, endHour: 7, endMinute: 30, color: "#f59e0b" },
  { id: "s7", title: "算法训练", category: "algorithm", dayOfWeek: 3, startHour: 19, startMinute: 30, endHour: 22, endMinute: 30, color: "#4f46e5" },
  { id: "s8", title: "起床 & 早餐", category: "meal", dayOfWeek: 4, startHour: 6, startMinute: 30, endHour: 7, endMinute: 30, color: "#f59e0b" },
  { id: "s9", title: "算法训练", category: "algorithm", dayOfWeek: 4, startHour: 19, startMinute: 30, endHour: 22, endMinute: 30, color: "#4f46e5" },
  { id: "s10", title: "力量训练", category: "exercise", dayOfWeek: 4, startHour: 18, startMinute: 0, endHour: 19, endMinute: 0, color: "#059669" },
  { id: "s11", title: "起床 & 早餐", category: "meal", dayOfWeek: 5, startHour: 6, startMinute: 30, endHour: 7, endMinute: 30, color: "#f59e0b" },
  { id: "s12", title: "深度学习", category: "dl", dayOfWeek: 5, startHour: 19, startMinute: 30, endHour: 22, endMinute: 30, color: "#7c3aed" },
  { id: "s13", title: "深度学习", category: "dl", dayOfWeek: 6, startHour: 9, startMinute: 0, endHour: 12, endMinute: 0, color: "#7c3aed" },
  { id: "s14", title: "算法训练", category: "algorithm", dayOfWeek: 6, startHour: 14, startMinute: 0, endHour: 17, endMinute: 0, color: "#4f46e5" },
  { id: "s15", title: "睡眠", category: "sleep", dayOfWeek: 0, startHour: 23, startMinute: 0, endHour: 23, endMinute: 59, color: "#6366f1" },
];

// Sample data for demo
const sampleContests: ContestRecord[] = [
  { id: "c1", date: "2026-01-15", platform: "codeforces", type: "Div.2", solved: 3, ratingBefore: 1200, ratingAfter: 1245, ratingChange: 45, notes: "A/B/C solved" },
  { id: "c2", date: "2026-01-22", platform: "codeforces", type: "Edu", solved: 2, ratingBefore: 1245, ratingAfter: 1230, ratingChange: -15, notes: "Stuck on C" },
  { id: "c3", date: "2026-02-05", platform: "codeforces", type: "Div.2", solved: 4, ratingBefore: 1230, ratingAfter: 1310, ratingChange: 80, notes: "Best performance!" },
  { id: "c4", date: "2026-02-19", platform: "codeforces", type: "Div.3", solved: 5, ratingBefore: 1310, ratingAfter: 1355, ratingChange: 45, notes: "" },
  { id: "c5", date: "2026-03-01", platform: "codeforces", type: "Div.2", solved: 3, ratingBefore: 1355, ratingAfter: 1380, ratingChange: 25, notes: "" },
  { id: "c6", date: "2026-03-10", platform: "codeforces", type: "Edu", solved: 3, ratingBefore: 1380, ratingAfter: 1420, ratingChange: 40, notes: "DP improved" },
  { id: "c7", date: "2026-03-18", platform: "codeforces", type: "Div.2", solved: 4, ratingBefore: 1420, ratingAfter: 1465, ratingChange: 45, notes: "" },
];

const sampleProblems: ProblemRecord[] = [
  { id: "p1", date: "2026-03-20", title: "Two Sum", link: "https://codeforces.com/problemset/problem/1/A", difficulty: 800, tags: ["贪心"], status: "AC", notes: "" },
  { id: "p2", date: "2026-03-20", title: "DP Knapsack", link: "", difficulty: 1200, tags: ["DP"], status: "AC", notes: "" },
  { id: "p3", date: "2026-03-21", title: "Graph BFS", link: "", difficulty: 1400, tags: ["图论", "BFS"], status: "WA", notes: "边界条件没处理好" },
  { id: "p4", date: "2026-03-22", title: "Segment Tree", link: "", difficulty: 1600, tags: ["数据结构"], status: "AC", notes: "" },
  { id: "p5", date: "2026-03-23", title: "String Hash", link: "", difficulty: 1400, tags: ["字符串", "哈希"], status: "AC", notes: "" },
  { id: "p6", date: "2026-03-24", title: "Math GCD", link: "", difficulty: 1000, tags: ["数学"], status: "AC", notes: "" },
  { id: "p7", date: "2026-03-24", title: "Greedy Interval", link: "", difficulty: 1200, tags: ["贪心"], status: "AC", notes: "" },
  { id: "p8", date: "2026-03-25", title: "Tree DP", link: "", difficulty: 1800, tags: ["DP", "树"], status: "TLE", notes: "需要优化" },
];

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      // Algorithm Training
      contests: sampleContests,
      problems: sampleProblems,
      dailyGoals: [
        { date: "2026-03-25", targetProblems: 3, completedProblems: 1 },
      ],

      addContest: (c) =>
        set((s) => ({ contests: [...s.contests, { ...c, id: genId() }] })),
      removeContest: (id) =>
        set((s) => ({ contests: s.contests.filter((c) => c.id !== id) })),
      addProblem: (p) =>
        set((s) => ({ problems: [...s.problems, { ...p, id: genId() }] })),
      removeProblem: (id) =>
        set((s) => ({ problems: s.problems.filter((p) => p.id !== id) })),
      setDailyGoal: (date, target) =>
        set((s) => {
          const existing = s.dailyGoals.find((g) => g.date === date);
          if (existing) {
            return {
              dailyGoals: s.dailyGoals.map((g) =>
                g.date === date ? { ...g, targetProblems: target } : g
              ),
            };
          }
          return {
            dailyGoals: [
              ...s.dailyGoals,
              { date, targetProblems: target, completedProblems: 0 },
            ],
          };
        }),
      completeProblemForDay: (date) =>
        set((s) => {
          const existing = s.dailyGoals.find((g) => g.date === date);
          if (existing) {
            return {
              dailyGoals: s.dailyGoals.map((g) =>
                g.date === date
                  ? { ...g, completedProblems: g.completedProblems + 1 }
                  : g
              ),
            };
          }
          return {
            dailyGoals: [
              ...s.dailyGoals,
              { date, targetProblems: 3, completedProblems: 1 },
            ],
          };
        }),

      // Schedule
      scheduleBlocks: defaultScheduleBlocks,
      addScheduleBlock: (b) =>
        set((s) => ({
          scheduleBlocks: [...s.scheduleBlocks, { ...b, id: genId() }],
        })),
      removeScheduleBlock: (id) =>
        set((s) => ({
          scheduleBlocks: s.scheduleBlocks.filter((b) => b.id !== id),
        })),
      updateScheduleBlock: (id, updates) =>
        set((s) => ({
          scheduleBlocks: s.scheduleBlocks.map((b) =>
            b.id === id ? { ...b, ...updates } : b
          ),
        })),

      // Pomodoro
      pomodoroSessions: [],
      addPomodoroSession: (s_) =>
        set((s) => ({
          pomodoroSessions: [
            ...s.pomodoroSessions,
            { ...s_, id: genId() },
          ],
        })),
      pomodoroSettings: {
        workMinutes: 25,
        breakMinutes: 5,
        dailyTarget: 8,
      },
      updatePomodoroSettings: (updates) =>
        set((s) => ({
          pomodoroSettings: { ...s.pomodoroSettings, ...updates },
        })),

      // Sleep
      sleepRecords: [
        { id: "sl1", date: "2026-03-19", bedTime: "23:15", wakeTime: "06:45", napMinutes: 20, quality: 4 },
        { id: "sl2", date: "2026-03-20", bedTime: "23:30", wakeTime: "07:00", napMinutes: 0, quality: 3 },
        { id: "sl3", date: "2026-03-21", bedTime: "00:15", wakeTime: "07:30", napMinutes: 30, quality: 2 },
        { id: "sl4", date: "2026-03-22", bedTime: "23:00", wakeTime: "06:30", napMinutes: 15, quality: 5 },
        { id: "sl5", date: "2026-03-23", bedTime: "23:45", wakeTime: "07:00", napMinutes: 0, quality: 3 },
        { id: "sl6", date: "2026-03-24", bedTime: "23:10", wakeTime: "06:40", napMinutes: 20, quality: 4 },
      ],
      addSleepRecord: (r) =>
        set((s) => ({
          sleepRecords: [...s.sleepRecords, { ...r, id: genId() }],
        })),
      removeSleepRecord: (id) =>
        set((s) => ({
          sleepRecords: s.sleepRecords.filter((r) => r.id !== id),
        })),
    }),
    {
      name: "yurri-time-store",
    }
  )
);
