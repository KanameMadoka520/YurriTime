import { describe, expect, it } from "vitest";
import type { SystemServicesHealth } from "@shared/system";
import type { LocalReadinessReport } from "./localReadiness";
import type { LocalBackupRetentionReport } from "./localBackupRetention";
import type { LocalSetupGuideReport } from "./localSetupGuide";
import type { DataSafetyAttachmentRestoreRecord } from "./dataSafety";
import {
  formatLocalDiagnosticsBundleJson,
  formatLocalDiagnosticsBundleMarkdown,
} from "./localDiagnosticsBundle";

const readiness: LocalReadinessReport = {
  summary: {
    status: "warning",
    score: 88,
    headline: "核心能力可用，还有建议补齐项。",
    okCount: 7,
    warningCount: 2,
    actionCount: 0,
    unknownCount: 1,
  },
  items: [
    {
      id: "lan-access",
      title: "局域网访问",
      description: "Docker 场景请确认宿主机 IP。",
      status: "warning",
      priority: "recommended",
    },
  ],
};

const services: SystemServicesHealth = {
  status: "unknown",
  database: {
    status: "ok",
    mode: "local-server",
    canConnect: true,
    checkedAt: "2026-05-04T10:00:00.000Z",
  },
  storage: {
    status: "ok",
    driver: "local",
    writable: true,
    probeMode: "filesystem",
    checkedAt: "2026-05-04T10:00:00.000Z",
  },
  ai: {
    status: "unknown",
    checkedAt: "2026-05-04T10:00:00.000Z",
    enabledUsers: 1,
    validConfigUsers: 1,
    invalidConfigUsers: 0,
    unverifiedUsers: 1,
    connectionVerifiedUsers: 0,
    workflowProvenUsers: 0,
    degradedUsers: 0,
    staleUsers: 0,
    latestActivityAt: null,
  },
};

const backupRetention: LocalBackupRetentionReport = {
  status: "ok",
  totalCount: 1,
  totalBytes: 1024,
  automaticCount: 0,
  manualCount: 1,
  unknownCount: 0,
  reviewCount: 0,
  deleteCandidateCount: 0,
  newestAgeDays: 1,
  oldestAgeDays: 1,
  summary: "当前快照保留状态正常。",
  items: [
    {
      filename: "2026-05-04T10-00-00-000Z-snapshot.json",
      label: "snapshot",
      kind: "manual",
      createdAt: "2026-05-04T10:00:00.000Z",
      ageDays: 1,
      size: 1024,
      recommendation: "keep",
      reason: "快照仍在建议保留周期内。",
    },
  ],
};

const localSetupGuide: LocalSetupGuideReport = {
  summary: {
    status: "in-progress",
    headline: "本地可用，还需要完成恢复演练。",
    requiredCount: 3,
    completedRequiredCount: 2,
    optionalCount: 1,
    completedOptionalCount: 0,
    progressPercent: 67,
  },
  steps: [
    {
      id: "local-server-ready",
      title: "确认本地 server 模式",
      description: "当前运行模式适合本地长期记录。",
      status: "done",
      source: "auto",
      canToggle: false,
      optional: false,
      autoCompleted: true,
    },
    {
      id: "attachment-recovery-awareness",
      title: "理解附件恢复",
      description: "确认附件恢复演练路径。",
      status: "action",
      source: "manual",
      canToggle: true,
      optional: false,
      autoCompleted: false,
    },
  ],
};

const attachmentRestoreHistory: DataSafetyAttachmentRestoreRecord[] = [
  {
    id: "restore_1",
    sourceFileName: "yurritime-files.zip",
    packageSource: "bundle",
    restoredCount: 2,
    skippedCount: 1,
    failedCount: 0,
    selectedCategories: ["notes"],
    restoredFiles: [
      "daily-note.md",
      "review.csv",
      "hidden-over-limit.txt",
      "hidden-2.txt",
      "hidden-3.txt",
      "hidden-4.txt",
    ],
    restoredFingerprints: [
      "notes::daily-note.md::text/markdown::12::private-note-context::0123456789abcdef",
    ],
    createdAt: "2026-05-04T12:00:00.000Z",
  },
  {
    id: "restore_2",
    sourceFileName: "single-file.json",
    packageSource: "single",
    restoredCount: 0,
    skippedCount: 0,
    failedCount: 1,
    selectedCategories: [],
    restoredFiles: [],
    restoredFingerprints: [],
    createdAt: "2026-05-03T12:00:00.000Z",
  },
];

describe("localDiagnosticsBundle", () => {
  it("combines local diagnostics into JSON without full attachment notes", () => {
    const json = JSON.parse(
      formatLocalDiagnosticsBundleJson({
        localReadiness: readiness,
        services,
        backupRetention,
        attachmentFiles: [
          {
            id: 1,
            filename: "artifact.md",
            mimeType: "text/markdown",
            size: 12,
            category: "ai-artifact",
            notes:
              "AI 运行产物：runId=run_diag_source，feature=file-workflow，step=2，title=执行摘要\nprivate note body sk-secret-diagnostic-note",
            createdAt: "2026-05-04T11:00:00.000Z",
          },
        ],
        localSetupGuide,
        localSetupGuideStateUpdatedAt: "2026-05-04T13:00:00.000Z",
        attachmentRestoreHistory,
        generatedAt: "2026-05-05T00:00:00.000Z",
      })
    );

    expect(json).toMatchObject({
      schema: "yurritime.localDiagnosticsBundle.v1",
      generatedAt: "2026-05-05T00:00:00.000Z",
      summary: {
        readinessStatus: "warning",
        readinessScore: 88,
        serviceStatus: "unknown",
        backupStatus: "ok",
        backupCount: 1,
        attachmentCount: 1,
        setupGuideStatus: "in-progress",
        setupGuideProgressPercent: 67,
        attachmentRestoreHistoryCount: 2,
        attachmentRestoreLatestCreatedAt: "2026-05-04T12:00:00.000Z",
      },
      sections: {
        localReadiness: {
          schema: "yurritime.localReadiness.v1",
        },
        localSetupGuide: {
          schema: "yurritime.localSetupGuide.v1",
          available: true,
          stateUpdatedAt: "2026-05-04T13:00:00.000Z",
          summary: {
            status: "in-progress",
            progressPercent: 67,
          },
          nextStep: {
            id: "attachment-recovery-awareness",
            order: 2,
          },
        },
        serviceHealth: {
          schema: "yurritime.serviceHealth.v1",
        },
        backupRetention: {
          schema: "yurritime.localBackupRetention.v1",
        },
        attachmentInventory: {
          schema: "yurritime.userFileInventory.v1",
          summary: {
            aiSourceCount: 1,
          },
        },
        attachmentRestoreHistory: {
          schema: "yurritime.attachmentRestoreHistory.v1",
          totalRecords: 2,
          includedRecords: 2,
          totals: {
            restored: 2,
            skipped: 1,
            failed: 1,
            attempted: 4,
          },
          riskCounts: {
            warning: 1,
            action: 1,
          },
          replayModeCounts: {
            fingerprint: 1,
            filename: 1,
          },
        },
      },
    });
    expect(
      json.sections.attachmentRestoreHistory.records[0]
        .restoredFingerprintsCount
    ).toBe(1);
    expect(
      json.sections.attachmentRestoreHistory.records[0].restoredFilesPreview
    ).toHaveLength(5);
    expect(json.sections.attachmentRestoreHistory.records[0]).not.toHaveProperty(
      "id"
    );
    expect(json.sections.attachmentRestoreHistory.records[0]).not.toHaveProperty(
      "restoredFingerprints"
    );
    expect(json.sections.attachmentRestoreHistory.records[0]).not.toHaveProperty(
      "restoredFiles"
    );
    expect(JSON.stringify(json)).not.toContain("private note body");
    expect(JSON.stringify(json)).not.toContain("sk-secret-diagnostic-note");
    expect(json.sections.attachmentInventory.files[0]).toMatchObject({
      filename: "artifact.md",
      hasNotes: true,
      source: {
        kind: "ai-artifact",
        runId: "run_diag_source",
        feature: "file-workflow",
        step: 2,
        title: "执行摘要",
      },
    });
    expect(JSON.stringify(json)).not.toContain("private-note-context");
    expect(JSON.stringify(json)).not.toContain("0123456789abcdef");
  });

  it("combines local diagnostics into one markdown packet", () => {
    const markdown = formatLocalDiagnosticsBundleMarkdown({
      localReadiness: readiness,
      services,
      backupRetention,
      attachmentFiles: [
        {
          filename: "private-note.md",
          mimeType: "text/markdown",
          size: 12,
          category: "ai-artifact",
          notes:
            "AI 运行产物：runId=run_markdown_source，feature=file-analysis，step=1，title=分析摘要\nmarkdown private note sk-secret-markdown-note",
          createdAt: "2026-05-04T11:00:00.000Z",
        },
      ],
      localSetupGuide,
      attachmentRestoreHistory,
      generatedAt: "2026-05-05T00:00:00.000Z",
    });

    expect(markdown).toContain("# YurriTime 本地诊断包");
    expect(markdown).toContain("# YurriTime 本地就绪检查报告");
    expect(markdown).toContain("# YurriTime 本地设置向导");
    expect(markdown).toContain("# YurriTime 服务健康诊断");
    expect(markdown).toContain("# YurriTime 本地快照保留报告");
    expect(markdown).toContain("# YurriTime 附件清单");
    expect(markdown).toContain("# YurriTime 附件恢复演练历史");
    expect(markdown).toContain("理解附件恢复");
    expect(markdown).toContain("private-note.md");
    expect(markdown).toContain("有备注");
    expect(markdown).toContain("AI 来源附件：1 个");
    expect(markdown).toContain(
      "来源：ai-artifact / run_markdown_source / file-analysis / step-1 / 分析摘要"
    );
    expect(markdown).not.toContain("markdown private note");
    expect(markdown).not.toContain("sk-secret-markdown-note");
    expect(markdown).not.toContain("private-note-context");
  });
});
