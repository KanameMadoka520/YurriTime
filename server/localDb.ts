import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { parse as parseCookieHeader } from "cookie";
import type { Request } from "express";
import type {
  Contest,
  CustomRecord,
  DailyGoal,
  InsertContest,
  InsertCustomRecord,
  InsertPomodoroSession,
  InsertProblem,
  InsertScheduleBlock,
  InsertSleepRecord,
  InsertUser,
  InsertUserFile,
  PomodoroSession,
  Problem,
  ScheduleBlock,
  SleepRecord,
  User,
  UserFile,
  UserSetting,
} from "../drizzle/schema";
import { COOKIE_NAME, ONE_YEAR_MS } from "../shared/const";
import { ENV } from "./_core/env";
import {
  getLocalUploadAbsolutePath,
  getLocalUploadsRootPath,
  getStoredUploadUrl,
  getUploadsPublicRoot,
} from "./storage";
import { writeJsonFileAtomic } from "./localAtomicWrite";

const STORE_VERSION = 3;
const LEGACY_LOCAL_USER_OPEN_ID = "local-server-user";
const LOCAL_LOGIN_METHOD = "local-server";
const USERNAME_PATTERN = /^[a-z0-9_-]{3,32}$/;
const USER_EXPORT_VERSION = 2;
const LOCAL_BACKUP_ARCHIVE_KIND = "yurritime-local-backup";
const LOCAL_BACKUP_ARCHIVE_VERSION = 1;
const AI_CONFIG_SETTING_KEY = "ai-config-v1";
const AI_CONFIG_SECRET_REDACTION = "__YURRITIME_REDACTED_SECRET__";

type TimestampFields = "createdAt" | "updatedAt" | "lastSignedIn";

type StoredUser = Omit<User, TimestampFields> & Record<TimestampFields, string>;
type StoredContest = Omit<Contest, "createdAt"> & { createdAt: string };
type StoredProblem = Omit<Problem, "createdAt"> & { createdAt: string };
type StoredCustomRecord = Omit<CustomRecord, "createdAt"> & {
  createdAt: string;
};
type StoredPomodoroSession = Omit<PomodoroSession, "createdAt"> & {
  createdAt: string;
};
type StoredSleepRecord = Omit<SleepRecord, "createdAt"> & { createdAt: string };
type StoredUserFile = Omit<UserFile, "createdAt"> & { createdAt: string };

type LocalCredential = {
  userOpenId: string;
  username: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
};

type LocalSession = {
  id: number;
  tokenHash: string;
  userOpenId: string;
  createdAt: string;
  expiresAt: string;
};

type LocalStore = {
  version: number;
  nextIds: Record<
    | "users"
    | "contests"
    | "problems"
    | "customRecords"
    | "dailyGoals"
    | "scheduleBlocks"
    | "pomodoroSessions"
    | "sleepRecords"
    | "userFiles"
    | "userSettings"
    | "localSessions",
    number
  >;
  users: StoredUser[];
  localCredentials: LocalCredential[];
  localSessions: LocalSession[];
  contests: StoredContest[];
  problems: StoredProblem[];
  customRecords: StoredCustomRecord[];
  dailyGoals: DailyGoal[];
  scheduleBlocks: ScheduleBlock[];
  pomodoroSessions: StoredPomodoroSession[];
  sleepRecords: StoredSleepRecord[];
  userFiles: StoredUserFile[];
  userSettings: UserSetting[];
};

type LocalAuthUser = {
  id: number;
  username: string;
  name: string;
  role: User["role"];
  lastSignedIn: Date;
  createdAt: Date;
};

type ExportedUserFile = Omit<StoredUserFile, "id" | "userId">;

type EmbeddedAttachmentFile = {
  fileKey: string;
  filename: string;
  size: number;
  contentBase64: string | null;
  sha256?: string;
  missing: boolean;
};

type EmbeddedAttachmentBundle = {
  mode: "embedded" | "omitted";
  totalFiles: number;
  totalBytes: number;
  files: EmbeddedAttachmentFile[];
};

type UserExportDataV1 = {
  contests: Array<Omit<StoredContest, "id" | "userId">>;
  problems: Array<
    Omit<StoredProblem, "id" | "userId" | "tags"> & { tags: string[] }
  >;
  customRecords: Array<
    Omit<StoredCustomRecord, "id" | "userId" | "tags"> & { tags: string[] }
  >;
  dailyGoals: Array<Omit<DailyGoal, "id" | "userId">>;
  scheduleBlocks: Array<Omit<ScheduleBlock, "id" | "userId">>;
  pomodoroSessions: Array<Omit<StoredPomodoroSession, "id" | "userId">>;
  sleepRecords: Array<Omit<StoredSleepRecord, "id" | "userId">>;
  userSettings: Array<{ key: string; value: string | null }>;
};

type UserExportDataV2 = UserExportDataV1 & {
  userFiles: ExportedUserFile[];
};

type UserDataExportV1 = {
  version: 1;
  exportedAt: string;
  user: {
    openId: string;
    name: string | null;
    email: string | null;
    role: User["role"];
  };
  data: UserExportDataV1;
  warnings: string[];
};

type UserDataExportV2 = {
  version: 2;
  exportedAt: string;
  user: UserDataExportV1["user"];
  data: UserExportDataV2;
  attachments: EmbeddedAttachmentBundle;
  warnings: string[];
};

type UserDataExport = UserDataExportV1 | UserDataExportV2;

type BackupInfo = {
  filename: string;
  createdAt: string;
  size: number;
};

type LocalBackupCountSummary = {
  users: number;
  contests: number;
  problems: number;
  customRecords: number;
  dailyGoals: number;
  scheduleBlocks: number;
  pomodoroSessions: number;
  sleepRecords: number;
  userSettings: number;
  userFiles: number;
  totalStructuredRecords: number;
};

type LocalBackupRecordDiffModuleKey =
  | "users"
  | "contests"
  | "problems"
  | "customRecords"
  | "dailyGoals"
  | "scheduleBlocks"
  | "pomodoroSessions"
  | "sleepRecords"
  | "userSettings"
  | "userFiles";

type LocalBackupRecordDiffExample = {
  key: string;
  label: string;
  owner?: string;
  date?: string;
  currentLabel?: string;
  backupLabel?: string;
};

type LocalBackupRecordDiffModule = {
  key: LocalBackupRecordDiffModuleKey;
  label: string;
  addedInBackup: number;
  missingFromBackup: number;
  changed: number;
  common: number;
  addedExamples: LocalBackupRecordDiffExample[];
  missingExamples: LocalBackupRecordDiffExample[];
  changedExamples: LocalBackupRecordDiffExample[];
  truncated: boolean;
};

type LocalBackupRecordDiff = {
  totals: {
    addedInBackup: number;
    missingFromBackup: number;
    changed: number;
    common: number;
  };
  modules: LocalBackupRecordDiffModule[];
  exampleLimit: number;
  truncated: boolean;
};

type LocalBackupAttachmentDiffExample = {
  fileKey: string;
  filename: string;
  backupSize?: number;
  currentSize?: number;
  backupSha256?: string;
  currentSha256?: string;
};

type LocalBackupAttachmentDiff = {
  supported: boolean;
  reason: string | null;
  totals: {
    addedInBackup: number;
    missingFromBackup: number;
    changed: number;
    unchanged: number;
    missingInBackupBundle: number;
    missingOnCurrentDisk: number;
  };
  examples: {
    addedInBackup: LocalBackupAttachmentDiffExample[];
    missingFromBackup: LocalBackupAttachmentDiffExample[];
    changed: LocalBackupAttachmentDiffExample[];
    missingInBackupBundle: LocalBackupAttachmentDiffExample[];
    missingOnCurrentDisk: LocalBackupAttachmentDiffExample[];
  };
  exampleLimit: number;
  truncated: boolean;
};

export type LocalBackupInspection = {
  filename: string;
  archiveType: "archive" | "legacy-json";
  createdAt: string;
  size: number;
  storeVersion: number;
  counts: LocalBackupCountSummary;
  currentCounts: LocalBackupCountSummary;
  countDeltas: LocalBackupCountSummary;
  recordDiff: LocalBackupRecordDiff;
  attachmentDiff: LocalBackupAttachmentDiff;
  attachments: {
    supported: boolean;
    mode: EmbeddedAttachmentBundle["mode"] | "legacy";
    totalFiles: number;
    totalBytes: number;
    embeddedFiles: number;
    missingFiles: number;
  };
  warnings: string[];
};

type LocalBackupArchive = {
  kind: typeof LOCAL_BACKUP_ARCHIVE_KIND;
  version: typeof LOCAL_BACKUP_ARCHIVE_VERSION;
  createdAt: string;
  store: LocalStore;
  attachments: EmbeddedAttachmentBundle;
  warnings: string[];
};

type NormalizedImportedUserData = {
  data: UserExportDataV2;
  attachments: EmbeddedAttachmentBundle;
};

function assertImportedUserData(
  payload: unknown
): asserts payload is UserDataExport {
  if (!payload || typeof payload !== "object") {
    throw new Error("Invalid import payload");
  }

  const candidate = payload as Partial<UserDataExport>;
  if (
    (candidate.version !== 1 && candidate.version !== 2) ||
    !candidate.data ||
    typeof candidate.data !== "object"
  ) {
    throw new Error("Unsupported import payload format");
  }
}

function validateImportedUserData(payload: unknown) {
  assertImportedUserData(payload);
  const normalized = normalizeImportedUserData(payload);
  assertSafeImportedUserDataFileKeys(normalized);
  return normalized;
}

function isEmbeddedAttachmentBundle(
  value: unknown
): value is EmbeddedAttachmentBundle {
  if (!value || typeof value !== "object") return false;

  const candidate = value as Partial<EmbeddedAttachmentBundle>;
  return (
    (candidate.mode === "embedded" || candidate.mode === "omitted") &&
    Array.isArray(candidate.files) &&
    typeof candidate.totalFiles === "number" &&
    typeof candidate.totalBytes === "number"
  );
}

function isLocalBackupArchive(payload: unknown): payload is LocalBackupArchive {
  if (!payload || typeof payload !== "object") return false;

  const candidate = payload as Partial<LocalBackupArchive>;
  return (
    candidate.kind === LOCAL_BACKUP_ARCHIVE_KIND &&
    candidate.version === LOCAL_BACKUP_ARCHIVE_VERSION &&
    candidate.store != null &&
    isEmbeddedAttachmentBundle(candidate.attachments)
  );
}

function summarizeLocalStoreForBackup(store: LocalStore) {
  const totalStructuredRecords =
    store.contests.length +
    store.problems.length +
    store.customRecords.length +
    store.dailyGoals.length +
    store.scheduleBlocks.length +
    store.pomodoroSessions.length +
    store.sleepRecords.length;

  return {
    users: store.users.length,
    contests: store.contests.length,
    problems: store.problems.length,
    customRecords: store.customRecords.length,
    dailyGoals: store.dailyGoals.length,
    scheduleBlocks: store.scheduleBlocks.length,
    pomodoroSessions: store.pomodoroSessions.length,
    sleepRecords: store.sleepRecords.length,
    userSettings: store.userSettings.length,
    userFiles: store.userFiles.length,
    totalStructuredRecords,
  };
}

function countUserRecords<T extends { userId: number }>(
  records: T[],
  userId: number
) {
  return records.filter(item => item.userId === userId).length;
}

function summarizeLocalStoreForUserImport(store: LocalStore, userId: number) {
  const contests = countUserRecords(store.contests, userId);
  const problems = countUserRecords(store.problems, userId);
  const customRecords = countUserRecords(store.customRecords, userId);
  const dailyGoals = countUserRecords(store.dailyGoals, userId);
  const scheduleBlocks = countUserRecords(store.scheduleBlocks, userId);
  const pomodoroSessions = countUserRecords(store.pomodoroSessions, userId);
  const sleepRecords = countUserRecords(store.sleepRecords, userId);
  const totalStructuredRecords =
    contests +
    problems +
    customRecords +
    dailyGoals +
    scheduleBlocks +
    pomodoroSessions +
    sleepRecords;

  return {
    contests,
    problems,
    customRecords,
    dailyGoals,
    scheduleBlocks,
    pomodoroSessions,
    sleepRecords,
    userSettings: countUserRecords(store.userSettings, userId),
    settingKeys: store.userSettings
      .filter(item => item.userId === userId)
      .map(item => item.settingKey)
      .sort((left, right) => left.localeCompare(right)),
    userFiles: countUserRecords(store.userFiles, userId),
    totalStructuredRecords,
  };
}

function diffLocalBackupCounts(
  backupCounts: LocalBackupCountSummary,
  currentCounts: LocalBackupCountSummary
): LocalBackupCountSummary {
  return {
    users: backupCounts.users - currentCounts.users,
    contests: backupCounts.contests - currentCounts.contests,
    problems: backupCounts.problems - currentCounts.problems,
    customRecords: backupCounts.customRecords - currentCounts.customRecords,
    dailyGoals: backupCounts.dailyGoals - currentCounts.dailyGoals,
    scheduleBlocks: backupCounts.scheduleBlocks - currentCounts.scheduleBlocks,
    pomodoroSessions:
      backupCounts.pomodoroSessions - currentCounts.pomodoroSessions,
    sleepRecords: backupCounts.sleepRecords - currentCounts.sleepRecords,
    userSettings: backupCounts.userSettings - currentCounts.userSettings,
    userFiles: backupCounts.userFiles - currentCounts.userFiles,
    totalStructuredRecords:
      backupCounts.totalStructuredRecords -
      currentCounts.totalStructuredRecords,
  };
}

const LOCAL_BACKUP_DIFF_EXAMPLE_LIMIT = 5;

type DiffableBackupRecord = {
  key: string;
  label: string;
  owner?: string;
  date?: string;
  signature: string;
};

type BackupDiffModuleConfig<TRecord extends object> = {
  key: LocalBackupRecordDiffModuleKey;
  label: string;
  getRecords: (store: LocalStore) => TRecord[];
  getRecordKey: (record: TRecord) => string;
  getRecordLabel: (record: TRecord, store: LocalStore) => string;
  getRecordDate?: (record: TRecord) => string | undefined;
  getRecordOwner?: (record: TRecord, store: LocalStore) => string | undefined;
  getRecordSignature?: (record: TRecord) => string;
};

type DiffableAttachmentBinary = {
  fileKey: string;
  filename: string;
  size: number;
  sha256: string | null;
  missing: boolean;
};

function stableStringify(value: unknown): string {
  if (value === undefined) return "undefined";
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map(item => stableStringify(item)).join(",")}]`;
  }

  return `{${Object.entries(value as Record<string, unknown>)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, item]) => `${JSON.stringify(key)}:${stableStringify(item)}`)
    .join(",")}}`;
}

function formatBackupDiffNumber(value: number | null | undefined) {
  return typeof value === "number" && Number.isFinite(value)
    ? String(value)
    : "";
}

function formatBackupDiffValue(
  value: number | null | undefined,
  unit: string | null | undefined
) {
  const number = formatBackupDiffNumber(value);
  if (!number) return "";
  return unit ? `${number}${unit}` : number;
}

function formatBackupDiffClock(hour: number, minute: number) {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function getBackupDiffUserLabel(store: LocalStore, userId: number) {
  const user = store.users.find(item => item.id === userId);
  if (!user) return `user #${userId}`;
  return user.name?.trim() || user.openId || `user #${userId}`;
}

function compareDiffableBackupRecords(
  left: DiffableBackupRecord,
  right: DiffableBackupRecord
) {
  const dateCompare = (right.date ?? "").localeCompare(left.date ?? "");
  if (dateCompare !== 0) return dateCompare;
  const labelCompare = left.label.localeCompare(right.label);
  if (labelCompare !== 0) return labelCompare;
  return left.key.localeCompare(right.key);
}

function toBackupDiffExample(
  record: DiffableBackupRecord
): LocalBackupRecordDiffExample {
  return {
    key: record.key,
    label: record.label,
    owner: record.owner,
    date: record.date,
  };
}

function buildLocalBackupRecordDiffModule<TRecord extends object>(
  backupStore: LocalStore,
  currentStore: LocalStore,
  config: BackupDiffModuleConfig<TRecord>
): LocalBackupRecordDiffModule {
  const toDiffable = (
    record: TRecord,
    store: LocalStore
  ): DiffableBackupRecord => ({
    key: config.getRecordKey(record),
    label: config.getRecordLabel(record, store),
    owner: config.getRecordOwner?.(record, store),
    date: config.getRecordDate?.(record),
    signature: config.getRecordSignature?.(record) ?? stableStringify(record),
  });

  const backupRecords = config
    .getRecords(backupStore)
    .map(record => toDiffable(record, backupStore));
  const currentRecords = config
    .getRecords(currentStore)
    .map(record => toDiffable(record, currentStore));
  const backupByKey = new Map(
    backupRecords.map(record => [record.key, record] as const)
  );
  const currentByKey = new Map(
    currentRecords.map(record => [record.key, record] as const)
  );

  const addedRecords = backupRecords
    .filter(record => !currentByKey.has(record.key))
    .sort(compareDiffableBackupRecords);
  const missingRecords = currentRecords
    .filter(record => !backupByKey.has(record.key))
    .sort(compareDiffableBackupRecords);
  const changedPairs = backupRecords
    .map(backupRecord => {
      const currentRecord = currentByKey.get(backupRecord.key);
      return currentRecord ? { backupRecord, currentRecord } : null;
    })
    .filter(
      (
        pair
      ): pair is {
        backupRecord: DiffableBackupRecord;
        currentRecord: DiffableBackupRecord;
      } =>
        pair !== null &&
        pair.backupRecord.signature !== pair.currentRecord.signature
    )
    .sort((left, right) =>
      compareDiffableBackupRecords(left.backupRecord, right.backupRecord)
    );

  const common = backupRecords.filter(record =>
    currentByKey.has(record.key)
  ).length;
  const addedExamples = addedRecords
    .slice(0, LOCAL_BACKUP_DIFF_EXAMPLE_LIMIT)
    .map(toBackupDiffExample);
  const missingExamples = missingRecords
    .slice(0, LOCAL_BACKUP_DIFF_EXAMPLE_LIMIT)
    .map(toBackupDiffExample);
  const changedExamples = changedPairs
    .slice(0, LOCAL_BACKUP_DIFF_EXAMPLE_LIMIT)
    .map(({ backupRecord, currentRecord }) => ({
      key: backupRecord.key,
      label: backupRecord.label,
      owner: backupRecord.owner ?? currentRecord.owner,
      date: backupRecord.date ?? currentRecord.date,
      currentLabel: currentRecord.label,
      backupLabel: backupRecord.label,
    }));
  const truncated =
    addedExamples.length < addedRecords.length ||
    missingExamples.length < missingRecords.length ||
    changedExamples.length < changedPairs.length;

  return {
    key: config.key,
    label: config.label,
    addedInBackup: addedRecords.length,
    missingFromBackup: missingRecords.length,
    changed: changedPairs.length,
    common,
    addedExamples,
    missingExamples,
    changedExamples,
    truncated,
  };
}

function buildLocalBackupRecordDiff(
  backupStore: LocalStore,
  currentStore: LocalStore
): LocalBackupRecordDiff {
  const modules = [
    buildLocalBackupRecordDiffModule(backupStore, currentStore, {
      key: "users",
      label: "Users",
      getRecords: store => store.users,
      getRecordKey: record => record.openId,
      getRecordLabel: record =>
        `${record.name?.trim() || record.openId} (${record.role})`,
      getRecordDate: record => record.createdAt,
    }),
    buildLocalBackupRecordDiffModule(backupStore, currentStore, {
      key: "contests",
      label: "Contests",
      getRecords: store => store.contests,
      getRecordKey: record => `${record.userId}:${record.id}`,
      getRecordLabel: record =>
        `${record.date} ${record.platform} ${record.type} solved ${record.solved}`,
      getRecordDate: record => record.date,
      getRecordOwner: (record, store) =>
        getBackupDiffUserLabel(store, record.userId),
    }),
    buildLocalBackupRecordDiffModule(backupStore, currentStore, {
      key: "problems",
      label: "Problems",
      getRecords: store => store.problems,
      getRecordKey: record => `${record.userId}:${record.id}`,
      getRecordLabel: record =>
        `${record.date} ${record.title} (${record.status}, ${record.difficulty})`,
      getRecordDate: record => record.date,
      getRecordOwner: (record, store) =>
        getBackupDiffUserLabel(store, record.userId),
    }),
    buildLocalBackupRecordDiffModule(backupStore, currentStore, {
      key: "customRecords",
      label: "Custom records",
      getRecords: store => store.customRecords,
      getRecordKey: record => `${record.userId}:${record.id}`,
      getRecordLabel: record => {
        const value = formatBackupDiffValue(record.value, record.unit);
        return `${record.date} ${record.recordType} · ${record.title}${
          value ? ` · ${value}` : ""
        }`;
      },
      getRecordDate: record => record.date,
      getRecordOwner: (record, store) =>
        getBackupDiffUserLabel(store, record.userId),
    }),
    buildLocalBackupRecordDiffModule(backupStore, currentStore, {
      key: "dailyGoals",
      label: "Daily goals",
      getRecords: store => store.dailyGoals,
      getRecordKey: record => `${record.userId}:${record.id}`,
      getRecordLabel: record =>
        `${record.date} target ${record.targetProblems}, completed ${record.completedProblems}`,
      getRecordDate: record => record.date,
      getRecordOwner: (record, store) =>
        getBackupDiffUserLabel(store, record.userId),
    }),
    buildLocalBackupRecordDiffModule(backupStore, currentStore, {
      key: "scheduleBlocks",
      label: "Schedule blocks",
      getRecords: store => store.scheduleBlocks,
      getRecordKey: record => `${record.userId}:${record.id}`,
      getRecordLabel: record =>
        `weekday ${record.dayOfWeek} ${formatBackupDiffClock(
          record.startHour,
          record.startMinute
        )}-${formatBackupDiffClock(record.endHour, record.endMinute)} ${
          record.title
        }`,
      getRecordOwner: (record, store) =>
        getBackupDiffUserLabel(store, record.userId),
    }),
    buildLocalBackupRecordDiffModule(backupStore, currentStore, {
      key: "pomodoroSessions",
      label: "Pomodoro sessions",
      getRecords: store => store.pomodoroSessions,
      getRecordKey: record => `${record.userId}:${record.id}`,
      getRecordLabel: record =>
        `${record.date} ${record.startTime} ${record.duration}m ${
          record.category
        } ${record.completed ? "completed" : "pending"}`,
      getRecordDate: record => record.date,
      getRecordOwner: (record, store) =>
        getBackupDiffUserLabel(store, record.userId),
    }),
    buildLocalBackupRecordDiffModule(backupStore, currentStore, {
      key: "sleepRecords",
      label: "Sleep records",
      getRecords: store => store.sleepRecords,
      getRecordKey: record => `${record.userId}:${record.id}`,
      getRecordLabel: record =>
        `${record.date} ${record.bedTime}-${record.wakeTime} quality ${record.quality}`,
      getRecordDate: record => record.date,
      getRecordOwner: (record, store) =>
        getBackupDiffUserLabel(store, record.userId),
    }),
    buildLocalBackupRecordDiffModule(backupStore, currentStore, {
      key: "userSettings",
      label: "User settings",
      getRecords: store => store.userSettings,
      getRecordKey: record => `${record.userId}:${record.settingKey}`,
      getRecordLabel: record => record.settingKey,
      getRecordOwner: (record, store) =>
        getBackupDiffUserLabel(store, record.userId),
    }),
    buildLocalBackupRecordDiffModule(backupStore, currentStore, {
      key: "userFiles",
      label: "User files",
      getRecords: store => store.userFiles,
      getRecordKey: record => `${record.userId}:${record.fileKey}`,
      getRecordLabel: record =>
        `${record.filename} (${record.category ?? "file"}, ${record.size} bytes)`,
      getRecordDate: record => record.createdAt,
      getRecordOwner: (record, store) =>
        getBackupDiffUserLabel(store, record.userId),
    }),
  ];

  const totals = modules.reduce(
    (accumulator, module) => ({
      addedInBackup: accumulator.addedInBackup + module.addedInBackup,
      missingFromBackup:
        accumulator.missingFromBackup + module.missingFromBackup,
      changed: accumulator.changed + module.changed,
      common: accumulator.common + module.common,
    }),
    {
      addedInBackup: 0,
      missingFromBackup: 0,
      changed: 0,
      common: 0,
    }
  );

  return {
    totals,
    modules,
    exampleLimit: LOCAL_BACKUP_DIFF_EXAMPLE_LIMIT,
    truncated: modules.some(module => module.truncated),
  };
}

function sha256Hex(buffer: Buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function sha256FileHex(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    const stream = fs.createReadStream(filePath);

    stream.on("data", chunk => {
      hash.update(chunk);
    });
    stream.on("error", reject);
    stream.on("end", () => {
      resolve(hash.digest("hex"));
    });
  });
}

function buildUnsupportedAttachmentDiff(
  reason: string
): LocalBackupAttachmentDiff {
  return {
    supported: false,
    reason,
    totals: {
      addedInBackup: 0,
      missingFromBackup: 0,
      changed: 0,
      unchanged: 0,
      missingInBackupBundle: 0,
      missingOnCurrentDisk: 0,
    },
    examples: {
      addedInBackup: [],
      missingFromBackup: [],
      changed: [],
      missingInBackupBundle: [],
      missingOnCurrentDisk: [],
    },
    exampleLimit: LOCAL_BACKUP_DIFF_EXAMPLE_LIMIT,
    truncated: false,
  };
}

function compareAttachmentBinaries(
  left: DiffableAttachmentBinary,
  right: DiffableAttachmentBinary
) {
  const filenameCompare = left.filename.localeCompare(right.filename);
  if (filenameCompare !== 0) return filenameCompare;
  return left.fileKey.localeCompare(right.fileKey);
}

function toAttachmentDiffExample(
  file: DiffableAttachmentBinary
): LocalBackupAttachmentDiffExample {
  return {
    fileKey: file.fileKey,
    filename: file.filename,
    backupSize: file.size,
    backupSha256: file.sha256 ?? undefined,
  };
}

function toCurrentAttachmentDiffExample(
  file: DiffableAttachmentBinary
): LocalBackupAttachmentDiffExample {
  return {
    fileKey: file.fileKey,
    filename: file.filename,
    currentSize: file.size,
    currentSha256: file.sha256 ?? undefined,
  };
}

function toChangedAttachmentDiffExample(
  backupFile: DiffableAttachmentBinary,
  currentFile: DiffableAttachmentBinary
): LocalBackupAttachmentDiffExample {
  return {
    fileKey: backupFile.fileKey,
    filename: backupFile.filename || currentFile.filename,
    backupSize: backupFile.size,
    currentSize: currentFile.size,
    backupSha256: backupFile.sha256 ?? undefined,
    currentSha256: currentFile.sha256 ?? undefined,
  };
}

function buildBackupAttachmentBinaries(
  bundle: EmbeddedAttachmentBundle
): DiffableAttachmentBinary[] {
  return bundle.files.map(file => {
    const fileKey = assertSafePortableFileKey(
      file.fileKey,
      `attachment ${file.filename}`
    );
    if (file.missing || file.contentBase64 == null) {
      return {
        fileKey,
        filename: file.filename,
        size: file.size ?? 0,
        sha256: null,
        missing: true,
      };
    }

    const sha256 =
      file.sha256 ?? sha256Hex(Buffer.from(file.contentBase64, "base64"));
    return {
      fileKey,
      filename: file.filename,
      size: file.size ?? 0,
      sha256,
      missing: false,
    };
  });
}

async function buildCurrentAttachmentBinaries(
  currentStore: LocalStore
): Promise<DiffableAttachmentBinary[]> {
  const files: DiffableAttachmentBinary[] = [];

  for (const file of currentStore.userFiles) {
    const fileKey = assertSafePortableFileKey(
      file.fileKey,
      `current userFile ${file.id}`
    );
    const absolutePath = getLocalUploadAbsolutePath(fileKey);
    if (!fs.existsSync(absolutePath)) {
      files.push({
        fileKey,
        filename: file.filename,
        size: file.size ?? 0,
        sha256: null,
        missing: true,
      });
      continue;
    }

    try {
      const stats = fs.statSync(absolutePath);
      files.push({
        fileKey,
        filename: file.filename,
        size: stats.size,
        sha256: await sha256FileHex(absolutePath),
        missing: false,
      });
    } catch {
      files.push({
        fileKey,
        filename: file.filename,
        size: file.size ?? 0,
        sha256: null,
        missing: true,
      });
    }
  }

  return files;
}

function indexAttachmentBinaries(files: DiffableAttachmentBinary[]) {
  const byKey = new Map<string, DiffableAttachmentBinary>();
  for (const file of files) {
    if (!byKey.has(file.fileKey)) {
      byKey.set(file.fileKey, file);
    }
  }
  return byKey;
}

async function buildLocalBackupAttachmentDiff(
  bundle: EmbeddedAttachmentBundle | null,
  currentStore: LocalStore
): Promise<LocalBackupAttachmentDiff> {
  if (!bundle) {
    return buildUnsupportedAttachmentDiff(
      "Legacy JSON-only backups do not embed uploaded attachment binaries."
    );
  }

  if (bundle.mode !== "embedded") {
    return buildUnsupportedAttachmentDiff(
      "This backup package omitted attachment binaries, so file content fingerprints are unavailable."
    );
  }

  if (!canEmbedLocalAttachments()) {
    return buildUnsupportedAttachmentDiff(
      "Current storage driver is not local, so current attachment binaries cannot be fingerprinted."
    );
  }

  const backupFiles = buildBackupAttachmentBinaries(bundle);
  const currentFiles = await buildCurrentAttachmentBinaries(currentStore);
  const backupByKey = indexAttachmentBinaries(backupFiles);
  const currentByKey = indexAttachmentBinaries(currentFiles);

  const backupAvailable = backupFiles.filter(file => !file.missing);
  const currentAvailable = currentFiles.filter(file => !file.missing);
  const addedInBackup = backupAvailable
    .filter(file => currentByKey.get(file.fileKey)?.sha256 == null)
    .sort(compareAttachmentBinaries);
  const missingFromBackup = currentAvailable
    .filter(file => backupByKey.get(file.fileKey)?.sha256 == null)
    .sort(compareAttachmentBinaries);
  const changed = backupAvailable
    .map(backupFile => {
      const currentFile = currentByKey.get(backupFile.fileKey);
      return currentFile && currentFile.sha256
        ? { backupFile, currentFile }
        : null;
    })
    .filter(
      (
        pair
      ): pair is {
        backupFile: DiffableAttachmentBinary;
        currentFile: DiffableAttachmentBinary;
      } => pair !== null && pair.backupFile.sha256 !== pair.currentFile.sha256
    )
    .sort((left, right) =>
      compareAttachmentBinaries(left.backupFile, right.backupFile)
    );
  const unchanged = backupAvailable.filter(file => {
    const currentFile = currentByKey.get(file.fileKey);
    return Boolean(currentFile?.sha256 && currentFile.sha256 === file.sha256);
  });
  const missingInBackupBundle = backupFiles
    .filter(file => file.missing)
    .sort(compareAttachmentBinaries);
  const missingOnCurrentDisk = currentFiles
    .filter(file => file.missing)
    .sort(compareAttachmentBinaries);

  const addedExamples = addedInBackup
    .slice(0, LOCAL_BACKUP_DIFF_EXAMPLE_LIMIT)
    .map(toAttachmentDiffExample);
  const missingExamples = missingFromBackup
    .slice(0, LOCAL_BACKUP_DIFF_EXAMPLE_LIMIT)
    .map(toCurrentAttachmentDiffExample);
  const changedExamples = changed
    .slice(0, LOCAL_BACKUP_DIFF_EXAMPLE_LIMIT)
    .map(({ backupFile, currentFile }) =>
      toChangedAttachmentDiffExample(backupFile, currentFile)
    );
  const missingInBackupExamples = missingInBackupBundle
    .slice(0, LOCAL_BACKUP_DIFF_EXAMPLE_LIMIT)
    .map(toAttachmentDiffExample);
  const missingOnCurrentExamples = missingOnCurrentDisk
    .slice(0, LOCAL_BACKUP_DIFF_EXAMPLE_LIMIT)
    .map(toCurrentAttachmentDiffExample);

  const truncated =
    addedExamples.length < addedInBackup.length ||
    missingExamples.length < missingFromBackup.length ||
    changedExamples.length < changed.length ||
    missingInBackupExamples.length < missingInBackupBundle.length ||
    missingOnCurrentExamples.length < missingOnCurrentDisk.length;

  return {
    supported: true,
    reason: null,
    totals: {
      addedInBackup: addedInBackup.length,
      missingFromBackup: missingFromBackup.length,
      changed: changed.length,
      unchanged: unchanged.length,
      missingInBackupBundle: missingInBackupBundle.length,
      missingOnCurrentDisk: missingOnCurrentDisk.length,
    },
    examples: {
      addedInBackup: addedExamples,
      missingFromBackup: missingExamples,
      changed: changedExamples,
      missingInBackupBundle: missingInBackupExamples,
      missingOnCurrentDisk: missingOnCurrentExamples,
    },
    exampleLimit: LOCAL_BACKUP_DIFF_EXAMPLE_LIMIT,
    truncated,
  };
}

async function buildBackupInspectionImpact(
  store: LocalStore,
  attachmentBundle: EmbeddedAttachmentBundle | null
) {
  const currentStore = readStore();
  const counts = summarizeLocalStoreForBackup(store);
  const currentCounts = summarizeLocalStoreForBackup(currentStore);
  const countDeltas = diffLocalBackupCounts(counts, currentCounts);
  const recordDiff = buildLocalBackupRecordDiff(store, currentStore);
  const attachmentDiff = await buildLocalBackupAttachmentDiff(
    attachmentBundle,
    currentStore
  );
  return { counts, currentCounts, countDeltas, recordDiff, attachmentDiff };
}

function summarizeBackupAttachments(bundle: EmbeddedAttachmentBundle | null) {
  if (!bundle) {
    return {
      supported: false,
      mode: "legacy" as const,
      totalFiles: 0,
      totalBytes: 0,
      embeddedFiles: 0,
      missingFiles: 0,
    };
  }

  const missingFiles = bundle.files.filter(file => file.missing).length;

  return {
    supported: true,
    mode: bundle.mode,
    totalFiles: bundle.totalFiles,
    totalBytes: bundle.totalBytes,
    embeddedFiles: bundle.files.length - missingFiles,
    missingFiles,
  };
}

function normalizeImportedUserData(
  payload: UserDataExport
): NormalizedImportedUserData {
  const baseData = payload.data as UserExportDataV1 & {
    userFiles?: unknown;
  };
  const attachments =
    payload.version === 2 &&
    isEmbeddedAttachmentBundle((payload as UserDataExportV2).attachments)
      ? (payload as UserDataExportV2).attachments
      : {
          mode: "omitted" as const,
          totalFiles: 0,
          totalBytes: 0,
          files: [],
        };

  return {
    data: {
      contests: Array.isArray(baseData.contests) ? baseData.contests : [],
      problems: Array.isArray(baseData.problems) ? baseData.problems : [],
      customRecords: Array.isArray(baseData.customRecords)
        ? baseData.customRecords
        : [],
      dailyGoals: Array.isArray(baseData.dailyGoals) ? baseData.dailyGoals : [],
      scheduleBlocks: Array.isArray(baseData.scheduleBlocks)
        ? baseData.scheduleBlocks
        : [],
      pomodoroSessions: Array.isArray(baseData.pomodoroSessions)
        ? baseData.pomodoroSessions
        : [],
      sleepRecords: Array.isArray(baseData.sleepRecords)
        ? baseData.sleepRecords
        : [],
      userSettings: Array.isArray(baseData.userSettings)
        ? sanitizeImportedUserSettings(baseData.userSettings)
        : [],
      userFiles: Array.isArray(baseData.userFiles)
        ? (baseData.userFiles as ExportedUserFile[])
        : [],
    },
    attachments,
  };
}

function sanitizeExportedUserSetting(input: {
  key: string;
  value: string | null;
}) {
  if (input.key !== AI_CONFIG_SETTING_KEY || !input.value) return input;

  return {
    ...input,
    value: redactAiConfigSettingValue(input.value),
  };
}

function sanitizeImportedUserSettings(
  settings: Array<{ key: string; value: string | null }>
) {
  return settings.map(setting =>
    setting.key === AI_CONFIG_SETTING_KEY
      ? {
          ...setting,
          value: sanitizeImportedAiConfigSettingValue(setting.value),
        }
      : setting
  );
}

function redactAiConfigSettingValue(value: string) {
  try {
    const parsed = JSON.parse(value);
    if (!parsed || typeof parsed !== "object") return value;
    const apiKey = (parsed as { apiKey?: unknown }).apiKey;
    return JSON.stringify({
      ...parsed,
      apiKey:
        typeof apiKey === "string" && apiKey.trim()
          ? AI_CONFIG_SECRET_REDACTION
          : "",
    });
  } catch {
    return value;
  }
}

function sanitizeImportedAiConfigSettingValue(value: string | null) {
  if (!value) return value;

  try {
    const parsed = JSON.parse(value);
    if (!parsed || typeof parsed !== "object") return value;
    if (typeof (parsed as { apiKey?: unknown }).apiKey !== "string") {
      return value;
    }

    return JSON.stringify({
      ...parsed,
      apiKey: "",
    });
  } catch {
    return value;
  }
}

function toIso(value: Date | string | null | undefined) {
  if (!value) return new Date().toISOString();
  return value instanceof Date
    ? value.toISOString()
    : new Date(value).toISOString();
}

function hydrateDate<T extends { createdAt: string }>(
  value: T
): Omit<T, "createdAt"> & { createdAt: Date } {
  return {
    ...value,
    createdAt: new Date(value.createdAt),
  };
}

function hydrateUser(value: StoredUser): User {
  return {
    ...value,
    createdAt: new Date(value.createdAt),
    updatedAt: new Date(value.updatedAt),
    lastSignedIn: new Date(value.lastSignedIn),
  };
}

function normalizeUsername(value: string) {
  return value.trim().toLowerCase();
}

function parseTagsJson(value: string | null) {
  if (!value) return [] as string[];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function normalizeFileKey(fileKey: string) {
  return fileKey.replace(/\\/g, "/").replace(/^\/+/, "");
}

function toLocalUploadUrl(fileKey: string) {
  return `/uploads/${normalizeFileKey(fileKey)}`;
}

function toStoredUploadUrl(fileKey: string) {
  return getStoredUploadUrl(normalizeFileKey(fileKey));
}

function hydrateStoredUserFile(file: StoredUserFile) {
  return {
    ...hydrateDate(file),
    fileKey: normalizeFileKey(file.fileKey),
    url: toStoredUploadUrl(file.fileKey),
  };
}

function createImportedFileKey(
  userId: number,
  filename: string,
  originalFileKey: string
) {
  const ext =
    path.extname(filename).replace(/[^.a-zA-Z0-9_-]/g, "") ||
    path.extname(originalFileKey).replace(/[^.a-zA-Z0-9_-]/g, "") ||
    ".bin";
  return `${userId}-files/${randomBytes(8).toString("hex")}${ext}`;
}

export function getLocalServerDataFilePath() {
  const configured =
    process.env.LOCAL_SERVER_DATA_FILE ?? ENV.localServerDataFile;
  if (configured) {
    return path.resolve(configured);
  }

  return path.resolve(process.cwd(), "data", "local-server-data.json");
}

function getBackupDirPath() {
  return path.resolve(path.dirname(getLocalServerDataFilePath()), "backups");
}

function createDefaultStore(): LocalStore {
  return {
    version: STORE_VERSION,
    nextIds: {
      users: 1,
      contests: 1,
      problems: 1,
      customRecords: 1,
      dailyGoals: 1,
      scheduleBlocks: 1,
      pomodoroSessions: 1,
      sleepRecords: 1,
      userFiles: 1,
      userSettings: 1,
      localSessions: 1,
    },
    users: [],
    localCredentials: [],
    localSessions: [],
    contests: [],
    problems: [],
    customRecords: [],
    dailyGoals: [],
    scheduleBlocks: [],
    pomodoroSessions: [],
    sleepRecords: [],
    userFiles: [],
    userSettings: [],
  };
}

function normalizeStore(input: unknown): LocalStore {
  const defaults = createDefaultStore();
  const parsed = (input ?? {}) as Partial<LocalStore>;
  const nextIds = {
    ...defaults.nextIds,
    ...(typeof parsed.nextIds === "object" && parsed.nextIds
      ? parsed.nextIds
      : {}),
  };

  return {
    version:
      typeof parsed.version === "number" ? parsed.version : STORE_VERSION,
    nextIds,
    users: Array.isArray(parsed.users) ? parsed.users : defaults.users,
    localCredentials: Array.isArray(parsed.localCredentials)
      ? parsed.localCredentials
      : [],
    localSessions: Array.isArray(parsed.localSessions)
      ? parsed.localSessions
      : [],
    contests: Array.isArray(parsed.contests)
      ? parsed.contests
      : defaults.contests,
    problems: Array.isArray(parsed.problems)
      ? parsed.problems
      : defaults.problems,
    customRecords: Array.isArray(parsed.customRecords)
      ? parsed.customRecords
      : defaults.customRecords,
    dailyGoals: Array.isArray(parsed.dailyGoals)
      ? parsed.dailyGoals
      : defaults.dailyGoals,
    scheduleBlocks: Array.isArray(parsed.scheduleBlocks)
      ? parsed.scheduleBlocks
      : defaults.scheduleBlocks,
    pomodoroSessions: Array.isArray(parsed.pomodoroSessions)
      ? parsed.pomodoroSessions
      : defaults.pomodoroSessions,
    sleepRecords: Array.isArray(parsed.sleepRecords)
      ? parsed.sleepRecords
      : defaults.sleepRecords,
    userFiles: Array.isArray(parsed.userFiles)
      ? parsed.userFiles
      : defaults.userFiles,
    userSettings: Array.isArray(parsed.userSettings)
      ? parsed.userSettings
      : defaults.userSettings,
  };
}

function ensureStoreFile() {
  const filePath = getLocalServerDataFilePath();
  if (fs.existsSync(filePath)) return;

  writeJsonFileAtomic(filePath, createDefaultStore());
}

function readStore(): LocalStore {
  ensureStoreFile();
  const filePath = getLocalServerDataFilePath();
  const content = fs.readFileSync(filePath, "utf-8");
  return normalizeStore(JSON.parse(content));
}

function writeStore(store: LocalStore) {
  const filePath = getLocalServerDataFilePath();
  writeJsonFileAtomic(filePath, store);
}

function assertSafeBackupFilename(filename: string) {
  if (path.basename(filename) !== filename) {
    throw new Error("Illegal backup filename");
  }
  if (!filename.endsWith(".json")) {
    throw new Error("Backup filename must end with .json");
  }
  return filename;
}

function normalizeBackupLabel(label?: string) {
  const normalized = (label ?? "snapshot")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_\-\u3400-\u9fff]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "")
    .slice(0, 48);

  return normalized || "snapshot";
}

function assertSafePortableFileKey(fileKey: unknown, context: string) {
  if (typeof fileKey !== "string" || fileKey.trim().length === 0) {
    throw new Error(`Invalid backup file key: ${context}`);
  }

  const rawKey = fileKey.replace(/\\/g, "/");
  if (rawKey.startsWith("/")) {
    throw new Error(`Unsafe backup file key: ${context}`);
  }

  const key = normalizeFileKey(fileKey);
  const normalized = path.posix.normalize(key);
  if (
    normalized === "." ||
    normalized === ".." ||
    normalized.startsWith("../") ||
    normalized.includes("/../") ||
    path.posix.isAbsolute(normalized)
  ) {
    throw new Error(`Unsafe backup file key: ${context}`);
  }

  return normalized.replace(/^\/+/, "");
}

function assertUniquePortableFileKey(
  seenKeys: Set<string>,
  normalizedFileKey: string,
  context: string
) {
  if (seenKeys.has(normalizedFileKey)) {
    throw new Error(`Duplicate backup file key: ${context}`);
  }
  seenKeys.add(normalizedFileKey);
}

function decodeBase64Strict(value: string, context: string) {
  if (value.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) {
    throw new Error(`Invalid backup attachment content: ${context}`);
  }

  const buffer = Buffer.from(value, "base64");
  if (buffer.toString("base64") !== value) {
    throw new Error(`Invalid backup attachment content: ${context}`);
  }

  return buffer;
}

function assertSafeEmbeddedAttachmentContent(
  file: EmbeddedAttachmentFile,
  context: string
) {
  if (typeof file.missing !== "boolean") {
    throw new Error(`Invalid backup attachment missing flag: ${context}`);
  }
  if (
    typeof file.size !== "number" ||
    !Number.isInteger(file.size) ||
    !Number.isFinite(file.size) ||
    file.size < 0
  ) {
    throw new Error(`Invalid backup attachment size: ${context}`);
  }
  if (file.contentBase64 != null && typeof file.contentBase64 !== "string") {
    throw new Error(`Invalid backup attachment content: ${context}`);
  }
  const decodedContent =
    file.contentBase64 != null
      ? decodeBase64Strict(file.contentBase64, context)
      : null;
  if (
    file.sha256 != null &&
    (typeof file.sha256 !== "string" || !/^[a-f0-9]{64}$/i.test(file.sha256))
  ) {
    throw new Error(`Invalid backup attachment fingerprint: ${context}`);
  }
  if (
    !file.missing &&
    decodedContent != null &&
    decodedContent.length !== file.size
  ) {
    throw new Error(`Invalid backup attachment size: ${context}`);
  }
  if (
    !file.missing &&
    decodedContent != null &&
    typeof file.sha256 === "string"
  ) {
    const actualSha256 = sha256Hex(decodedContent);
    if (actualSha256 !== file.sha256.toLowerCase()) {
      throw new Error(`Mismatched backup attachment fingerprint: ${context}`);
    }
  }
}

function assertSafeImportedUserDataFileKeys(data: NormalizedImportedUserData) {
  const userFileKeys = new Set<string>();
  for (const file of data.data.userFiles) {
    const fileKey = assertSafePortableFileKey(
      file.fileKey,
      `import userFile ${file.filename}`
    );
    assertUniquePortableFileKey(
      userFileKeys,
      fileKey,
      `import userFile ${file.filename}`
    );
  }

  const attachmentKeys = new Set<string>();
  for (const file of data.attachments.files) {
    const fileKey = assertSafePortableFileKey(
      file.fileKey,
      `import attachment ${file.filename}`
    );
    assertUniquePortableFileKey(
      attachmentKeys,
      fileKey,
      `import attachment ${file.filename}`
    );
    assertSafeEmbeddedAttachmentContent(
      file,
      `import attachment ${file.filename}`
    );
  }
}

function isLocalStorePayload(payload: unknown): payload is LocalStore {
  if (!payload || typeof payload !== "object") return false;

  const candidate = payload as Partial<LocalStore>;
  return (
    typeof candidate.version === "number" &&
    candidate.nextIds != null &&
    typeof candidate.nextIds === "object" &&
    Array.isArray(candidate.users) &&
    Array.isArray(candidate.localCredentials) &&
    Array.isArray(candidate.localSessions) &&
    Array.isArray(candidate.contests) &&
    Array.isArray(candidate.problems) &&
    Array.isArray(candidate.customRecords) &&
    Array.isArray(candidate.dailyGoals) &&
    Array.isArray(candidate.scheduleBlocks) &&
    Array.isArray(candidate.pomodoroSessions) &&
    Array.isArray(candidate.sleepRecords) &&
    Array.isArray(candidate.userFiles) &&
    Array.isArray(candidate.userSettings)
  );
}

function assertSafeBackupStoreFileKeys(store: LocalStore) {
  const storeFileKeys = new Set<string>();
  for (const file of store.userFiles) {
    const fileKey = assertSafePortableFileKey(
      file.fileKey,
      `store userFile ${file.id}`
    );
    assertUniquePortableFileKey(
      storeFileKeys,
      fileKey,
      `store userFile ${file.id}`
    );
  }
}

function assertSafeBackupAttachmentBundle(bundle: EmbeddedAttachmentBundle) {
  const attachmentKeys = new Set<string>();
  for (const file of bundle.files) {
    if (!file || typeof file !== "object") {
      throw new Error("Invalid backup attachment entry");
    }
    const fileKey = assertSafePortableFileKey(
      file.fileKey,
      `attachment ${file.filename}`
    );
    assertUniquePortableFileKey(
      attachmentKeys,
      fileKey,
      `attachment ${file.filename}`
    );
    assertSafeEmbeddedAttachmentContent(file, file.filename);
  }
}

function normalizeLocalBackupStorePayload(payload: unknown): LocalStore {
  if (!isLocalStorePayload(payload)) {
    throw new Error("Unsupported local backup package format");
  }

  const store = normalizeStore(payload);
  assertSafeBackupStoreFileKeys(store);
  return store;
}

function normalizePortableBackupPayload(
  payload: unknown
): LocalBackupArchive | LocalStore {
  if (isLocalBackupArchive(payload)) {
    const store = normalizeLocalBackupStorePayload(payload.store);
    assertSafeBackupAttachmentBundle(payload.attachments);
    return {
      kind: LOCAL_BACKUP_ARCHIVE_KIND,
      version: LOCAL_BACKUP_ARCHIVE_VERSION,
      createdAt:
        typeof payload.createdAt === "string"
          ? payload.createdAt
          : new Date().toISOString(),
      store,
      attachments: payload.attachments,
      warnings: Array.isArray(payload.warnings)
        ? payload.warnings.filter(
            (warning): warning is string => typeof warning === "string"
          )
        : [],
    };
  }

  if (isLocalStorePayload(payload)) {
    return normalizeLocalBackupStorePayload(payload);
  }

  throw new Error("Unsupported local backup package format");
}

function canEmbedLocalAttachments() {
  return getUploadsPublicRoot().driver === "local";
}

function readAttachmentBundle(
  files: Array<Pick<StoredUserFile, "fileKey" | "filename" | "size">>
): { bundle: EmbeddedAttachmentBundle; warnings: string[] } {
  if (!canEmbedLocalAttachments()) {
    const totalBytes = files.reduce((sum, file) => sum + (file.size ?? 0), 0);
    return {
      bundle: {
        mode: "omitted",
        totalFiles: files.length,
        totalBytes,
        files: [],
      },
      warnings:
        files.length > 0
          ? [
              "Attachment binaries were not embedded because the current storage driver is not local.",
            ]
          : [],
    };
  }

  const warnings: string[] = [];
  const archivedFiles: EmbeddedAttachmentFile[] = files.map(file => {
    const absPath = getLocalUploadAbsolutePath(file.fileKey);
    if (!fs.existsSync(absPath)) {
      warnings.push(
        `Attachment missing on disk: ${file.filename} (${file.fileKey})`
      );
      return {
        fileKey: normalizeFileKey(file.fileKey),
        filename: file.filename,
        size: file.size ?? 0,
        contentBase64: null,
        missing: true,
      };
    }

    const buffer = fs.readFileSync(absPath);
    const sha256 = sha256Hex(buffer);
    return {
      fileKey: normalizeFileKey(file.fileKey),
      filename: file.filename,
      size: buffer.length,
      contentBase64: buffer.toString("base64"),
      sha256,
      missing: false,
    };
  });

  return {
    bundle: {
      mode: "embedded",
      totalFiles: archivedFiles.length,
      totalBytes: archivedFiles.reduce((sum, file) => sum + file.size, 0),
      files: archivedFiles,
    },
    warnings,
  };
}

function writeEmbeddedAttachments(bundle: EmbeddedAttachmentBundle) {
  if (bundle.mode !== "embedded" || !canEmbedLocalAttachments()) {
    return;
  }

  writeEmbeddedAttachmentsToRoot(bundle, getLocalUploadsRootPath());
}

function writeEmbeddedAttachmentsToRoot(
  bundle: EmbeddedAttachmentBundle,
  uploadsRoot: string
) {
  for (const file of bundle.files) {
    if (file.missing || file.contentBase64 == null) continue;

    const fileKey = assertSafePortableFileKey(
      file.fileKey,
      `restore attachment ${file.filename}`
    );
    const absPath = path.join(uploadsRoot, fileKey);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, Buffer.from(file.contentBase64, "base64"));
  }
}

function removeLocalFilesByKey(fileKeys: string[]) {
  if (!canEmbedLocalAttachments()) return;

  for (const fileKey of fileKeys) {
    const absPath = getLocalUploadAbsolutePath(fileKey);
    try {
      fs.unlinkSync(absPath);
    } catch {
      // ignore missing files during cleanup
    }
  }
}

function stageLocalUploadsBundle(bundle: EmbeddedAttachmentBundle) {
  if (bundle.mode !== "embedded" || !canEmbedLocalAttachments()) {
    return null;
  }

  const uploadsRoot = getLocalUploadsRootPath();
  const parentDir = path.dirname(uploadsRoot);
  fs.mkdirSync(parentDir, { recursive: true });
  const stagedRoot = fs.mkdtempSync(
    path.join(parentDir, `.${path.basename(uploadsRoot)}-restore-`)
  );

  try {
    writeEmbeddedAttachmentsToRoot(bundle, stagedRoot);
    return stagedRoot;
  } catch (error) {
    fs.rmSync(stagedRoot, { recursive: true, force: true });
    throw error;
  }
}

function swapLocalUploadsWithStagedBundle(stagedRoot: string | null) {
  if (!stagedRoot) return;

  const uploadsRoot = getLocalUploadsRootPath();
  const parentDir = path.dirname(uploadsRoot);
  const backupRoot = path.join(
    parentDir,
    `.${path.basename(uploadsRoot)}-rollback-${process.pid}-${Date.now()}-${randomBytes(4).toString("hex")}`
  );
  let currentUploadsMoved = false;
  let stagedUploadsMoved = false;

  try {
    if (fs.existsSync(uploadsRoot)) {
      fs.renameSync(uploadsRoot, backupRoot);
      currentUploadsMoved = true;
    }
    fs.renameSync(stagedRoot, uploadsRoot);
    stagedUploadsMoved = true;
    fs.rmSync(backupRoot, { recursive: true, force: true });
  } catch (error) {
    if (currentUploadsMoved || stagedUploadsMoved) {
      fs.rmSync(uploadsRoot, { recursive: true, force: true });
    }
    if (currentUploadsMoved && fs.existsSync(backupRoot)) {
      fs.renameSync(backupRoot, uploadsRoot);
    }
    fs.rmSync(stagedRoot, { recursive: true, force: true });
    throw error;
  }
}

function withStore<T>(mutator: (store: LocalStore) => T): T {
  const store = readStore();
  const result = mutator(store);
  writeStore(store);
  return result;
}

function readOnly<T>(reader: (store: LocalStore) => T): T {
  return reader(readStore());
}

function nextId(store: LocalStore, key: keyof LocalStore["nextIds"]) {
  const id = store.nextIds[key];
  store.nextIds[key] += 1;
  return id;
}

function hashPassword(password: string, salt: string) {
  return scryptSync(password, salt, 64).toString("hex");
}

function verifyPassword(password: string, salt: string, expectedHash: string) {
  const actual = Buffer.from(hashPassword(password, salt), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function createSessionRecord(store: LocalStore, userOpenId: string) {
  const token = randomBytes(32).toString("hex");
  const createdAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + ONE_YEAR_MS).toISOString();

  store.localSessions.push({
    id: nextId(store, "localSessions"),
    tokenHash: hashSessionToken(token),
    userOpenId,
    createdAt,
    expiresAt,
  });

  return token;
}

function cleanupExpiredSessions(store: LocalStore) {
  const now = Date.now();
  store.localSessions = store.localSessions.filter(
    session => new Date(session.expiresAt).getTime() > now
  );
}

function getSessionTokenFromRequest(req: Request) {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;
  const parsed = parseCookieHeader(cookieHeader);
  return parsed[COOKIE_NAME] ?? null;
}

function findCredentialByUsername(store: LocalStore, username: string) {
  const normalized = normalizeUsername(username);
  return store.localCredentials.find(
    credential => credential.username === normalized
  );
}

function findUserByOpenId(store: LocalStore, openId: string) {
  return store.users.find(user => user.openId === openId);
}

function isLegacySingleUserStore(store: LocalStore) {
  return (
    store.localCredentials.length === 0 &&
    store.users.some(user => user.openId === LEGACY_LOCAL_USER_OPEN_ID)
  );
}

function createStoredUser(
  store: LocalStore,
  input: { openId: string; name: string; role: User["role"] }
) {
  const now = new Date().toISOString();
  const created: StoredUser = {
    id: nextId(store, "users"),
    openId: input.openId,
    name: input.name,
    email: null,
    loginMethod: LOCAL_LOGIN_METHOD,
    role: input.role,
    createdAt: now,
    updatedAt: now,
    lastSignedIn: now,
  };
  store.users.push(created);
  return created;
}

function hydrateLocalAuthUser(
  store: LocalStore,
  credential: LocalCredential
): LocalAuthUser {
  const user = findUserByOpenId(store, credential.userOpenId);
  if (!user) {
    throw new Error(`Local auth user missing for ${credential.userOpenId}`);
  }

  return {
    id: user.id,
    username: credential.username,
    name: user.name ?? credential.username,
    role: user.role,
    lastSignedIn: new Date(user.lastSignedIn),
    createdAt: new Date(user.createdAt),
  };
}

export async function listLocalAuthUsers(): Promise<LocalAuthUser[]> {
  return readOnly(store =>
    store.localCredentials
      .map(credential => hydrateLocalAuthUser(store, credential))
      .sort((a, b) => a.username.localeCompare(b.username))
  );
}

export async function listLocalUserIds(): Promise<number[]> {
  return readOnly(store => store.users.map(user => user.id));
}

export async function registerLocalAuthUser(input: {
  username: string;
  name?: string;
  password: string;
}): Promise<{ token: string; user: User }> {
  return withStore(store => {
    cleanupExpiredSessions(store);

    const username = normalizeUsername(input.username);
    const name = input.name?.trim() || input.username.trim();
    const password = input.password;

    if (!USERNAME_PATTERN.test(username)) {
      throw new Error("用户名需为 3-32 位小写字母、数字、下划线或短横线");
    }

    if (password.length < 6) {
      throw new Error("密码至少需要 6 位");
    }

    if (findCredentialByUsername(store, username)) {
      throw new Error("用户名已存在");
    }

    const openId = `local:${username}`;
    const now = new Date().toISOString();
    let user = findUserByOpenId(store, openId);

    if (!user && isLegacySingleUserStore(store)) {
      user = store.users.find(
        item => item.openId === LEGACY_LOCAL_USER_OPEN_ID
      );
      if (user) {
        user.openId = openId;
        user.name = name;
        user.loginMethod = LOCAL_LOGIN_METHOD;
        user.role = "admin";
        user.updatedAt = now;
        user.lastSignedIn = now;
      }
    }

    if (!user) {
      user = createStoredUser(store, {
        openId,
        name,
        role: store.localCredentials.length === 0 ? "admin" : "user",
      });
    } else {
      user.name = name;
      user.updatedAt = now;
      user.lastSignedIn = now;
    }

    const salt = randomBytes(16).toString("hex");
    store.localCredentials.push({
      userOpenId: user.openId,
      username,
      passwordSalt: salt,
      passwordHash: hashPassword(password, salt),
      createdAt: now,
      updatedAt: now,
    });

    const token = createSessionRecord(store, user.openId);
    return { token, user: hydrateUser(user) };
  });
}

export async function loginLocalAuthUser(input: {
  username: string;
  password: string;
}): Promise<{ token: string; user: User }> {
  return withStore(store => {
    cleanupExpiredSessions(store);

    const credential = findCredentialByUsername(store, input.username);
    if (!credential) {
      throw new Error("用户名或密码错误");
    }

    if (
      !verifyPassword(
        input.password,
        credential.passwordSalt,
        credential.passwordHash
      )
    ) {
      throw new Error("用户名或密码错误");
    }

    const user = findUserByOpenId(store, credential.userOpenId);
    if (!user) {
      throw new Error("用户不存在");
    }

    user.lastSignedIn = new Date().toISOString();
    user.updatedAt = user.lastSignedIn;
    const token = createSessionRecord(store, user.openId);

    return { token, user: hydrateUser(user) };
  });
}

export async function authenticateLocalRequest(
  req: Request
): Promise<User | null> {
  return withStore(store => {
    cleanupExpiredSessions(store);

    const token = getSessionTokenFromRequest(req);
    if (!token) return null;

    const session = store.localSessions.find(
      item => item.tokenHash === hashSessionToken(token)
    );
    if (!session) return null;

    const user = findUserByOpenId(store, session.userOpenId);
    return user ? hydrateUser(user) : null;
  });
}

export async function logoutLocalRequest(req: Request): Promise<void> {
  withStore(store => {
    cleanupExpiredSessions(store);
    const token = getSessionTokenFromRequest(req);
    if (!token) return;

    const tokenHash = hashSessionToken(token);
    store.localSessions = store.localSessions.filter(
      session => session.tokenHash !== tokenHash
    );
  });
}

export async function upsertUser(user: InsertUser): Promise<void> {
  withStore(store => {
    const now = new Date().toISOString();
    const existing = store.users.find(item => item.openId === user.openId);

    if (existing) {
      if (user.name !== undefined) existing.name = user.name ?? null;
      if (user.email !== undefined) existing.email = user.email ?? null;
      if (user.loginMethod !== undefined) {
        existing.loginMethod = user.loginMethod ?? null;
      }
      if (user.role !== undefined) existing.role = user.role;
      existing.updatedAt = now;
      existing.lastSignedIn = toIso(user.lastSignedIn ?? now);
      return;
    }

    store.users.push({
      id: nextId(store, "users"),
      openId: user.openId,
      name: user.name ?? null,
      email: user.email ?? null,
      loginMethod: user.loginMethod ?? null,
      role: user.role ?? (user.openId === ENV.ownerOpenId ? "admin" : "user"),
      createdAt: now,
      updatedAt: now,
      lastSignedIn: toIso(user.lastSignedIn ?? now),
    });
  });
}

export async function getUserByOpenId(openId: string) {
  return readOnly(store => {
    const user = store.users.find(item => item.openId === openId);
    return user ? hydrateUser(user) : undefined;
  });
}

export async function getContests(userId: number) {
  return readOnly(store =>
    store.contests
      .filter(item => item.userId === userId)
      .map(item => hydrateDate(item))
  );
}

export async function addContest(data: InsertContest) {
  return withStore(store => {
    const record: StoredContest = {
      id: nextId(store, "contests"),
      userId: data.userId,
      date: data.date,
      platform: data.platform,
      type: data.type,
      solved: data.solved ?? 0,
      ratingBefore: data.ratingBefore ?? 0,
      ratingAfter: data.ratingAfter ?? 0,
      ratingChange: data.ratingChange ?? 0,
      notes: data.notes ?? null,
      createdAt: new Date().toISOString(),
    };

    store.contests.push(record);
    return { id: record.id };
  });
}

export async function updateContest(
  id: number,
  userId: number,
  updates: Partial<InsertContest>
) {
  withStore(store => {
    const contest = store.contests.find(
      item => item.id === id && item.userId === userId
    );
    if (!contest) return;

    Object.assign(contest, updates);
  });
}

export async function deleteContest(id: number, userId: number) {
  withStore(store => {
    store.contests = store.contests.filter(
      item => !(item.id === id && item.userId === userId)
    );
  });
}

export async function getProblems(userId: number) {
  return readOnly(store =>
    store.problems
      .filter(item => item.userId === userId)
      .map(item => hydrateDate(item))
  );
}

export async function addProblem(data: InsertProblem) {
  return withStore(store => {
    const record: StoredProblem = {
      id: nextId(store, "problems"),
      userId: data.userId,
      date: data.date,
      title: data.title,
      link: data.link ?? null,
      difficulty: data.difficulty ?? 800,
      tags: data.tags ?? null,
      status: data.status ?? "AC",
      notes: data.notes ?? null,
      createdAt: new Date().toISOString(),
    };

    store.problems.push(record);
    return { id: record.id };
  });
}

export async function updateProblem(
  id: number,
  userId: number,
  updates: Partial<InsertProblem>
) {
  withStore(store => {
    const problem = store.problems.find(
      item => item.id === id && item.userId === userId
    );
    if (!problem) return;

    Object.assign(problem, updates);
  });
}

export async function deleteProblem(id: number, userId: number) {
  withStore(store => {
    store.problems = store.problems.filter(
      item => !(item.id === id && item.userId === userId)
    );
  });
}

export async function getCustomRecords(userId: number) {
  return readOnly(store =>
    store.customRecords
      .filter(item => item.userId === userId)
      .map(item => hydrateDate(item))
  );
}

export async function getCustomRecordsByIds(
  userId: number,
  recordIds: number[]
) {
  const idSet = new Set(recordIds);
  if (idSet.size === 0) return [];

  return readOnly(store =>
    store.customRecords
      .filter(item => item.userId === userId && idSet.has(item.id))
      .map(item => hydrateDate(item))
  );
}

export async function addCustomRecord(data: InsertCustomRecord) {
  return withStore(store => {
    const record: StoredCustomRecord = {
      id: nextId(store, "customRecords"),
      userId: data.userId,
      date: data.date,
      recordType: data.recordType,
      title: data.title,
      value: data.value ?? null,
      unit: data.unit ?? null,
      tags: data.tags ?? null,
      notes: data.notes ?? null,
      createdAt: new Date().toISOString(),
    };

    store.customRecords.push(record);
    return { id: record.id };
  });
}

export async function updateCustomRecord(
  id: number,
  userId: number,
  updates: Partial<InsertCustomRecord>
) {
  withStore(store => {
    const record = store.customRecords.find(
      item => item.id === id && item.userId === userId
    );
    if (!record) return;

    Object.assign(record, updates);
  });
}

export async function deleteCustomRecord(id: number, userId: number) {
  withStore(store => {
    store.customRecords = store.customRecords.filter(
      item => !(item.id === id && item.userId === userId)
    );
  });
}

export async function getDailyGoals(userId: number) {
  return readOnly(store =>
    store.dailyGoals.filter(item => item.userId === userId)
  );
}

export async function getDailyGoalByDate(userId: number, date: string) {
  return readOnly(store => {
    const record = store.dailyGoals.find(
      item => item.userId === userId && item.date === date
    );
    return record ?? null;
  });
}

export async function upsertDailyGoal(
  userId: number,
  date: string,
  target: number
) {
  return withStore(store => {
    const existing = store.dailyGoals.find(
      item => item.userId === userId && item.date === date
    );

    if (existing) {
      existing.targetProblems = target;
      return existing.id;
    }

    const record: DailyGoal = {
      id: nextId(store, "dailyGoals"),
      userId,
      date,
      targetProblems: target,
      completedProblems: 0,
    };

    store.dailyGoals.push(record);
    return record.id;
  });
}

export async function updateDailyGoal(
  id: number,
  userId: number,
  updates: Partial<DailyGoal>
) {
  withStore(store => {
    const record = store.dailyGoals.find(
      item => item.id === id && item.userId === userId
    );
    if (!record) return;

    Object.assign(record, updates);
  });
}

export async function deleteDailyGoal(id: number, userId: number) {
  withStore(store => {
    store.dailyGoals = store.dailyGoals.filter(
      item => !(item.id === id && item.userId === userId)
    );
  });
}

export async function incrementDailyGoalCompleted(
  userId: number,
  date: string
) {
  withStore(store => {
    const existing = store.dailyGoals.find(
      item => item.userId === userId && item.date === date
    );

    if (existing) {
      existing.completedProblems += 1;
      return;
    }

    store.dailyGoals.push({
      id: nextId(store, "dailyGoals"),
      userId,
      date,
      targetProblems: 3,
      completedProblems: 1,
    });
  });
}

export async function getScheduleBlocks(userId: number) {
  return readOnly(store =>
    store.scheduleBlocks.filter(item => item.userId === userId)
  );
}

export async function addScheduleBlock(data: InsertScheduleBlock) {
  return withStore(store => {
    const record: ScheduleBlock = {
      id: nextId(store, "scheduleBlocks"),
      userId: data.userId,
      title: data.title,
      category: data.category,
      dayOfWeek: data.dayOfWeek,
      startHour: data.startHour,
      startMinute: data.startMinute,
      endHour: data.endHour,
      endMinute: data.endMinute,
      color: data.color ?? "#4f46e5",
    };

    store.scheduleBlocks.push(record);
    return { id: record.id };
  });
}

export async function updateScheduleBlock(
  id: number,
  userId: number,
  updates: Partial<InsertScheduleBlock>
) {
  withStore(store => {
    const block = store.scheduleBlocks.find(
      item => item.id === id && item.userId === userId
    );
    if (!block) return;

    Object.assign(block, updates);
  });
}

export async function deleteScheduleBlock(id: number, userId: number) {
  withStore(store => {
    store.scheduleBlocks = store.scheduleBlocks.filter(
      item => !(item.id === id && item.userId === userId)
    );
  });
}

export async function getPomodoroSessions(userId: number) {
  return readOnly(store =>
    store.pomodoroSessions
      .filter(item => item.userId === userId)
      .map(item => hydrateDate(item))
  );
}

export async function addPomodoroSession(data: InsertPomodoroSession) {
  return withStore(store => {
    const record: StoredPomodoroSession = {
      id: nextId(store, "pomodoroSessions"),
      userId: data.userId,
      date: data.date,
      startTime: data.startTime,
      duration: data.duration,
      category: data.category,
      taskNote: data.taskNote ?? null,
      completed: data.completed ?? false,
      createdAt: new Date().toISOString(),
    };

    store.pomodoroSessions.push(record);
    return { id: record.id };
  });
}

export async function deletePomodoroSession(id: number, userId: number) {
  withStore(store => {
    store.pomodoroSessions = store.pomodoroSessions.filter(
      item => !(item.id === id && item.userId === userId)
    );
  });
}

export async function getSleepRecords(userId: number) {
  return readOnly(store =>
    store.sleepRecords
      .filter(item => item.userId === userId)
      .map(item => hydrateDate(item))
  );
}

export async function addSleepRecord(data: InsertSleepRecord) {
  return withStore(store => {
    const record: StoredSleepRecord = {
      id: nextId(store, "sleepRecords"),
      userId: data.userId,
      date: data.date,
      bedTime: data.bedTime,
      wakeTime: data.wakeTime,
      napMinutes: data.napMinutes ?? 0,
      quality: data.quality ?? 3,
      createdAt: new Date().toISOString(),
    };

    store.sleepRecords.push(record);
    return { id: record.id };
  });
}

export async function updateSleepRecord(
  id: number,
  userId: number,
  updates: Partial<InsertSleepRecord>
) {
  withStore(store => {
    const record = store.sleepRecords.find(
      item => item.id === id && item.userId === userId
    );
    if (!record) return;

    Object.assign(record, updates);
  });
}

export async function deleteSleepRecord(id: number, userId: number) {
  withStore(store => {
    store.sleepRecords = store.sleepRecords.filter(
      item => !(item.id === id && item.userId === userId)
    );
  });
}

export async function getUserFiles(userId: number) {
  return readOnly(store =>
    store.userFiles
      .filter(item => item.userId === userId)
      .map(item => hydrateStoredUserFile(item))
  );
}

export async function addUserFile(data: InsertUserFile) {
  return withStore(store => {
    const record: StoredUserFile = {
      id: nextId(store, "userFiles"),
      userId: data.userId,
      filename: data.filename,
      fileKey: data.fileKey,
      url: data.url,
      mimeType: data.mimeType ?? null,
      size: data.size ?? 0,
      category: data.category ?? null,
      notes: data.notes ?? null,
      createdAt: new Date().toISOString(),
    };

    store.userFiles.push(record);
    return { id: record.id };
  });
}

export async function getUserFileById(id: number, userId: number) {
  return readOnly(store => {
    const file = store.userFiles.find(
      item => item.id === id && item.userId === userId
    );
    return file ? hydrateStoredUserFile(file) : null;
  });
}

export async function getUserFileByKey(fileKey: string, userId: number) {
  return readOnly(store => {
    const file = store.userFiles.find(
      item => item.userId === userId && item.fileKey === fileKey
    );
    return file ? hydrateStoredUserFile(file) : null;
  });
}

export async function deleteUserFile(id: number, userId: number) {
  withStore(store => {
    store.userFiles = store.userFiles.filter(
      item => !(item.id === id && item.userId === userId)
    );
  });
}

export async function getUserSetting(userId: number, key: string) {
  return readOnly(store => {
    const setting = store.userSettings.find(
      item => item.userId === userId && item.settingKey === key
    );
    return setting?.settingValue ?? null;
  });
}

export async function setUserSetting(
  userId: number,
  key: string,
  value: string
) {
  withStore(store => {
    const existing = store.userSettings.find(
      item => item.userId === userId && item.settingKey === key
    );

    if (existing) {
      existing.settingValue = value;
      return;
    }

    store.userSettings.push({
      id: nextId(store, "userSettings"),
      userId,
      settingKey: key,
      settingValue: value,
    });
  });
}

export async function exportUserData(userId: number): Promise<UserDataExport> {
  return readOnly(store => {
    const user = store.users.find(item => item.id === userId);
    if (!user) {
      throw new Error("User not found");
    }

    const exportedUserFiles = store.userFiles
      .filter(item => item.userId === userId)
      .map(({ id, userId: _userId, ...rest }) => ({
        ...rest,
        fileKey: normalizeFileKey(rest.fileKey),
        url: toStoredUploadUrl(rest.fileKey),
      }));
    const { bundle, warnings: attachmentWarnings } =
      readAttachmentBundle(exportedUserFiles);

    return {
      version: USER_EXPORT_VERSION,
      exportedAt: new Date().toISOString(),
      user: {
        openId: user.openId,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      data: {
        contests: store.contests
          .filter(item => item.userId === userId)
          .map(({ id, userId: _userId, ...rest }) => rest),
        problems: store.problems
          .filter(item => item.userId === userId)
          .map(({ id, userId: _userId, tags, ...rest }) => ({
            ...rest,
            tags: parseTagsJson(tags),
          })),
        customRecords: store.customRecords
          .filter(item => item.userId === userId)
          .map(({ id, userId: _userId, tags, ...rest }) => ({
            ...rest,
            tags: parseTagsJson(tags),
          })),
        dailyGoals: store.dailyGoals
          .filter(item => item.userId === userId)
          .map(({ id, userId: _userId, ...rest }) => rest),
        scheduleBlocks: store.scheduleBlocks
          .filter(item => item.userId === userId)
          .map(({ id, userId: _userId, ...rest }) => rest),
        pomodoroSessions: store.pomodoroSessions
          .filter(item => item.userId === userId)
          .map(({ id, userId: _userId, ...rest }) => rest),
        sleepRecords: store.sleepRecords
          .filter(item => item.userId === userId)
          .map(({ id, userId: _userId, ...rest }) => rest),
        userSettings: store.userSettings
          .filter(item => item.userId === userId)
          .map(item =>
            sanitizeExportedUserSetting({
              key: item.settingKey,
              value: item.settingValue ?? null,
            })
          ),
        userFiles: exportedUserFiles,
      },
      attachments: bundle,
      warnings: attachmentWarnings,
    };
  });
}

export async function getUserImportCounts(userId: number) {
  return readOnly(store => summarizeLocalStoreForUserImport(store, userId));
}

export function validateUserDataImportPayload(payload: unknown) {
  validateImportedUserData(payload);
}

export async function importUserData(
  userId: number,
  payload: UserDataExport,
  mode: "merge" | "replace"
) {
  const normalized = validateImportedUserData(payload);
  const store = readStore();
  const warnings: string[] = [];
  const attachmentByKey = new Map(
    normalized.attachments.files.map(file => [
      assertSafePortableFileKey(
        file.fileKey,
        `import attachment ${file.filename}`
      ),
      file,
    ])
  );
  const filesToWrite: EmbeddedAttachmentBundle = {
    mode: "embedded",
    totalFiles: 0,
    totalBytes: 0,
    files: [],
  };
  let deletedFileKeys: string[] = [];

  if (!store.users.some(item => item.id === userId)) {
    throw new Error("User not found");
  }

  if (mode === "replace") {
    deletedFileKeys = store.userFiles
      .filter(item => item.userId === userId)
      .map(item => item.fileKey);
    store.contests = store.contests.filter(item => item.userId !== userId);
    store.problems = store.problems.filter(item => item.userId !== userId);
    store.customRecords = store.customRecords.filter(
      item => item.userId !== userId
    );
    store.dailyGoals = store.dailyGoals.filter(item => item.userId !== userId);
    store.scheduleBlocks = store.scheduleBlocks.filter(
      item => item.userId !== userId
    );
    store.pomodoroSessions = store.pomodoroSessions.filter(
      item => item.userId !== userId
    );
    store.sleepRecords = store.sleepRecords.filter(
      item => item.userId !== userId
    );
    store.userSettings = store.userSettings.filter(
      item => item.userId !== userId
    );
    store.userFiles = store.userFiles.filter(item => item.userId !== userId);
  }

  for (const contest of normalized.data.contests) {
    store.contests.push({
      id: nextId(store, "contests"),
      userId,
      ...contest,
    });
  }

  for (const problem of normalized.data.problems) {
    const { tags, ...rest } = problem;
    store.problems.push({
      id: nextId(store, "problems"),
      userId,
      ...rest,
      tags: JSON.stringify(tags ?? []),
    });
  }

  for (const record of normalized.data.customRecords) {
    const { tags, ...rest } = record;
    store.customRecords.push({
      id: nextId(store, "customRecords"),
      userId,
      ...rest,
      tags: JSON.stringify(tags ?? []),
    });
  }

  for (const goal of normalized.data.dailyGoals) {
    store.dailyGoals.push({
      id: nextId(store, "dailyGoals"),
      userId,
      ...goal,
    });
  }

  for (const block of normalized.data.scheduleBlocks) {
    store.scheduleBlocks.push({
      id: nextId(store, "scheduleBlocks"),
      userId,
      ...block,
    });
  }

  for (const session of normalized.data.pomodoroSessions) {
    store.pomodoroSessions.push({
      id: nextId(store, "pomodoroSessions"),
      userId,
      ...session,
    });
  }

  for (const record of normalized.data.sleepRecords) {
    store.sleepRecords.push({
      id: nextId(store, "sleepRecords"),
      userId,
      ...record,
    });
  }

  for (const setting of normalized.data.userSettings) {
    const existing = store.userSettings.find(
      item => item.userId === userId && item.settingKey === setting.key
    );
    if (existing) {
      existing.settingValue = setting.value ?? null;
    } else {
      store.userSettings.push({
        id: nextId(store, "userSettings"),
        userId,
        settingKey: setting.key,
        settingValue: setting.value ?? null,
      });
    }
  }

  let importedUserFiles = 0;
  for (const file of normalized.data.userFiles) {
    const canonicalFileKey = assertSafePortableFileKey(
      file.fileKey,
      `import userFile ${file.filename}`
    );
    const archived = attachmentByKey.get(canonicalFileKey);

    if (canEmbedLocalAttachments()) {
      if (!archived || archived.missing || archived.contentBase64 == null) {
        warnings.push(`Skipped file without binary content: ${file.filename}`);
        continue;
      }

      const nextFileKey = createImportedFileKey(
        userId,
        file.filename,
        file.fileKey
      );
      store.userFiles.push({
        id: nextId(store, "userFiles"),
        userId,
        filename: file.filename,
        fileKey: nextFileKey,
        url: toLocalUploadUrl(nextFileKey),
        mimeType: file.mimeType ?? null,
        size: archived.size,
        category: file.category ?? null,
        notes: file.notes ?? null,
        createdAt: file.createdAt,
      });
      filesToWrite.files.push({
        ...archived,
        fileKey: nextFileKey,
      });
      filesToWrite.totalBytes += archived.size;
      importedUserFiles += 1;
      continue;
    }

    store.userFiles.push({
      id: nextId(store, "userFiles"),
      userId,
      filename: file.filename,
      fileKey: canonicalFileKey,
      url: file.url,
      mimeType: file.mimeType ?? null,
      size: file.size ?? 0,
      category: file.category ?? null,
      notes: file.notes ?? null,
      createdAt: file.createdAt,
    });
    importedUserFiles += 1;
  }

  filesToWrite.totalFiles = filesToWrite.files.length;
  if (filesToWrite.files.length > 0) {
    writeEmbeddedAttachments(filesToWrite);
  }

  writeStore(store);
  if (mode === "replace" && deletedFileKeys.length > 0) {
    removeLocalFilesByKey(deletedFileKeys);
  }

  return {
    imported: {
      contests: normalized.data.contests.length,
      problems: normalized.data.problems.length,
      customRecords: normalized.data.customRecords.length,
      dailyGoals: normalized.data.dailyGoals.length,
      scheduleBlocks: normalized.data.scheduleBlocks.length,
      pomodoroSessions: normalized.data.pomodoroSessions.length,
      sleepRecords: normalized.data.sleepRecords.length,
      userSettings: normalized.data.userSettings.length,
      userFiles: importedUserFiles,
    },
    warnings,
  };
}

function writeLocalBackupPayload(
  payload: LocalBackupArchive | LocalStore,
  label = "snapshot"
): BackupInfo {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const safeLabel = normalizeBackupLabel(label);
  const backupDir = getBackupDirPath();
  const baseName = `${timestamp}-${safeLabel}`;
  let filename = assertSafeBackupFilename(`${baseName}.json`);
  let counter = 2;

  while (true) {
    const backupPath = path.join(backupDir, filename);
    try {
      writeJsonFileAtomic(backupPath, payload, { overwrite: false });
      const stats = fs.statSync(backupPath);
      return {
        filename,
        createdAt: stats.mtime.toISOString(),
        size: stats.size,
      };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") {
        throw error;
      }
      filename = assertSafeBackupFilename(`${baseName}-${counter}.json`);
      counter += 1;
    }
  }
}

function getLocalBackupFileInfo(filename: string) {
  const safeFilename = assertSafeBackupFilename(filename);
  const backupPath = path.join(getBackupDirPath(), safeFilename);

  let stats: fs.Stats;
  try {
    stats = fs.lstatSync(backupPath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error("Backup not found");
    }
    throw error;
  }

  if (!stats.isFile()) {
    throw new Error("Backup path is not a file");
  }

  return { safeFilename, backupPath, stats };
}

function readLocalBackupPayload(filename: string) {
  const { backupPath } = getLocalBackupFileInfo(filename);
  return JSON.parse(fs.readFileSync(backupPath, "utf-8"));
}

export async function createLocalBackup(
  label = "snapshot"
): Promise<BackupInfo> {
  ensureStoreFile();
  const store = readStore();
  const { bundle, warnings } = readAttachmentBundle(store.userFiles);
  const archive: LocalBackupArchive = {
    kind: LOCAL_BACKUP_ARCHIVE_KIND,
    version: LOCAL_BACKUP_ARCHIVE_VERSION,
    createdAt: new Date().toISOString(),
    store,
    attachments: bundle,
    warnings,
  };

  return writeLocalBackupPayload(archive, label);
}

export async function listLocalBackups(): Promise<BackupInfo[]> {
  const backupDir = getBackupDirPath();
  if (!fs.existsSync(backupDir)) return [];

  return fs
    .readdirSync(backupDir)
    .flatMap(filename => {
      if (!filename.endsWith(".json")) return [];

      let safeFilename: string;
      let stats: fs.Stats;
      try {
        safeFilename = assertSafeBackupFilename(filename);
        stats = fs.lstatSync(path.join(backupDir, safeFilename));
      } catch {
        return [];
      }
      if (!stats.isFile()) return [];

      return [
        {
          filename: safeFilename,
          createdAt: stats.mtime.toISOString(),
          size: stats.size,
        },
      ];
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function auditLocalBackups() {
  const backups = await listLocalBackups();
  const generatedAt = new Date().toISOString();
  const items = [];

  for (const backup of backups) {
    try {
      const inspection = await inspectLocalBackup(backup.filename);
      const attachmentDiffWarnings = inspection.attachmentDiff.supported
        ? inspection.attachmentDiff.totals.addedInBackup +
          inspection.attachmentDiff.totals.missingFromBackup +
          inspection.attachmentDiff.totals.changed +
          inspection.attachmentDiff.totals.missingInBackupBundle +
          inspection.attachmentDiff.totals.missingOnCurrentDisk
        : 1;
      const warningCount = inspection.warnings.length + attachmentDiffWarnings;
      const status: "ok" | "warning" = warningCount > 0 ? "warning" : "ok";

      items.push({
        filename: backup.filename,
        createdAt: backup.createdAt,
        size: backup.size,
        status,
        statusLabel: status === "ok" ? "通过" : "需复核",
        archiveType: inspection.archiveType,
        storeVersion: inspection.storeVersion,
        structuredRecords: inspection.counts.totalStructuredRecords,
        userFiles: inspection.counts.userFiles,
        attachmentMode: inspection.attachments.mode,
        warningCount,
        error: null,
      });
    } catch (error) {
      items.push({
        filename: backup.filename,
        createdAt: backup.createdAt,
        size: backup.size,
        status: "failed" as const,
        statusLabel: "审计失败",
        archiveType: null,
        storeVersion: null,
        structuredRecords: null,
        userFiles: null,
        attachmentMode: null,
        warningCount: 1,
        error: error instanceof Error ? error.message : "Unknown backup error",
      });
    }
  }

  return {
    generatedAt,
    total: items.length,
    okCount: items.filter(item => item.status === "ok").length,
    warningCount: items.filter(item => item.status === "warning").length,
    failedCount: items.filter(item => item.status === "failed").length,
    items,
  };
}

export async function exportLocalBackupPayload(filename: string) {
  return readLocalBackupPayload(filename);
}

export async function importLocalBackupPayload(
  payload: unknown,
  label = "imported"
): Promise<BackupInfo> {
  const normalizedPayload = normalizePortableBackupPayload(payload);
  return writeLocalBackupPayload(normalizedPayload, label);
}

export async function deleteLocalBackup(
  filename: string
): Promise<{ success: true; filename: string }> {
  const { safeFilename, backupPath } = getLocalBackupFileInfo(filename);
  fs.unlinkSync(backupPath);
  return { success: true, filename: safeFilename };
}

export async function inspectLocalBackup(
  filename: string
): Promise<LocalBackupInspection> {
  const { safeFilename, backupPath, stats } = getLocalBackupFileInfo(filename);
  const payload = JSON.parse(fs.readFileSync(backupPath, "utf-8"));

  if (isLocalBackupArchive(payload)) {
    const store = normalizeLocalBackupStorePayload(payload.store);
    assertSafeBackupAttachmentBundle(payload.attachments);
    const impact = await buildBackupInspectionImpact(
      store,
      payload.attachments
    );
    const attachments = summarizeBackupAttachments(payload.attachments);
    const warnings = [...(payload.warnings ?? [])];
    if (attachments.missingFiles > 0) {
      warnings.push(
        `${attachments.missingFiles} uploaded file(s) were missing when this backup was created.`
      );
    }

    return {
      filename: safeFilename,
      archiveType: "archive",
      createdAt: payload.createdAt,
      size: stats.size,
      storeVersion: store.version,
      counts: impact.counts,
      currentCounts: impact.currentCounts,
      countDeltas: impact.countDeltas,
      recordDiff: impact.recordDiff,
      attachmentDiff: impact.attachmentDiff,
      attachments,
      warnings,
    };
  }

  const store = normalizeLocalBackupStorePayload(payload);
  const impact = await buildBackupInspectionImpact(store, null);

  return {
    filename: safeFilename,
    archiveType: "legacy-json",
    createdAt: stats.mtime.toISOString(),
    size: stats.size,
    storeVersion: store.version,
    counts: impact.counts,
    currentCounts: impact.currentCounts,
    countDeltas: impact.countDeltas,
    recordDiff: impact.recordDiff,
    attachmentDiff: impact.attachmentDiff,
    attachments: summarizeBackupAttachments(null),
    warnings: [
      "Legacy JSON-only backup: uploaded attachment binaries are not embedded in this file.",
    ],
  };
}

export async function restoreLocalBackup(filename: string): Promise<void> {
  const { backupPath } = getLocalBackupFileInfo(filename);
  const payload = JSON.parse(fs.readFileSync(backupPath, "utf-8"));

  if (isLocalBackupArchive(payload)) {
    const store = normalizeLocalBackupStorePayload(payload.store);
    assertSafeBackupAttachmentBundle(payload.attachments);
    const currentStore = readStore();
    const stagedUploadsRoot = stageLocalUploadsBundle(payload.attachments);

    try {
      writeStore(store);
      swapLocalUploadsWithStagedBundle(stagedUploadsRoot);
    } catch (error) {
      try {
        writeStore(currentStore);
      } catch {
        // Keep the original restore failure visible; rollback is best effort.
      }
      if (stagedUploadsRoot && fs.existsSync(stagedUploadsRoot)) {
        fs.rmSync(stagedUploadsRoot, { recursive: true, force: true });
      }
      throw error;
    }
    return;
  }

  writeStore(normalizeLocalBackupStorePayload(payload));
}
