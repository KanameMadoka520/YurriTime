import type { AutomationJobRecord } from "@shared/automation";
import type { AiRunRecord } from "@shared/ai";
import { buildAiAssistantHref } from "./aiAssistantRoute";
import {
  buildAiRunLogHref,
  buildAiRunLogHrefForIssueCluster,
} from "./aiRunLogRoute";
import {
  buildAiRunLogInsights,
  type AiRunIssueCluster,
} from "./aiRunInsights";
import { parseAiRunSourceFile } from "./aiRunSources";
import type { AiDraftInboxItem } from "./aiWorkspace";

export type WorkbenchFile = {
  id: number;
  filename: string;
  createdAt: string | Date;
  category?: string | null;
};

export type WorkbenchNextAction = {
  id: string;
  type:
    | "failed-job"
    | "pending-preview"
    | "pending-job"
    | "draft-inbox"
    | "unprocessed-file"
    | "issue-cluster";
  title: string;
  reason: string;
  actionLabel: string;
  createdAt: string | Date;
  ruleId?: string;
  runId?: string;
  href?: string;
  secondaryHref?: string;
  secondaryLabel?: string;
  draftInboxItemId?: string;
  fileId?: number;
  issueClusterKey?: string;
  fileActionHrefs?: {
    analysis: string;
    query: string;
    select: string;
  };
};

export type WorkbenchState = {
  draftInboxItems: AiDraftInboxItem[];
  pendingPreviewRuns: AiRunRecord[];
  actionableJobs: AutomationJobRecord[];
  recentFilesNeedingAttention: WorkbenchFile[];
  issueClusters: AiRunIssueCluster[];
  nextActions: WorkbenchNextAction[];
  summary: {
    draftInboxCount: number;
    pendingPreviewCount: number;
    pendingJobCount: number;
    failedJobCount: number;
    recentFileCount: number;
    issueClusterCount: number;
  };
};

function toTime(value: string | Date | null | undefined) {
  if (!value) return 0;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

export function buildWorkbenchFileActionHrefs(file: WorkbenchFile) {
  return {
    analysis: buildAiAssistantHref({
      action: "file-analysis",
      autoRun: true,
      fileId: file.id,
      filePrompt: file.category ?? `分析 ${file.filename}`,
    }),
    query: buildAiAssistantHref({
      action: "file-query",
      autoRun: true,
      fileId: file.id,
      fileQuestion: `请总结 ${file.filename} 的重点，并指出适合转成哪些记录。`,
    }),
    select: buildAiAssistantHref({
      sectionId: "ai-memory-file",
      fileId: file.id,
    }),
  };
}

function buildNextActions(input: {
  draftInboxItems: AiDraftInboxItem[];
  pendingPreviewRuns: AiRunRecord[];
  actionableJobs: AutomationJobRecord[];
  recentFilesNeedingAttention: WorkbenchFile[];
  issueClusterActions: Array<WorkbenchNextAction & { priority: number }>;
}) {
  const actions: Array<WorkbenchNextAction & { priority: number }> = [];
  const issueClusterRunIds = new Set(
    input.issueClusterActions
      .map(action => action.runId)
      .filter((runId): runId is string => Boolean(runId))
  );

  for (const job of input.actionableJobs.filter(
    job => job.status === "failed"
  )) {
    actions.push({
      id: `failed-job:${job.id}`,
      type: "failed-job",
      title: job.label,
      reason: job.error || "自动化任务失败，需要先恢复自动化链路。",
      actionLabel: "重试任务",
      createdAt: job.updatedAt,
      ruleId: job.ruleId,
      runId: job.runId ?? undefined,
      href: buildAiAssistantHref({
        sectionId: "ai-automation-jobs",
        automationRuleId: job.ruleId,
        automationJobId: job.id,
        automationJobStatus: "failed",
      }),
      secondaryHref: job.runId
        ? buildAiRunLogHref({
            runId: job.runId,
          })
        : undefined,
      secondaryLabel: job.runId ? "查看运行" : undefined,
      priority: 0,
    });
  }

  for (const run of input.pendingPreviewRuns) {
    if (issueClusterRunIds.has(run.id)) {
      continue;
    }
    actions.push({
      id: `pending-preview:${run.id}`,
      type: "pending-preview",
      title: run.summary || "待确认 AI 草稿",
      reason: `${run.operations.length} 条操作等待确认。`,
      actionLabel: "打开草稿",
      createdAt: run.updatedAt,
      runId: run.id,
      priority: 1,
    });
  }

  for (const job of input.actionableJobs.filter(
    job => job.status === "running" || job.status === "pending"
  )) {
    actions.push({
      id: `pending-job:${job.id}`,
      type: "pending-job",
      title: job.label,
      reason:
        job.status === "running"
          ? "自动化任务正在执行，建议确认是否卡住。"
          : "自动化任务排队中，建议查看规则与触发条件。",
      actionLabel: job.runId ? "打开运行" : "去规则区",
      createdAt: job.updatedAt,
      ruleId: job.ruleId,
      runId: job.runId ?? undefined,
      href: buildAiAssistantHref({
        sectionId: "ai-automation-jobs",
        automationRuleId: job.ruleId,
        automationJobId: job.id,
        automationJobStatus: job.status,
      }),
      secondaryHref: job.runId
        ? buildAiRunLogHref({
            runId: job.runId,
          })
        : undefined,
      secondaryLabel: job.runId ? "查看运行" : undefined,
      priority: 2,
    });
  }

  for (const item of input.draftInboxItems) {
    actions.push({
      id: `draft-inbox:${item.id}`,
      type: "draft-inbox",
      title: item.title,
      reason: "草稿 Inbox 中有内容可以转成 AI 预览。",
      actionLabel: "预览草稿",
      createdAt: item.createdAt,
      draftInboxItemId: item.id,
      priority: 3,
    });
  }

  for (const file of input.recentFilesNeedingAttention) {
    actions.push({
      id: `unprocessed-file:${file.id}`,
      type: "unprocessed-file",
      title: file.filename,
      reason: "最近上传文件还没有 AI 处理痕迹。",
      actionLabel: "分析文件",
      createdAt: file.createdAt,
      fileId: file.id,
      fileActionHrefs: buildWorkbenchFileActionHrefs(file),
      priority: 4,
    });
  }

  for (const action of input.issueClusterActions) {
    actions.push(action);
  }

  return actions
    .sort(
      (left, right) =>
        left.priority - right.priority ||
        toTime(right.createdAt) - toTime(left.createdAt) ||
        left.title.localeCompare(right.title)
    )
    .slice(0, 4)
    .map(({ priority: _priority, ...action }) => action);
}

function sortIssueClustersForWorkbench(
  clusters: readonly AiRunIssueCluster[]
) {
  return [...clusters].sort(
    (left, right) =>
      (left.primaryAction === "open-preview" ? 0 : 1) -
        (right.primaryAction === "open-preview" ? 0 : 1) ||
      right.count - left.count ||
      right.failedCount - left.failedCount ||
      toTime(right.latestUpdatedAt) - toTime(left.latestUpdatedAt) ||
      left.label.localeCompare(right.label)
  );
}

export function buildAiWorkbenchState(input: {
  runs: AiRunRecord[];
  jobs: AutomationJobRecord[];
  files: WorkbenchFile[];
  draftInboxItems: AiDraftInboxItem[];
}): WorkbenchState {
  const draftInboxItems = [...input.draftInboxItems]
    .sort((left, right) => toTime(right.createdAt) - toTime(left.createdAt))
    .slice(0, 6);

  const sortedRuns = [...input.runs].sort(
    (left, right) => toTime(right.updatedAt) - toTime(left.updatedAt)
  );
  const pendingPreviewRuns = sortedRuns
    .filter(run => run.status === "preview_ready")
    .slice(0, 6);

  const runMap = new Map(input.runs.map(run => [run.id, run]));
  const actionableJobs = [...input.jobs]
    .filter(job => {
      if (
        job.status === "failed" ||
        job.status === "pending" ||
        job.status === "running"
      ) {
        return true;
      }
      if (job.status === "completed" && job.runId) {
        const linkedRun = runMap.get(job.runId);
        return linkedRun?.status === "preview_ready";
      }
      return false;
    })
    .sort((left, right) => {
      const priority = (job: AutomationJobRecord) => {
        switch (job.status) {
          case "failed":
            return 0;
          case "running":
            return 1;
          case "pending":
            return 2;
          case "completed":
            return 3;
        }
      };
      return (
        priority(left) - priority(right) ||
        toTime(right.updatedAt) - toTime(left.updatedAt)
      );
    })
    .slice(0, 6);

  const processedFileIds = new Set<number>();
  for (const run of input.runs) {
    const sourceFile = parseAiRunSourceFile(run);
    if (sourceFile) {
      processedFileIds.add(sourceFile.fileId);
    }
  }

  const recentFilesNeedingAttention = [...input.files]
    .sort((left, right) => toTime(right.createdAt) - toTime(left.createdAt))
    .filter(file => !processedFileIds.has(file.id))
    .slice(0, 6);
  const issueClusters = sortIssueClustersForWorkbench(
    buildAiRunLogInsights(sortedRuns).issueClusters
  );
  const issueClusterActions = issueClusters
    .slice(0, 2)
    .map((cluster, index) => ({
      id: `issue-cluster:${cluster.key}`,
      type: "issue-cluster" as const,
      title: cluster.label,
      reason: `${cluster.count} 次命中，失败 ${cluster.failedCount}，警告 ${cluster.warningCount}。`,
      actionLabel: cluster.primaryActionLabel,
      createdAt: cluster.latestUpdatedAt ?? new Date().toISOString(),
      runId: cluster.primaryRunId ?? undefined,
      href: buildAiRunLogHrefForIssueCluster(cluster),
      issueClusterKey: cluster.key,
      priority: cluster.primaryAction === "open-preview" ? 1 : 2 + index,
    }));
  const nextActions = buildNextActions({
    draftInboxItems,
    pendingPreviewRuns,
    actionableJobs,
    recentFilesNeedingAttention,
    issueClusterActions,
  });

  return {
    draftInboxItems,
    pendingPreviewRuns,
    actionableJobs,
    recentFilesNeedingAttention,
    issueClusters: issueClusters.slice(0, 3),
    nextActions,
    summary: {
      draftInboxCount: input.draftInboxItems.length,
      pendingPreviewCount: sortedRuns.filter(
        run => run.status === "preview_ready"
      ).length,
      pendingJobCount: input.jobs.filter(
        job => job.status === "pending" || job.status === "running"
      ).length,
      failedJobCount: input.jobs.filter(job => job.status === "failed").length,
      recentFileCount: recentFilesNeedingAttention.length,
      issueClusterCount: issueClusterActions.length,
    },
  };
}
