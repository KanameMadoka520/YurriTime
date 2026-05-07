import { describe, expect, it } from "vitest";
import type { AutomationJobRecord } from "@shared/automation";
import type { AiRunRecord } from "@shared/ai";
import { buildAiWorkbenchState } from "./aiWorkbench";

function createRun(overrides: Partial<AiRunRecord>): AiRunRecord {
  return {
    id: "run_default",
    feature: "review",
    status: "completed",
    createdAt: "2026-04-12T09:00:00.000Z",
    updatedAt: "2026-04-12T09:00:00.000Z",
    confirmedAt: null,
    undoneAt: null,
    inputText: "",
    summary: "",
    warnings: [],
    followUpQuestions: [],
    artifacts: [],
    operations: [],
    appliedOperations: [],
    responseText: null,
    error: null,
    provider: {
      providerType: "openai-responses",
      providerLabel: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      model: "gpt-4o-mini",
    },
    ...overrides,
  };
}

function createJob(
  overrides: Partial<AutomationJobRecord>
): AutomationJobRecord {
  return {
    id: "job_default",
    ruleId: "rule_1",
    label: "每日提醒",
    feature: "alerts",
    triggerSource: "schedule",
    triggerKey: "daily:2026-04-12",
    scheduledFor: "2026-04-12T21:00:00.000Z",
    status: "pending",
    createdAt: "2026-04-12T21:00:00.000Z",
    updatedAt: "2026-04-12T21:00:00.000Z",
    startedAt: null,
    completedAt: null,
    error: null,
    runId: null,
    resultSummary: "",
    ...overrides,
  };
}

describe("buildAiWorkbenchState", () => {
  it("surfaces preview runs, actionable jobs and untouched files", () => {
    const previewRun = createRun({
      id: "run_preview",
      feature: "workflow",
      status: "preview_ready",
      updatedAt: "2026-04-12T22:00:00.000Z",
    });

    const processedFileRun = createRun({
      id: "run_file",
      feature: "file-analysis",
      status: "completed",
      inputText: "file:2:总结一下",
      updatedAt: "2026-04-12T20:00:00.000Z",
    });

    const actionableCompletedJob = createJob({
      id: "job_completed_preview",
      status: "completed",
      feature: "workflow",
      runId: "run_preview",
    });
    const failedJob = createJob({
      id: "job_failed",
      status: "failed",
      error: "AI failed",
    });

    const state = buildAiWorkbenchState({
      runs: [previewRun, processedFileRun],
      jobs: [actionableCompletedJob, failedJob],
      files: [
        {
          id: 1,
          filename: "note-1.md",
          createdAt: "2026-04-12T19:00:00.000Z",
        },
        {
          id: 2,
          filename: "note-2.md",
          createdAt: "2026-04-12T18:00:00.000Z",
        },
      ],
      draftInboxItems: [],
    });

    expect(state.pendingPreviewRuns.map(run => run.id)).toEqual([
      "run_preview",
    ]);
    expect(state.actionableJobs.map(job => job.id)).toEqual([
      "job_failed",
      "job_completed_preview",
    ]);
    expect(state.recentFilesNeedingAttention.map(file => file.id)).toEqual([1]);
    expect(state.nextActions.map(action => action.type)).toEqual([
      "failed-job",
      "pending-preview",
      "unprocessed-file",
    ]);
    const fileAction = state.nextActions.find(
      action => action.type === "unprocessed-file"
    );
    expect(fileAction).toMatchObject({
      actionLabel: "分析文件",
      fileActionHrefs: {
        analysis: expect.stringContaining("action=file-analysis"),
        query: expect.stringContaining("action=file-query"),
        select: expect.stringContaining("section=ai-memory-file"),
      },
    });
    expect(fileAction?.fileActionHrefs?.analysis).toContain("fileId=1");
    expect(fileAction?.fileActionHrefs?.query).toContain("fileId=1");
    expect(state.nextActions[0]).toMatchObject({
      title: "每日提醒",
      actionLabel: "重试任务",
      ruleId: "rule_1",
      href: expect.stringContaining("section=ai-automation-jobs"),
    });
    expect(state.nextActions[0]?.href).toContain("automationJobId=job_failed");
    expect(state.nextActions[0]?.href).toContain("automationJobStatus=failed");
    expect(state.summary.pendingPreviewCount).toBe(1);
    expect(state.summary.failedJobCount).toBe(1);
  });

  it("includes recent draft inbox items in the workbench summary and next actions", () => {
    const state = buildAiWorkbenchState({
      runs: [],
      jobs: [],
      files: [],
      draftInboxItems: [
        {
          id: "draft_old",
          title: "旧草稿",
          content: "先补睡眠",
          createdAt: "2026-04-12T08:00:00.000Z",
        },
        {
          id: "draft_new",
          title: "新草稿",
          content: "下午补项目记录",
          createdAt: "2026-04-12T10:00:00.000Z",
        },
      ],
    });

    expect(state.draftInboxItems.map(item => item.id)).toEqual([
      "draft_new",
      "draft_old",
    ]);
    expect(state.nextActions.map(action => action.id)).toEqual([
      "draft-inbox:draft_new",
      "draft-inbox:draft_old",
    ]);
    expect(state.summary.draftInboxCount).toBe(2);
  });

  it("limits next actions and keeps failed jobs ahead of newer lower-priority work", () => {
    const state = buildAiWorkbenchState({
      runs: [
        createRun({
          id: "run_preview_newer",
          status: "preview_ready",
          updatedAt: "2026-04-12T23:00:00.000Z",
        }),
      ],
      jobs: [
        createJob({
          id: "job_failed_old",
          status: "failed",
          updatedAt: "2026-04-12T08:00:00.000Z",
          error: "Provider timeout",
        }),
        createJob({
          id: "job_pending",
          status: "pending",
          updatedAt: "2026-04-12T22:30:00.000Z",
        }),
      ],
      files: [
        {
          id: 1,
          filename: "latest.pdf",
          createdAt: "2026-04-12T23:30:00.000Z",
        },
      ],
      draftInboxItems: [
        {
          id: "draft_new",
          title: "新草稿",
          content: "处理一下",
          createdAt: "2026-04-12T23:20:00.000Z",
        },
      ],
    });

    expect(state.nextActions).toHaveLength(4);
    expect(state.nextActions.map(action => action.type)).toEqual([
      "failed-job",
      "pending-preview",
      "pending-job",
      "draft-inbox",
    ]);
    const pendingJobAction = state.nextActions.find(
      action => action.id === "pending-job:job_pending"
    );
    expect(pendingJobAction?.href).toContain("automationJobId=job_pending");
    expect(pendingJobAction?.href).toContain("automationJobStatus=pending");
  });

  it("promotes top issue clusters into workbench next actions", () => {
    const state = buildAiWorkbenchState({
      runs: [
        createRun({
          id: "run_timeout_recent",
          status: "failed",
          error: "供应商超时，请稍后重试",
          updatedAt: "2026-04-12T23:30:00.000Z",
        }),
        createRun({
          id: "run_timeout_old",
          status: "failed",
          error: "Request timeout after 30s",
          updatedAt: "2026-04-12T22:30:00.000Z",
        }),
        createRun({
          id: "run_preview_warning",
          status: "preview_ready",
          warnings: ["请确认写入范围"],
          updatedAt: "2026-04-12T23:40:00.000Z",
        }),
      ],
      jobs: [],
      files: [],
      draftInboxItems: [],
    });

    expect(state.summary.issueClusterCount).toBe(2);
    expect(state.nextActions.map(action => action.type)).toEqual([
      "issue-cluster",
      "issue-cluster",
    ]);
    expect(state.nextActions[0]).toMatchObject({
      id: "issue-cluster:approval-warning",
      actionLabel: "打开预览",
      runId: "run_preview_warning",
    });
    expect(state.nextActions[1]).toMatchObject({
      id: "issue-cluster:provider-timeout",
      actionLabel: "打开运行",
      runId: "run_timeout_recent",
      href: expect.stringContaining("runLogSearch=timeout"),
    });
    expect(state.issueClusters.map(cluster => cluster.key)).toEqual([
      "approval-warning",
      "provider-timeout",
    ]);
  });
});
