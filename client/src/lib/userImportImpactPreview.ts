import type {
  UserImportMode,
  UserImportPreview,
  UserImportPreviewCounts,
} from "./userImportPreview";

export type UserImportImpactCounts = UserImportPreviewCounts;
export type UserImportCurrentCounts = UserImportImpactCounts & {
  settingKeys?: readonly string[];
};

export type UserImportSettingKeyImpact = {
  exact: boolean;
  incomingSettings: number;
  newSettings: number | null;
  overwrittenSettings: number | null;
};

export type UserImportImpactPreview = {
  mode: UserImportMode;
  currentCounts: UserImportCurrentCounts;
  incomingCounts: UserImportImpactCounts;
  afterCounts: UserImportImpactCounts;
  countDeltas: UserImportImpactCounts;
  replacedCounts: UserImportImpactCounts;
  restorableUserFiles: number;
  skippedUserFiles: number;
  settingProjectionExact: boolean;
  settingKeyImpact: UserImportSettingKeyImpact;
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

function normalizeSettingKey(value: string) {
  return value.trim().toLocaleLowerCase();
}

function buildSettingKeyImpact(input: {
  currentSettingKeys?: readonly string[];
  incomingSettingKeys: readonly string[];
  incomingSettings: number;
}): UserImportSettingKeyImpact {
  if (!input.currentSettingKeys) {
    return {
      exact: input.incomingSettings === 0,
      incomingSettings: input.incomingSettings,
      newSettings: null,
      overwrittenSettings: null,
    };
  }

  const currentKeys = new Set(
    input.currentSettingKeys.map(normalizeSettingKey).filter(Boolean)
  );
  const incomingKeys = Array.from(
    new Set(input.incomingSettingKeys.map(normalizeSettingKey).filter(Boolean))
  );
  if (input.incomingSettings > 0 && incomingKeys.length === 0) {
    return {
      exact: false,
      incomingSettings: input.incomingSettings,
      newSettings: null,
      overwrittenSettings: null,
    };
  }

  const overwrittenSettings = incomingKeys.filter(key =>
    currentKeys.has(key)
  ).length;
  const newSettings = incomingKeys.filter(key => !currentKeys.has(key)).length;

  return {
    exact: true,
    incomingSettings: input.incomingSettings,
    newSettings,
    overwrittenSettings,
  };
}

export function buildUserImportImpactPreview(input: {
  currentCounts: UserImportCurrentCounts;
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
  const settingKeyImpact = buildSettingKeyImpact({
    currentSettingKeys: input.currentCounts.settingKeys,
    incomingSettingKeys: input.preview.settingKeys,
    incomingSettings: incomingCounts.userSettings,
  });
  const afterCounts = isReplace
    ? incomingCounts
    : {
        ...addCounts(input.currentCounts, incomingCounts),
        userSettings: settingKeyImpact.exact
          ? input.currentCounts.userSettings +
            (settingKeyImpact.newSettings ?? 0)
          : input.currentCounts.userSettings + incomingCounts.userSettings,
      };
  const countDeltas = subtractCounts(afterCounts, input.currentCounts);
  const settingProjectionExact = isReplace || settingKeyImpact.exact;
  const settingsNote = isReplace
    ? `替换导入会先清空当前 ${input.currentCounts.userSettings} 项设置，再写入 ${incomingCounts.userSettings} 项设置。`
    : incomingCounts.userSettings > 0 && settingKeyImpact.exact
      ? `合并导入会写入 ${incomingCounts.userSettings} 项设置，其中 ${settingKeyImpact.overwrittenSettings ?? 0} 项覆盖同名设置、${settingKeyImpact.newSettings ?? 0} 项新增；导入后设置总数预计为 ${afterCounts.userSettings}。`
      : incomingCounts.userSettings > 0
        ? `合并导入会写入 ${incomingCounts.userSettings} 项设置；同名设置会被覆盖，因此导入后设置总数上限为 ${afterCounts.userSettings}，实际总数可能更低。`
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
    settingKeyImpact,
    summary,
    settingsNote,
    replacementNote,
  };
}
