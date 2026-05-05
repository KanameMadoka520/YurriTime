import type {
  UserImportMode,
  UserImportPreview,
  UserImportPreviewCounts,
} from "./userImportPreview";

export type UserImportImpactCounts = UserImportPreviewCounts;

export type UserImportImpactPreview = {
  mode: UserImportMode;
  currentCounts: UserImportImpactCounts;
  incomingCounts: UserImportImpactCounts;
  afterCounts: UserImportImpactCounts;
  countDeltas: UserImportImpactCounts;
  replacedCounts: UserImportImpactCounts;
  restorableUserFiles: number;
  skippedUserFiles: number;
  settingProjectionExact: boolean;
  summary: string;
  settingsNote: string;
  replacementNote: string | null;
};

const zeroCounts: UserImportImpactCounts = {
  contests: 0,
  problems: 0,
  customRecords: 0,
  dailyGoals: 0,
  scheduleBlocks: 0,
  pomodoroSessions: 0,
  sleepRecords: 0,
  userSettings: 0,
  userFiles: 0,
  totalStructuredRecords: 0,
};

function addCounts(
  left: UserImportImpactCounts,
  right: UserImportImpactCounts
): UserImportImpactCounts {
  return {
    contests: left.contests + right.contests,
    problems: left.problems + right.problems,
    customRecords: left.customRecords + right.customRecords,
    dailyGoals: left.dailyGoals + right.dailyGoals,
    scheduleBlocks: left.scheduleBlocks + right.scheduleBlocks,
    pomodoroSessions: left.pomodoroSessions + right.pomodoroSessions,
    sleepRecords: left.sleepRecords + right.sleepRecords,
    userSettings: left.userSettings + right.userSettings,
    userFiles: left.userFiles + right.userFiles,
    totalStructuredRecords:
      left.totalStructuredRecords + right.totalStructuredRecords,
  };
}

function subtractCounts(
  left: UserImportImpactCounts,
  right: UserImportImpactCounts
): UserImportImpactCounts {
  return {
    contests: left.contests - right.contests,
    problems: left.problems - right.problems,
    customRecords: left.customRecords - right.customRecords,
    dailyGoals: left.dailyGoals - right.dailyGoals,
    scheduleBlocks: left.scheduleBlocks - right.scheduleBlocks,
    pomodoroSessions: left.pomodoroSessions - right.pomodoroSessions,
    sleepRecords: left.sleepRecords - right.sleepRecords,
    userSettings: left.userSettings - right.userSettings,
    userFiles: left.userFiles - right.userFiles,
    totalStructuredRecords:
      left.totalStructuredRecords - right.totalStructuredRecords,
  };
}

function toIncomingCounts(preview: UserImportPreview): UserImportImpactCounts {
  const restorableUserFiles = preview.valid
    ? Math.min(preview.counts.userFiles, preview.attachments.embeddedFiles)
    : 0;

  return {
    ...preview.counts,
    userFiles: restorableUserFiles,
  };
}

export function buildUserImportImpactPreview(input: {
  currentCounts: UserImportImpactCounts;
  preview: UserImportPreview;
  mode: UserImportMode;
}): UserImportImpactPreview {
  const incomingCounts = toIncomingCounts(input.preview);
  const restorableUserFiles = incomingCounts.userFiles;
  const skippedUserFiles = Math.max(
    0,
    input.preview.counts.userFiles - restorableUserFiles
  );
  const isReplace = input.mode === "replace";
  const replacedCounts = isReplace ? input.currentCounts : zeroCounts;
  const afterCounts = isReplace
    ? incomingCounts
    : addCounts(input.currentCounts, incomingCounts);
  const countDeltas = subtractCounts(afterCounts, input.currentCounts);
  const settingProjectionExact = isReplace || incomingCounts.userSettings === 0;
  const settingsNote = isReplace
    ? `替换导入会先清空当前 ${input.currentCounts.userSettings} 项设置，再写入 ${incomingCounts.userSettings} 项设置。`
    : incomingCounts.userSettings > 0
      ? `合并导入会写入 ${incomingCounts.userSettings} 项设置；同名设置会被覆盖，因此导入后设置总数最多为 ${afterCounts.userSettings}。`
      : "导入包不包含设置项。";
  const replacementNote = isReplace
    ? `替换导入会先移除当前 ${input.currentCounts.totalStructuredRecords} 条结构化记录、${input.currentCounts.userFiles} 个文件记录和 ${input.currentCounts.userSettings} 项设置。`
    : null;
  const summary = isReplace
    ? `替换后预计保留 ${afterCounts.totalStructuredRecords} 条结构化记录、${afterCounts.userFiles} 个可恢复文件记录和 ${afterCounts.userSettings} 项设置。`
    : `合并后预计新增 ${incomingCounts.totalStructuredRecords} 条结构化记录、${restorableUserFiles} 个可恢复文件记录；当前账号最多变为 ${afterCounts.totalStructuredRecords} 条结构化记录和 ${afterCounts.userFiles} 个文件记录。`;

  return {
    mode: input.mode,
    currentCounts: input.currentCounts,
    incomingCounts,
    afterCounts,
    countDeltas,
    replacedCounts,
    restorableUserFiles,
    skippedUserFiles,
    settingProjectionExact,
    summary,
    settingsNote,
    replacementNote,
  };
}
