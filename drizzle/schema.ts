import {
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
  boolean,
  float,
} from "drizzle-orm/mysql-core";

// ===== Core User Table =====
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ===== Algorithm Training: Contest Records =====
export const contests = mysqlTable("contests", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  date: varchar("date", { length: 10 }).notNull(), // YYYY-MM-DD
  platform: varchar("platform", { length: 32 }).notNull(), // codeforces, atcoder, leetcode
  type: varchar("type", { length: 64 }).notNull(), // Div.1, Div.2, Edu, etc.
  solved: int("solved").notNull().default(0),
  ratingBefore: int("ratingBefore").notNull().default(0),
  ratingAfter: int("ratingAfter").notNull().default(0),
  ratingChange: int("ratingChange").notNull().default(0),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Contest = typeof contests.$inferSelect;
export type InsertContest = typeof contests.$inferInsert;

// ===== Algorithm Training: Problem Records =====
export const problems = mysqlTable("problems", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  date: varchar("date", { length: 10 }).notNull(),
  title: varchar("title", { length: 256 }).notNull(),
  link: text("link"),
  difficulty: int("difficulty").notNull().default(800),
  tags: text("tags"), // JSON array stored as text
  status: varchar("status", { length: 8 }).notNull().default("AC"), // AC, WA, TLE, RE, MLE
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Problem = typeof problems.$inferSelect;
export type InsertProblem = typeof problems.$inferInsert;

// ===== Daily Goals =====
export const dailyGoals = mysqlTable("daily_goals", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  date: varchar("date", { length: 10 }).notNull(),
  targetProblems: int("targetProblems").notNull().default(3),
  completedProblems: int("completedProblems").notNull().default(0),
});

export type DailyGoal = typeof dailyGoals.$inferSelect;
export type InsertDailyGoal = typeof dailyGoals.$inferInsert;

// ===== Schedule Blocks =====
export const scheduleBlocks = mysqlTable("schedule_blocks", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  title: varchar("title", { length: 256 }).notNull(),
  category: varchar("category", { length: 32 }).notNull(), // study, algorithm, dl, exercise, sleep, meal, break, other
  dayOfWeek: int("dayOfWeek").notNull(), // 0=Sun, 1=Mon, ...6=Sat
  startHour: int("startHour").notNull(),
  startMinute: int("startMinute").notNull(),
  endHour: int("endHour").notNull(),
  endMinute: int("endMinute").notNull(),
  color: varchar("color", { length: 16 }).notNull().default("#4f46e5"),
});

export type ScheduleBlock = typeof scheduleBlocks.$inferSelect;
export type InsertScheduleBlock = typeof scheduleBlocks.$inferInsert;

// ===== Pomodoro Sessions =====
export const pomodoroSessions = mysqlTable("pomodoro_sessions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  date: varchar("date", { length: 10 }).notNull(),
  startTime: varchar("startTime", { length: 8 }).notNull(),
  duration: int("duration").notNull(), // minutes
  category: varchar("category", { length: 32 }).notNull(), // algorithm, dl, research, reading, other
  taskNote: text("taskNote"),
  completed: boolean("completed").notNull().default(false),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type PomodoroSession = typeof pomodoroSessions.$inferSelect;
export type InsertPomodoroSession = typeof pomodoroSessions.$inferInsert;

// ===== Sleep Records =====
export const sleepRecords = mysqlTable("sleep_records", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  date: varchar("date", { length: 10 }).notNull(),
  bedTime: varchar("bedTime", { length: 8 }).notNull(), // HH:mm
  wakeTime: varchar("wakeTime", { length: 8 }).notNull(), // HH:mm
  napMinutes: int("napMinutes").notNull().default(0),
  quality: int("quality").notNull().default(3), // 1-5
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type SleepRecord = typeof sleepRecords.$inferSelect;
export type InsertSleepRecord = typeof sleepRecords.$inferInsert;

// ===== Custom Records =====
export const customRecords = mysqlTable("custom_records", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  date: varchar("date", { length: 10 }).notNull(),
  recordType: varchar("recordType", { length: 64 }).notNull(),
  title: varchar("title", { length: 256 }).notNull(),
  value: float("value"),
  unit: varchar("unit", { length: 32 }),
  tags: text("tags"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type CustomRecord = typeof customRecords.$inferSelect;
export type InsertCustomRecord = typeof customRecords.$inferInsert;

// ===== User Files (S3 Storage) =====
export const userFiles = mysqlTable("user_files", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  filename: varchar("filename", { length: 512 }).notNull(),
  fileKey: varchar("fileKey", { length: 512 }).notNull(),
  url: text("url").notNull(),
  mimeType: varchar("mimeType", { length: 128 }),
  size: int("size").notNull().default(0), // bytes
  category: varchar("category", { length: 64 }), // notes, screenshot, attachment, etc.
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type UserFile = typeof userFiles.$inferSelect;
export type InsertUserFile = typeof userFiles.$inferInsert;

// ===== User Settings (key-value) =====
export const userSettings = mysqlTable("user_settings", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  settingKey: varchar("settingKey", { length: 128 }).notNull(),
  settingValue: text("settingValue"),
});

export type UserSetting = typeof userSettings.$inferSelect;
export type InsertUserSetting = typeof userSettings.$inferInsert;
