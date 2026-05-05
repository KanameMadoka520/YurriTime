export type BackupRestoreImpactCounts = {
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

export type BackupRestoreImpactPanelProps = {
  currentCounts: BackupRestoreImpactCounts;
  backupCounts: BackupRestoreImpactCounts;
  countDeltas: BackupRestoreImpactCounts;
};

function formatBackupCountDelta(value: number) {
  if (value > 0) return `+${value}`;
  return `${value}`;
}

function formatBackupCountDeltaTone(value: number) {
  if (value < 0) return "text-amber-700 dark:text-amber-300";
  if (value > 0) return "text-emerald-700 dark:text-emerald-300";
  return "text-muted-foreground";
}

function BackupImpactCountLine({
  label,
  current,
  backup,
  delta,
}: {
  label: string;
  current: number;
  backup: number;
  delta: number;
}) {
  return (
    <p>
      {label}：{current} -&gt; {backup}{" "}
      <span className={formatBackupCountDeltaTone(delta)}>
        ({formatBackupCountDelta(delta)})
      </span>
    </p>
  );
}

function summarizeRestoreImpact(input: {
  countDeltas: BackupRestoreImpactCounts;
  algorithmDelta: number;
}) {
  const rows = [
    { label: "用户", delta: input.countDeltas.users },
    { label: "结构化记录", delta: input.countDeltas.totalStructuredRecords },
    { label: "自定义记录", delta: input.countDeltas.customRecords },
    { label: "文件记录", delta: input.countDeltas.userFiles },
    { label: "设置", delta: input.countDeltas.userSettings },
    { label: "算法记录", delta: input.algorithmDelta },
    { label: "每日目标", delta: input.countDeltas.dailyGoals },
    { label: "日程", delta: input.countDeltas.scheduleBlocks },
    { label: "番茄", delta: input.countDeltas.pomodoroSessions },
    { label: "睡眠", delta: input.countDeltas.sleepRecords },
  ];
  const losses = rows.filter(row => row.delta < 0);
  const gains = rows.filter(row => row.delta > 0);

  if (losses.length > 0) {
    return `需确认：恢复后 ${losses
      .map(row => `${row.label} ${Math.abs(row.delta)}`)
      .join("、")} 会减少，建议先创建当前快照或下载便携备份包。`;
  }

  if (gains.length > 0) {
    return `低风险：恢复主要会增加 ${gains
      .map(row => `${row.label} ${row.delta}`)
      .join("、")}，未发现数量减少模块。`;
  }

  return "低风险：快照数量与当前数据一致，仍建议检查记录级差异后再恢复。";
}

export function BackupRestoreImpactPanel({
  currentCounts,
  backupCounts,
  countDeltas,
}: BackupRestoreImpactPanelProps) {
  const currentAlgorithmCount = currentCounts.contests + currentCounts.problems;
  const backupAlgorithmCount = backupCounts.contests + backupCounts.problems;
  const algorithmDelta = countDeltas.contests + countDeltas.problems;

  return (
    <div className="mt-3 rounded-xl border border-border/60 bg-background/60 p-3">
      <p className="text-xs font-medium text-foreground">恢复影响预估</p>
      <p className="mt-1 text-xs text-muted-foreground">
        下面是“当前数据 -&gt; 快照数据”的数量变化。恢复仍会替换整个本地
        store，不是局部合并。
      </p>
      <p className="mt-2 text-xs text-muted-foreground">
        恢复建议：
        {summarizeRestoreImpact({ countDeltas, algorithmDelta })}
      </p>
      <div className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2 lg:grid-cols-4">
        <BackupImpactCountLine
          label="用户"
          current={currentCounts.users}
          backup={backupCounts.users}
          delta={countDeltas.users}
        />
        <BackupImpactCountLine
          label="结构化记录"
          current={currentCounts.totalStructuredRecords}
          backup={backupCounts.totalStructuredRecords}
          delta={countDeltas.totalStructuredRecords}
        />
        <BackupImpactCountLine
          label="自定义记录"
          current={currentCounts.customRecords}
          backup={backupCounts.customRecords}
          delta={countDeltas.customRecords}
        />
        <BackupImpactCountLine
          label="文件记录"
          current={currentCounts.userFiles}
          backup={backupCounts.userFiles}
          delta={countDeltas.userFiles}
        />
        <BackupImpactCountLine
          label="设置"
          current={currentCounts.userSettings}
          backup={backupCounts.userSettings}
          delta={countDeltas.userSettings}
        />
        <BackupImpactCountLine
          label="算法记录"
          current={currentAlgorithmCount}
          backup={backupAlgorithmCount}
          delta={algorithmDelta}
        />
        <BackupImpactCountLine
          label="每日目标"
          current={currentCounts.dailyGoals}
          backup={backupCounts.dailyGoals}
          delta={countDeltas.dailyGoals}
        />
        <BackupImpactCountLine
          label="日程"
          current={currentCounts.scheduleBlocks}
          backup={backupCounts.scheduleBlocks}
          delta={countDeltas.scheduleBlocks}
        />
        <BackupImpactCountLine
          label="番茄"
          current={currentCounts.pomodoroSessions}
          backup={backupCounts.pomodoroSessions}
          delta={countDeltas.pomodoroSessions}
        />
        <BackupImpactCountLine
          label="睡眠"
          current={currentCounts.sleepRecords}
          backup={backupCounts.sleepRecords}
          delta={countDeltas.sleepRecords}
        />
      </div>
    </div>
  );
}
