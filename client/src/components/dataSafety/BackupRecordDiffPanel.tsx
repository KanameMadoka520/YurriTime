import { Badge } from "@/components/ui/badge";

export type BackupRecordDiffTotals = {
  addedInBackup: number;
  missingFromBackup: number;
  changed: number;
  common: number;
};

export type BackupRecordDiffExample = {
  key: string;
  label: string;
  owner?: string;
  date?: string;
  currentLabel?: string;
  backupLabel?: string;
};

export type BackupRecordDiffModule = BackupRecordDiffTotals & {
  key: string;
  label: string;
  addedExamples: readonly BackupRecordDiffExample[];
  missingExamples: readonly BackupRecordDiffExample[];
  changedExamples: readonly BackupRecordDiffExample[];
  truncated: boolean;
};

export type BackupRecordDiff = {
  totals: BackupRecordDiffTotals;
  modules: readonly BackupRecordDiffModule[];
  exampleLimit: number;
  truncated: boolean;
};

export type BackupRecordDiffPanelProps = {
  diff: BackupRecordDiff;
};

function formatBackupRecordDiffModuleLabel(key: string, fallback: string) {
  switch (key) {
    case "users":
      return "用户";
    case "contests":
      return "竞赛记录";
    case "problems":
      return "题目记录";
    case "customRecords":
      return "自定义记录";
    case "dailyGoals":
      return "每日目标";
    case "scheduleBlocks":
      return "日程块";
    case "pomodoroSessions":
      return "番茄钟";
    case "sleepRecords":
      return "睡眠记录";
    case "userSettings":
      return "用户设置";
    case "userFiles":
      return "文件记录";
    default:
      return fallback;
  }
}

function hasBackupRecordDiffChanges(recordDiff: {
  totals: BackupRecordDiffTotals;
}) {
  return (
    recordDiff.totals.addedInBackup > 0 ||
    recordDiff.totals.missingFromBackup > 0 ||
    recordDiff.totals.changed > 0
  );
}

function formatBackupRecordDiffExample(example: BackupRecordDiffExample) {
  return [example.date, example.owner, example.label]
    .filter(Boolean)
    .join(" · ");
}

function formatBackupRecordDiffChangedExample(
  example: BackupRecordDiffExample
) {
  const currentLabel = example.currentLabel ?? example.label;
  const backupLabel = example.backupLabel ?? example.label;
  const prefix = [example.date, example.owner].filter(Boolean).join(" · ");
  const diffLabel =
    currentLabel === backupLabel
      ? backupLabel
      : `当前：${currentLabel} -> 快照：${backupLabel}`;
  return prefix ? `${prefix} · ${diffLabel}` : diffLabel;
}

function summarizeBackupRecordRestoreRisk(diff: BackupRecordDiff) {
  if (diff.totals.missingFromBackup > 0 || diff.totals.changed > 0) {
    return `需确认：恢复会移除 ${diff.totals.missingFromBackup} 条当前记录并覆盖 ${diff.totals.changed} 条记录，建议先下载便携备份包再恢复。`;
  }

  if (diff.totals.addedInBackup > 0) {
    return `低风险：恢复会从快照带回 ${diff.totals.addedInBackup} 条记录，当前未发现会被移除或覆盖的记录。`;
  }

  return "低风险：记录级对比未发现新增、移除或内容覆盖风险。";
}

export function BackupRecordDiffPanel({ diff }: BackupRecordDiffPanelProps) {
  return (
    <div className="mt-4 rounded-lg border border-border/60 bg-background/70 p-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-foreground">记录级差异摘要</p>
          <p className="mt-1 text-xs text-muted-foreground">
            只显示前 {diff.exampleLimit}{" "}
            条示例；这是恢复前的只读辅助信息，不代表局部恢复。文件记录差异只比较元数据，附件二进制覆盖风险请结合上方附件状态判断。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">
            快照会新增 {diff.totals.addedInBackup}
          </Badge>
          <Badge variant="outline">
            当前会移除 {diff.totals.missingFromBackup}
          </Badge>
          <Badge variant="outline">内容会覆盖 {diff.totals.changed}</Badge>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        恢复风险：{summarizeBackupRecordRestoreRisk(diff)}
      </p>
      {!hasBackupRecordDiffChanges(diff) ? (
        <p className="mt-3 text-xs text-emerald-700 dark:text-emerald-300">
          记录级对比未发现新增、移除或内容覆盖风险。
        </p>
      ) : (
        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          {diff.modules
            .filter(
              module =>
                module.addedInBackup > 0 ||
                module.missingFromBackup > 0 ||
                module.changed > 0
            )
            .map(module => (
              <div
                key={module.key}
                className="rounded-lg border border-border/60 bg-background/80 p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium text-foreground">
                    {formatBackupRecordDiffModuleLabel(
                      module.key,
                      module.label
                    )}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    <Badge variant="outline">+{module.addedInBackup}</Badge>
                    <Badge variant="outline">-{module.missingFromBackup}</Badge>
                    <Badge variant="outline">改{module.changed}</Badge>
                  </div>
                </div>
                {module.addedExamples.length > 0 ? (
                  <div className="mt-2 space-y-1">
                    <p className="text-xs text-emerald-700 dark:text-emerald-300">
                      恢复会从快照带回：
                    </p>
                    {module.addedExamples.map(example => (
                      <p
                        key={`added-${example.key}`}
                        className="text-xs text-muted-foreground"
                      >
                        - {formatBackupRecordDiffExample(example)}
                      </p>
                    ))}
                  </div>
                ) : null}
                {module.missingExamples.length > 0 ? (
                  <div className="mt-2 space-y-1">
                    <p className="text-xs text-amber-700 dark:text-amber-300">
                      恢复会移除当前数据：
                    </p>
                    {module.missingExamples.map(example => (
                      <p
                        key={`missing-${example.key}`}
                        className="text-xs text-muted-foreground"
                      >
                        - {formatBackupRecordDiffExample(example)}
                      </p>
                    ))}
                  </div>
                ) : null}
                {module.changedExamples.length > 0 ? (
                  <div className="mt-2 space-y-1">
                    <p className="text-xs text-sky-700 dark:text-sky-300">
                      恢复会用快照版本覆盖：
                    </p>
                    {module.changedExamples.map(example => (
                      <p
                        key={`changed-${example.key}`}
                        className="text-xs text-muted-foreground"
                      >
                        - {formatBackupRecordDiffChangedExample(example)}
                      </p>
                    ))}
                  </div>
                ) : null}
                {module.truncated ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    此模块还有更多差异未展开显示。
                  </p>
                ) : null}
              </div>
            ))}
        </div>
      )}
      {diff.truncated ? (
        <p className="mt-3 text-xs text-muted-foreground">
          差异示例已截断；如需完整核查，请先下载便携备份包再离线对比。
        </p>
      ) : null}
    </div>
  );
}
