import type { SystemServicesHealth } from "@shared/system";
import {
  buildLocalReadinessActionPlan,
  formatLocalReadinessReportJson,
  formatLocalReadinessReportMarkdown,
  type LocalReadinessReport,
} from "./localReadiness";
import {
  formatLocalBackupRetentionReportJson,
  formatLocalBackupRetentionReportMarkdown,
  type LocalBackupRetentionReport,
} from "./localBackupRetention";
import {
  formatServiceHealthJson,
  formatServiceHealthMarkdown,
} from "./serviceHealth";
import {
  formatUserFileInventoryJson,
  formatUserFileInventoryMarkdown,
  type UserFileInventoryItem,
} from "./userFileInventory";
import {
  getNextLocalSetupGuideStep,
  type LocalSetupGuideReport,
} from "./localSetupGuide";
import {
  formatAttachmentRestoreSourceLabel,
  summarizeAttachmentRestoreHistoryRecord,
  type DataSafetyAttachmentRestoreRecord,
} from "./dataSafety";

export type LocalDiagnosticsBundleInput = {
  localReadiness: LocalReadinessReport;
  services: SystemServicesHealth | null;
  backupRetention: LocalBackupRetentionReport;
  attachmentFiles: readonly UserFileInventoryItem[];
  localSetupGuide?: LocalSetupGuideReport | null;
  localSetupGuideStateUpdatedAt?: string | null;
  attachmentRestoreHistory?: readonly DataSafetyAttachmentRestoreRecord[];
  generatedAt?: string | Date;
};

const ATTACHMENT_RESTORE_RECORD_LIMIT = 20;
const ATTACHMENT_RESTORE_FILE_PREVIEW_LIMIT = 5;

function resolveGeneratedAt(value: string | Date | undefined) {
  return value instanceof Date
    ? value.toISOString()
    : (value ?? new Date().toISOString());
}

function parseSectionJson(value: string) {
  return JSON.parse(value) as unknown;
}

function buildLocalSetupGuideSection(input: LocalDiagnosticsBundleInput) {
  const report = input.localSetupGuide;

  if (!report) {
    return {
      schema: "yurritime.localSetupGuide.v1",
      available: false,
      stateUpdatedAt: input.localSetupGuideStateUpdatedAt ?? null,
      summary: null,
      nextStep: null,
      steps: [],
    };
  }

  const nextStep = getNextLocalSetupGuideStep(report);

  return {
    schema: "yurritime.localSetupGuide.v1",
    available: true,
    stateUpdatedAt: input.localSetupGuideStateUpdatedAt ?? null,
    summary: report.summary,
    nextStep: nextStep
      ? {
          id: nextStep.id,
          order: nextStep.order,
          title: nextStep.title,
          description: nextStep.description,
          status: nextStep.status,
          source: nextStep.source,
          optional: nextStep.optional,
          nextActionLabel: nextStep.nextActionLabel,
        }
      : null,
    steps: report.steps.map(step => ({
      id: step.id,
      title: step.title,
      description: step.description,
      status: step.status,
      source: step.source,
      canToggle: step.canToggle,
      optional: step.optional,
      autoCompleted: step.autoCompleted,
    })),
  };
}

function getLatestAttachmentRestoreCreatedAt(
  history: readonly DataSafetyAttachmentRestoreRecord[]
) {
  return history.reduce<string | null>((latest, record) => {
    if (!latest) return record.createdAt;

    const latestTime = Date.parse(latest);
    const currentTime = Date.parse(record.createdAt);
    if (Number.isNaN(currentTime)) return latest;
    if (Number.isNaN(latestTime)) return record.createdAt;

    return currentTime > latestTime ? record.createdAt : latest;
  }, null);
}

function buildAttachmentRestoreHistorySection(
  history: readonly DataSafetyAttachmentRestoreRecord[] = []
) {
  const totals = history.reduce(
    (acc, record) => {
      const totalAttempted =
        record.restoredCount + record.skippedCount + record.failedCount;

      return {
        restored: acc.restored + record.restoredCount,
        skipped: acc.skipped + record.skippedCount,
        failed: acc.failed + record.failedCount,
        attempted: acc.attempted + totalAttempted,
      };
    },
    { restored: 0, skipped: 0, failed: 0, attempted: 0 }
  );
  const riskCounts = {
    ok: 0,
    warning: 0,
    action: 0,
  };
  const replayModeCounts = {
    fingerprint: 0,
    filename: 0,
  };
  const records = history
    .slice(0, ATTACHMENT_RESTORE_RECORD_LIMIT)
    .map(record => {
      const summary = summarizeAttachmentRestoreHistoryRecord(record);
      riskCounts[summary.riskLevel] += 1;
      replayModeCounts[summary.replayMode] += 1;

      return {
        createdAt: record.createdAt,
        sourceFileName: record.sourceFileName,
        packageSource: record.packageSource,
        packageSourceLabel: formatAttachmentRestoreSourceLabel(
          record.packageSource
        ),
        restoredCount: record.restoredCount,
        skippedCount: record.skippedCount,
        failedCount: record.failedCount,
        totalAttempted: summary.totalAttempted,
        selectedCategories: record.selectedCategories,
        restoredFileCount: record.restoredFiles.length,
        restoredFilesPreview: record.restoredFiles.slice(
          0,
          ATTACHMENT_RESTORE_FILE_PREVIEW_LIMIT
        ),
        restoredFingerprintsCount: record.restoredFingerprints.length,
        replayMode: summary.replayMode,
        replayModeLabel: summary.replayModeLabel,
        riskLevel: summary.riskLevel,
        riskLabel: summary.riskLabel,
        statusLabel: summary.statusLabel,
        statusDescription: summary.statusDescription,
        advice: summary.advice,
      };
    });

  return {
    schema: "yurritime.attachmentRestoreHistory.v1",
    totalRecords: history.length,
    includedRecords: records.length,
    latestCreatedAt: getLatestAttachmentRestoreCreatedAt(history),
    totals,
    riskCounts,
    replayModeCounts,
    records,
  };
}

function formatLocalSetupGuideSectionMarkdown(
  section: ReturnType<typeof buildLocalSetupGuideSection>
) {
  if (!section.available || !section.summary) {
    return [
      "# YurriTime 本地设置向导",
      "",
      "- 状态：未加载",
      "- 下一步：暂无",
      "",
    ].join("\n");
  }

  const nextStep = section.nextStep
    ? `${section.nextStep.order}. ${section.nextStep.title}：${section.nextStep.nextActionLabel}`
    : "全部完成";
  const steps = section.steps.map(
    step =>
      `- ${step.title}：${step.status}${step.optional ? "（可选）" : ""}`
  );

  return [
    "# YurriTime 本地设置向导",
    "",
    `- 状态：${section.summary.status}`,
    `- 进度：${section.summary.progressPercent}%`,
    `- 必做步骤：${section.summary.completedRequiredCount} / ${section.summary.requiredCount}`,
    `- 可选步骤：${section.summary.completedOptionalCount} / ${section.summary.optionalCount}`,
    `- 最近手动更新：${section.stateUpdatedAt ?? "无"}`,
    `- 下一步：${nextStep}`,
    "",
    "## 步骤状态",
    ...steps,
    "",
  ].join("\n");
}

function formatAttachmentRestoreHistoryMarkdown(
  section: ReturnType<typeof buildAttachmentRestoreHistorySection>
) {
  const records =
    section.records.length > 0
      ? section.records.map(
          record =>
            `- ${record.createdAt} · ${record.sourceFileName} · ${record.statusLabel} · ${record.riskLabel} · ${record.replayModeLabel}`
        )
      : ["- 暂无恢复演练历史"];

  return [
    "# YurriTime 附件恢复演练历史",
    "",
    `- 历史条数：${section.totalRecords}`,
    `- 最近恢复：${section.latestCreatedAt ?? "无"}`,
    `- 总处理：${section.totals.attempted}`,
    `- 已恢复 / 跳过 / 失败：${section.totals.restored} / ${section.totals.skipped} / ${section.totals.failed}`,
    `- 风险分布：低风险 ${section.riskCounts.ok}，需复核 ${section.riskCounts.warning}，需处理 ${section.riskCounts.action}`,
    `- 回放方式：内容指纹 ${section.replayModeCounts.fingerprint}，文件名 ${section.replayModeCounts.filename}`,
    "",
    "## 最近记录",
    ...records,
    "",
  ].join("\n");
}

export function formatLocalDiagnosticsBundleJson(
  input: LocalDiagnosticsBundleInput
) {
  const generatedAt = resolveGeneratedAt(input.generatedAt);
  const localSetupGuide = buildLocalSetupGuideSection(input);
  const attachmentRestoreHistory = buildAttachmentRestoreHistorySection(
    input.attachmentRestoreHistory
  );

  return JSON.stringify(
    {
      schema: "yurritime.localDiagnosticsBundle.v1",
      generatedAt,
      summary: {
        readinessStatus: input.localReadiness.summary.status,
        readinessScore: input.localReadiness.summary.score,
        serviceStatus: input.services?.status ?? "unknown",
        backupStatus: input.backupRetention.status,
        backupCount: input.backupRetention.totalCount,
        attachmentCount: input.attachmentFiles.length,
        setupGuideStatus: input.localSetupGuide?.summary.status ?? "unknown",
        setupGuideProgressPercent:
          input.localSetupGuide?.summary.progressPercent ?? null,
        attachmentRestoreHistoryCount:
          attachmentRestoreHistory.totalRecords,
        attachmentRestoreLatestCreatedAt:
          attachmentRestoreHistory.latestCreatedAt,
        actionPlan: buildLocalReadinessActionPlan(input.localReadiness, 6),
      },
      sections: {
        localReadiness: parseSectionJson(
          formatLocalReadinessReportJson(input.localReadiness, { generatedAt })
        ),
        localSetupGuide,
        serviceHealth: parseSectionJson(
          formatServiceHealthJson(input.services, { generatedAt })
        ),
        backupRetention: parseSectionJson(
          formatLocalBackupRetentionReportJson(input.backupRetention, {
            generatedAt,
          })
        ),
        attachmentInventory: parseSectionJson(
          formatUserFileInventoryJson(input.attachmentFiles, { generatedAt })
        ),
        attachmentRestoreHistory,
      },
    },
    null,
    2
  );
}

export function formatLocalDiagnosticsBundleMarkdown(
  input: LocalDiagnosticsBundleInput
) {
  const generatedAt = resolveGeneratedAt(input.generatedAt);
  const localSetupGuide = buildLocalSetupGuideSection(input);
  const attachmentRestoreHistory = buildAttachmentRestoreHistorySection(
    input.attachmentRestoreHistory
  );

  return [
    "# YurriTime 本地诊断包",
    "",
    "## 总览",
    `- 生成时间：${generatedAt}`,
    `- 本地就绪：${input.localReadiness.summary.status} / ${input.localReadiness.summary.score}`,
    `- 服务健康：${input.services?.status ?? "unknown"}`,
    `- 快照保留：${input.backupRetention.status} / ${input.backupRetention.totalCount} 个快照`,
    `- 附件数量：${input.attachmentFiles.length}`,
    `- 本地向导：${input.localSetupGuide?.summary.status ?? "unknown"} / ${input.localSetupGuide?.summary.progressPercent ?? "未知"}%`,
    `- 恢复演练：${attachmentRestoreHistory.totalRecords} 条`,
    "",
    "---",
    "",
    formatLocalReadinessReportMarkdown(input.localReadiness, { generatedAt }),
    "",
    "---",
    "",
    formatLocalSetupGuideSectionMarkdown(localSetupGuide),
    "",
    "---",
    "",
    formatServiceHealthMarkdown(input.services, { generatedAt }),
    "",
    "---",
    "",
    formatLocalBackupRetentionReportMarkdown(input.backupRetention, {
      generatedAt,
    }),
    "",
    "---",
    "",
    formatUserFileInventoryMarkdown(input.attachmentFiles, {
      includeNotes: false,
    }),
    "",
    "---",
    "",
    formatAttachmentRestoreHistoryMarkdown(attachmentRestoreHistory),
    "",
  ].join("\n");
}
