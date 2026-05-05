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

export type LocalDiagnosticsBundleInput = {
  localReadiness: LocalReadinessReport;
  services: SystemServicesHealth | null;
  backupRetention: LocalBackupRetentionReport;
  attachmentFiles: readonly UserFileInventoryItem[];
  generatedAt?: string | Date;
};

function resolveGeneratedAt(value: string | Date | undefined) {
  return value instanceof Date
    ? value.toISOString()
    : (value ?? new Date().toISOString());
}

function parseSectionJson(value: string) {
  return JSON.parse(value) as unknown;
}

export function formatLocalDiagnosticsBundleJson(
  input: LocalDiagnosticsBundleInput
) {
  const generatedAt = resolveGeneratedAt(input.generatedAt);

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
        actionPlan: buildLocalReadinessActionPlan(input.localReadiness, 6),
      },
      sections: {
        localReadiness: parseSectionJson(
          formatLocalReadinessReportJson(input.localReadiness, { generatedAt })
        ),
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

  return [
    "# YurriTime 本地诊断包",
    "",
    "## 总览",
    `- 生成时间：${generatedAt}`,
    `- 本地就绪：${input.localReadiness.summary.status} / ${input.localReadiness.summary.score}`,
    `- 服务健康：${input.services?.status ?? "unknown"}`,
    `- 快照保留：${input.backupRetention.status} / ${input.backupRetention.totalCount} 个快照`,
    `- 附件数量：${input.attachmentFiles.length}`,
    "",
    "---",
    "",
    formatLocalReadinessReportMarkdown(input.localReadiness, { generatedAt }),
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
    formatUserFileInventoryMarkdown(input.attachmentFiles),
    "",
  ].join("\n");
}
