import { eq, and, desc, asc, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2";
import type { Pool } from "mysql2";
import type {
  PoolConnection as MysqlPoolConnection,
  RowDataPacket,
} from "mysql2/promise";
import {
  InsertUser,
  users,
  contests,
  InsertContest,
  customRecords,
  InsertCustomRecord,
  problems,
  InsertProblem,
  dailyGoals,
  InsertDailyGoal,
  scheduleBlocks,
  InsertScheduleBlock,
  pomodoroSessions,
  InsertPomodoroSession,
  sleepRecords,
  InsertSleepRecord,
  userFiles,
  InsertUserFile,
  userSettings,
  InsertUserSetting,
} from "../drizzle/schema";
import { ENV } from "./_core/env";
import * as localDb from "./localDb";
import { rewriteStoredFileUrls } from "./storage";
import {
  systemDatabaseHealthSchema,
  type SystemDatabaseHealth,
} from "../shared/system";

let _db: ReturnType<typeof drizzle> | null = null;
let _pool: Pool | null = null;
const localAutomationQueues = new Map<string, Promise<void>>();

function nowIso() {
  return new Date().toISOString();
}

function hashString(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 33 + value.charCodeAt(index)) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

function resolveAutomationLockNamespace() {
  if (!ENV.databaseUrl) return "yurritime:local:automation:v1";
  try {
    const parsed = new URL(ENV.databaseUrl);
    const databaseName = parsed.pathname.replace(/^\/+/, "").split("/")[0];
    return `yurritime:${databaseName || "database"}:automation:v1`;
  } catch {
    return "yurritime:database:automation:v1";
  }
}

function toMysqlLockName(value: string) {
  if (value.length <= 64) return value;
  return `${value.slice(0, 55)}:${hashString(value)}`;
}

const AUTOMATION_LOCK_NAMESPACE = resolveAutomationLockNamespace();
const AUTOMATION_SCHEDULER_LOCK_NAME = toMysqlLockName(
  `${AUTOMATION_LOCK_NAMESPACE}:scheduler`
);

function getAutomationUserLockName(userId: number) {
  return toMysqlLockName(`${AUTOMATION_LOCK_NAMESPACE}:user:${userId}`);
}

async function getMysqlPromisePool() {
  await getDb();
  if (!_pool) {
    throw new Error("Database not available");
  }
  return _pool.promise();
}

async function readScalarNumber(
  connection: Pick<MysqlPoolConnection, "query">,
  sql: string,
  params: unknown[],
  field: string
) {
  const [rows] = await connection.query<RowDataPacket[]>(sql, params);
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const value = rows[0]?.[field];
  if (value == null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

async function releaseNamedLock(
  connection: Pick<MysqlPoolConnection, "query">,
  lockName: string
) {
  try {
    await readScalarNumber(
      connection,
      "SELECT RELEASE_LOCK(?) AS released",
      [lockName],
      "released"
    );
  } catch (error) {
    console.warn(
      `[Database] Failed to release advisory lock ${lockName}:`,
      error
    );
  }
}

async function withLocalSerializedTask<T>(
  key: string,
  task: () => Promise<T>
): Promise<T> {
  const previous = localAutomationQueues.get(key) ?? Promise.resolve();
  let resolveCurrent!: (value: void | PromiseLike<void>) => void;
  const current = new Promise<void>(resolve => {
    resolveCurrent = resolve;
  });
  const queueTail = previous.catch(() => undefined).then(() => current);
  localAutomationQueues.set(key, queueTail);

  await previous.catch(() => undefined);

  try {
    return await task();
  } finally {
    resolveCurrent(undefined);
    if (localAutomationQueues.get(key) === queueTail) {
      localAutomationQueues.delete(key);
    }
  }
}

export type AutomationSchedulerOwnershipHandle = {
  ownerId: string;
  lockName: string;
  connectionId: string | null;
  acquiredAt: string;
  isHeld: () => Promise<boolean>;
  release: () => Promise<void>;
};

export type AutomationSchedulerOwnershipSnapshot = {
  lockName: string;
  ownerConnectionId: string | null;
  observedAt: string;
};

export async function getDb() {
  if (ENV.useLocalServerData) return null;
  if (_db) return _db;

  const databaseUrl = ENV.databaseUrl;
  if (!databaseUrl) return null;

  try {
    _pool = mysql.createPool(databaseUrl);
    _db = drizzle(_pool);
  } catch (error) {
    console.warn("[Database] Failed to initialize:", error);
    _db = null;
    _pool = null;
  }

  return _db;
}

export async function listLocalAuthUsers() {
  return localDb.listLocalAuthUsers();
}

export async function listUserIds() {
  if (ENV.useLocalServerData) {
    return localDb.listLocalUserIds();
  }
  const db = await getDb();
  if (!db) return [];
  const rows = await db.select({ id: users.id }).from(users);
  return rows.map(row => row.id);
}

export async function registerLocalAuthUser(input: {
  username: string;
  name?: string;
  password: string;
}) {
  return localDb.registerLocalAuthUser(input);
}

export async function loginLocalAuthUser(input: {
  username: string;
  password: string;
}) {
  return localDb.loginLocalAuthUser(input);
}

export async function authenticateLocalRequest(
  req: Parameters<typeof localDb.authenticateLocalRequest>[0]
) {
  return localDb.authenticateLocalRequest(req);
}

export async function logoutLocalRequest(
  req: Parameters<typeof localDb.logoutLocalRequest>[0]
) {
  return localDb.logoutLocalRequest(req);
}

export async function exportUserData(userId: number) {
  return localDb.exportUserData(userId);
}

export async function getUserImportCounts(userId: number) {
  return localDb.getUserImportCounts(userId);
}

export function validateUserDataImportPayload(payload: unknown) {
  return localDb.validateUserDataImportPayload(payload);
}

export async function importUserData(
  userId: number,
  payload: Parameters<typeof localDb.importUserData>[1],
  mode: Parameters<typeof localDb.importUserData>[2]
) {
  return localDb.importUserData(userId, payload, mode);
}

export async function createLocalBackup(label?: string) {
  return localDb.createLocalBackup(label);
}

export async function listLocalBackups() {
  return localDb.listLocalBackups();
}

export async function auditLocalBackups() {
  return localDb.auditLocalBackups();
}

export async function exportLocalBackupPayload(filename: string) {
  return localDb.exportLocalBackupPayload(filename);
}

export async function importLocalBackupPayload(
  payload: unknown,
  label?: string
) {
  return localDb.importLocalBackupPayload(payload, label);
}

export async function inspectLocalBackup(filename: string) {
  return localDb.inspectLocalBackup(filename);
}

export async function deleteLocalBackup(filename: string) {
  return localDb.deleteLocalBackup(filename);
}

export async function restoreLocalBackup(filename: string) {
  return localDb.restoreLocalBackup(filename);
}

// ===== User Helpers =====
export async function upsertUser(user: InsertUser): Promise<void> {
  if (ENV.useLocalServerData) {
    return localDb.upsertUser(user);
  }
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }
  try {
    const values: InsertUser = { openId: user.openId };
    const updateSet: Record<string, unknown> = {};
    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];
    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };
    textFields.forEach(assignNullable);
    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = "admin";
      updateSet.role = "admin";
    }
    if (!values.lastSignedIn) values.lastSignedIn = new Date();
    if (Object.keys(updateSet).length === 0)
      updateSet.lastSignedIn = new Date();
    await db
      .insert(users)
      .values(values)
      .onDuplicateKeyUpdate({ set: updateSet });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  if (ENV.useLocalServerData) {
    return localDb.getUserByOpenId(openId);
  }
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(users)
    .where(eq(users.openId, openId))
    .limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ===== Contest Helpers =====
export async function getContests(userId: number) {
  if (ENV.useLocalServerData) {
    return localDb.getContests(userId);
  }
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(contests)
    .where(eq(contests.userId, userId))
    .orderBy(desc(contests.date));
}

export async function addContest(data: InsertContest) {
  if (ENV.useLocalServerData) {
    return localDb.addContest(data);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(contests).values(data);
  return { id: result[0].insertId };
}

export async function updateContest(
  id: number,
  userId: number,
  updates: Partial<InsertContest>
) {
  if (ENV.useLocalServerData) {
    return localDb.updateContest(id, userId, updates);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(contests)
    .set(updates)
    .where(and(eq(contests.id, id), eq(contests.userId, userId)));
}

export async function deleteContest(id: number, userId: number) {
  if (ENV.useLocalServerData) {
    return localDb.deleteContest(id, userId);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .delete(contests)
    .where(and(eq(contests.id, id), eq(contests.userId, userId)));
}

// ===== Problem Helpers =====
export async function getProblems(userId: number) {
  if (ENV.useLocalServerData) {
    return localDb.getProblems(userId);
  }
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(problems)
    .where(eq(problems.userId, userId))
    .orderBy(desc(problems.date));
}

export async function addProblem(data: InsertProblem) {
  if (ENV.useLocalServerData) {
    return localDb.addProblem(data);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(problems).values(data);
  return { id: result[0].insertId };
}

export async function updateProblem(
  id: number,
  userId: number,
  updates: Partial<InsertProblem>
) {
  if (ENV.useLocalServerData) {
    return localDb.updateProblem(id, userId, updates);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(problems)
    .set(updates)
    .where(and(eq(problems.id, id), eq(problems.userId, userId)));
}

export async function deleteProblem(id: number, userId: number) {
  if (ENV.useLocalServerData) {
    return localDb.deleteProblem(id, userId);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .delete(problems)
    .where(and(eq(problems.id, id), eq(problems.userId, userId)));
}

// ===== Custom Record Helpers =====
export async function getCustomRecords(userId: number) {
  if (ENV.useLocalServerData) {
    return localDb.getCustomRecords(userId);
  }
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(customRecords)
    .where(eq(customRecords.userId, userId))
    .orderBy(desc(customRecords.date));
}

export async function getCustomRecordsByIds(
  userId: number,
  recordIds: number[]
) {
  if (ENV.useLocalServerData) {
    return localDb.getCustomRecordsByIds(userId, recordIds);
  }
  if (recordIds.length === 0) return [];

  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(customRecords)
    .where(
      and(
        eq(customRecords.userId, userId),
        inArray(customRecords.id, recordIds)
      )
    )
    .orderBy(desc(customRecords.date));
}

export async function addCustomRecord(data: InsertCustomRecord) {
  if (ENV.useLocalServerData) {
    return localDb.addCustomRecord(data);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(customRecords).values(data);
  return { id: result[0].insertId };
}

export async function updateCustomRecord(
  id: number,
  userId: number,
  updates: Partial<InsertCustomRecord>
) {
  if (ENV.useLocalServerData) {
    return localDb.updateCustomRecord(id, userId, updates);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(customRecords)
    .set(updates)
    .where(and(eq(customRecords.id, id), eq(customRecords.userId, userId)));
}

export async function deleteCustomRecord(id: number, userId: number) {
  if (ENV.useLocalServerData) {
    return localDb.deleteCustomRecord(id, userId);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .delete(customRecords)
    .where(and(eq(customRecords.id, id), eq(customRecords.userId, userId)));
}

// ===== Daily Goal Helpers =====
export async function getDailyGoals(userId: number) {
  if (ENV.useLocalServerData) {
    return localDb.getDailyGoals(userId);
  }
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(dailyGoals)
    .where(eq(dailyGoals.userId, userId))
    .orderBy(desc(dailyGoals.date));
}

export async function getDailyGoalByDate(userId: number, date: string) {
  if (ENV.useLocalServerData) {
    return localDb.getDailyGoalByDate(userId, date);
  }
  const db = await getDb();
  if (!db) return null;
  const result = await db
    .select()
    .from(dailyGoals)
    .where(and(eq(dailyGoals.userId, userId), eq(dailyGoals.date, date)))
    .limit(1);
  return result.length > 0 ? result[0] : null;
}

export async function upsertDailyGoal(
  userId: number,
  date: string,
  target: number
) {
  if (ENV.useLocalServerData) {
    return localDb.upsertDailyGoal(userId, date, target);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const existing = await db
    .select()
    .from(dailyGoals)
    .where(and(eq(dailyGoals.userId, userId), eq(dailyGoals.date, date)))
    .limit(1);
  if (existing.length > 0) {
    await db
      .update(dailyGoals)
      .set({ targetProblems: target })
      .where(eq(dailyGoals.id, existing[0].id));
    return existing[0].id;
  }
  const result = await db
    .insert(dailyGoals)
    .values({ userId, date, targetProblems: target, completedProblems: 0 });
  return result[0].insertId;
}

export async function incrementDailyGoalCompleted(
  userId: number,
  date: string
) {
  if (ENV.useLocalServerData) {
    return localDb.incrementDailyGoalCompleted(userId, date);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const existing = await db
    .select()
    .from(dailyGoals)
    .where(and(eq(dailyGoals.userId, userId), eq(dailyGoals.date, date)))
    .limit(1);
  if (existing.length > 0) {
    await db
      .update(dailyGoals)
      .set({ completedProblems: existing[0].completedProblems + 1 })
      .where(eq(dailyGoals.id, existing[0].id));
  } else {
    await db
      .insert(dailyGoals)
      .values({ userId, date, targetProblems: 3, completedProblems: 1 });
  }
}

export async function updateDailyGoal(
  id: number,
  userId: number,
  updates: {
    date?: string;
    targetProblems?: number;
    completedProblems?: number;
  }
) {
  if (ENV.useLocalServerData) {
    return localDb.updateDailyGoal(id, userId, updates);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(dailyGoals)
    .set(updates)
    .where(and(eq(dailyGoals.id, id), eq(dailyGoals.userId, userId)));
}

export async function deleteDailyGoal(id: number, userId: number) {
  if (ENV.useLocalServerData) {
    return localDb.deleteDailyGoal(id, userId);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .delete(dailyGoals)
    .where(and(eq(dailyGoals.id, id), eq(dailyGoals.userId, userId)));
}

// ===== Schedule Block Helpers =====
export async function getScheduleBlocks(userId: number) {
  if (ENV.useLocalServerData) {
    return localDb.getScheduleBlocks(userId);
  }
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(scheduleBlocks)
    .where(eq(scheduleBlocks.userId, userId))
    .orderBy(asc(scheduleBlocks.dayOfWeek), asc(scheduleBlocks.startHour));
}

export async function addScheduleBlock(data: InsertScheduleBlock) {
  if (ENV.useLocalServerData) {
    return localDb.addScheduleBlock(data);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(scheduleBlocks).values(data);
  return { id: result[0].insertId };
}

export async function updateScheduleBlock(
  id: number,
  userId: number,
  updates: Partial<InsertScheduleBlock>
) {
  if (ENV.useLocalServerData) {
    return localDb.updateScheduleBlock(id, userId, updates);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(scheduleBlocks)
    .set(updates)
    .where(and(eq(scheduleBlocks.id, id), eq(scheduleBlocks.userId, userId)));
}

export async function deleteScheduleBlock(id: number, userId: number) {
  if (ENV.useLocalServerData) {
    return localDb.deleteScheduleBlock(id, userId);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .delete(scheduleBlocks)
    .where(and(eq(scheduleBlocks.id, id), eq(scheduleBlocks.userId, userId)));
}

// ===== Pomodoro Session Helpers =====
export async function getPomodoroSessions(userId: number) {
  if (ENV.useLocalServerData) {
    return localDb.getPomodoroSessions(userId);
  }
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(pomodoroSessions)
    .where(eq(pomodoroSessions.userId, userId))
    .orderBy(desc(pomodoroSessions.date));
}

export async function addPomodoroSession(data: InsertPomodoroSession) {
  if (ENV.useLocalServerData) {
    return localDb.addPomodoroSession(data);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(pomodoroSessions).values(data);
  return { id: result[0].insertId };
}

export async function deletePomodoroSession(id: number, userId: number) {
  if (ENV.useLocalServerData) {
    return localDb.deletePomodoroSession(id, userId);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .delete(pomodoroSessions)
    .where(
      and(eq(pomodoroSessions.id, id), eq(pomodoroSessions.userId, userId))
    );
}

// ===== Sleep Record Helpers =====
export async function getSleepRecords(userId: number) {
  if (ENV.useLocalServerData) {
    return localDb.getSleepRecords(userId);
  }
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(sleepRecords)
    .where(eq(sleepRecords.userId, userId))
    .orderBy(desc(sleepRecords.date));
}

export async function addSleepRecord(data: InsertSleepRecord) {
  if (ENV.useLocalServerData) {
    return localDb.addSleepRecord(data);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(sleepRecords).values(data);
  return { id: result[0].insertId };
}

export async function updateSleepRecord(
  id: number,
  userId: number,
  updates: Partial<InsertSleepRecord>
) {
  if (ENV.useLocalServerData) {
    return localDb.updateSleepRecord(id, userId, updates);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(sleepRecords)
    .set(updates)
    .where(and(eq(sleepRecords.id, id), eq(sleepRecords.userId, userId)));
}

export async function deleteSleepRecord(id: number, userId: number) {
  if (ENV.useLocalServerData) {
    return localDb.deleteSleepRecord(id, userId);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .delete(sleepRecords)
    .where(and(eq(sleepRecords.id, id), eq(sleepRecords.userId, userId)));
}

// ===== User File Helpers =====
export async function getUserFiles(userId: number) {
  if (ENV.useLocalServerData) {
    return localDb.getUserFiles(userId);
  }
  const db = await getDb();
  if (!db) return [];
  return rewriteStoredFileUrls(
    await db
      .select()
      .from(userFiles)
      .where(eq(userFiles.userId, userId))
      .orderBy(desc(userFiles.createdAt))
  );
}

export async function addUserFile(data: InsertUserFile) {
  if (ENV.useLocalServerData) {
    return localDb.addUserFile(data);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(userFiles).values(data);
  return { id: result[0].insertId };
}

export async function getUserFileById(id: number, userId: number) {
  if (ENV.useLocalServerData) {
    return localDb.getUserFileById(id, userId);
  }
  const db = await getDb();
  if (!db) return null;
  const result = await db
    .select()
    .from(userFiles)
    .where(and(eq(userFiles.id, id), eq(userFiles.userId, userId)))
    .limit(1);
  return result.length > 0 ? rewriteStoredFileUrls(result)[0] ?? null : null;
}

export async function getUserFileByKey(fileKey: string, userId: number) {
  if (ENV.useLocalServerData) {
    return localDb.getUserFileByKey(fileKey, userId);
  }
  const db = await getDb();
  if (!db) return null;
  const result = await db
    .select()
    .from(userFiles)
    .where(and(eq(userFiles.userId, userId), eq(userFiles.fileKey, fileKey)))
    .limit(1);
  return result.length > 0 ? rewriteStoredFileUrls(result)[0] ?? null : null;
}

export async function deleteUserFile(id: number, userId: number) {
  if (ENV.useLocalServerData) {
    return localDb.deleteUserFile(id, userId);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .delete(userFiles)
    .where(and(eq(userFiles.id, id), eq(userFiles.userId, userId)));
}

// ===== User Settings Helpers =====
export async function getUserSetting(userId: number, key: string) {
  if (ENV.useLocalServerData) {
    return localDb.getUserSetting(userId, key);
  }
  const db = await getDb();
  if (!db) return null;
  const result = await db
    .select()
    .from(userSettings)
    .where(
      and(eq(userSettings.userId, userId), eq(userSettings.settingKey, key))
    )
    .limit(1);
  return result.length > 0 ? result[0].settingValue : null;
}

export async function setUserSetting(
  userId: number,
  key: string,
  value: string
) {
  if (ENV.useLocalServerData) {
    return localDb.setUserSetting(userId, key, value);
  }
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const existing = await db
    .select()
    .from(userSettings)
    .where(
      and(eq(userSettings.userId, userId), eq(userSettings.settingKey, key))
    )
    .limit(1);
  if (existing.length > 0) {
    await db
      .update(userSettings)
      .set({ settingValue: value })
      .where(eq(userSettings.id, existing[0].id));
  } else {
    await db
      .insert(userSettings)
      .values({ userId, settingKey: key, settingValue: value });
  }
}

export async function withAutomationUserLock<T>(
  userId: number,
  task: () => Promise<T>,
  input?: {
    timeoutSeconds?: number;
    onUnavailable?: () => Promise<T> | T;
  }
): Promise<T> {
  const lockName = getAutomationUserLockName(userId);

  if (ENV.useLocalServerData) {
    return withLocalSerializedTask(lockName, task);
  }

  const pool = await getMysqlPromisePool();
  const connection = await pool.getConnection();
  let acquired = false;

  try {
    const lockResult = await readScalarNumber(
      connection,
      "SELECT GET_LOCK(?, ?) AS acquired",
      [lockName, input?.timeoutSeconds ?? 1],
      "acquired"
    );

    if (lockResult !== 1) {
      if (input?.onUnavailable) {
        return await input.onUnavailable();
      }
      throw new Error(`Automation state is busy for user ${userId}`);
    }

    acquired = true;
    return await task();
  } finally {
    if (acquired) {
      await releaseNamedLock(connection, lockName);
    }
    connection.release();
  }
}

export async function acquireAutomationSchedulerOwnership(input?: {
  ownerId?: string;
  timeoutSeconds?: number;
}): Promise<AutomationSchedulerOwnershipHandle | null> {
  if (ENV.useLocalServerData) {
    const acquiredAt = nowIso();
    return {
      ownerId: input?.ownerId ?? "local-server",
      lockName: AUTOMATION_SCHEDULER_LOCK_NAME,
      connectionId: null,
      acquiredAt,
      isHeld: async () => true,
      release: async () => undefined,
    };
  }

  const pool = await getMysqlPromisePool();
  const connection = await pool.getConnection();
  let ownedByHandle = false;
  let released = false;

  try {
    const lockResult = await readScalarNumber(
      connection,
      "SELECT GET_LOCK(?, ?) AS acquired",
      [AUTOMATION_SCHEDULER_LOCK_NAME, input?.timeoutSeconds ?? 0],
      "acquired"
    );

    if (lockResult !== 1) {
      return null;
    }

    ownedByHandle = true;
    const acquiredAt = nowIso();
    const connectionId = await readScalarNumber(
      connection,
      "SELECT CONNECTION_ID() AS connectionId",
      [],
      "connectionId"
    );

    const release = async () => {
      if (released) return;
      released = true;
      try {
        await releaseNamedLock(connection, AUTOMATION_SCHEDULER_LOCK_NAME);
      } finally {
        connection.release();
      }
    };

    return {
      ownerId: input?.ownerId ?? `pid:${process.pid}`,
      lockName: AUTOMATION_SCHEDULER_LOCK_NAME,
      connectionId: connectionId == null ? null : String(connectionId),
      acquiredAt,
      isHeld: async () => {
        if (released) return false;
        try {
          const ownerConnectionId = await readScalarNumber(
            connection,
            "SELECT IS_USED_LOCK(?) AS ownerConnectionId",
            [AUTOMATION_SCHEDULER_LOCK_NAME],
            "ownerConnectionId"
          );
          const currentConnectionId = await readScalarNumber(
            connection,
            "SELECT CONNECTION_ID() AS currentConnectionId",
            [],
            "currentConnectionId"
          );
          return (
            ownerConnectionId != null &&
            currentConnectionId != null &&
            ownerConnectionId === currentConnectionId
          );
        } catch {
          return false;
        }
      },
      release,
    };
  } finally {
    if (!ownedByHandle) {
      connection.release();
    }
  }
}

export async function observeAutomationSchedulerOwnership(): Promise<AutomationSchedulerOwnershipSnapshot> {
  if (ENV.useLocalServerData) {
    return {
      lockName: AUTOMATION_SCHEDULER_LOCK_NAME,
      ownerConnectionId: null,
      observedAt: nowIso(),
    };
  }

  const pool = await getMysqlPromisePool();
  const connection = await pool.getConnection();

  try {
    const ownerConnectionId = await readScalarNumber(
      connection,
      "SELECT IS_USED_LOCK(?) AS ownerConnectionId",
      [AUTOMATION_SCHEDULER_LOCK_NAME],
      "ownerConnectionId"
    );

    return {
      lockName: AUTOMATION_SCHEDULER_LOCK_NAME,
      ownerConnectionId:
        ownerConnectionId == null ? null : String(ownerConnectionId),
      observedAt: nowIso(),
    };
  } finally {
    connection.release();
  }
}

export async function getDatabaseSystemHealth(): Promise<SystemDatabaseHealth> {
  const checkedAt = nowIso();

  if (ENV.useLocalServerData) {
    return systemDatabaseHealthSchema.parse({
      status: "ok",
      mode: "local-server",
      canConnect: true,
      checkedAt,
    });
  }

  try {
    const pool = await getMysqlPromisePool();
    const connection = await pool.getConnection();

    try {
      await connection.query("SELECT 1 AS ready");
    } finally {
      connection.release();
    }

    return systemDatabaseHealthSchema.parse({
      status: "ok",
      mode: "database",
      canConnect: true,
      checkedAt,
    });
  } catch (error) {
    console.warn("[Database] Readiness probe failed:", error);
    return systemDatabaseHealthSchema.parse({
      status: "degraded",
      mode: "database",
      canConnect: false,
      checkedAt,
    });
  }
}
