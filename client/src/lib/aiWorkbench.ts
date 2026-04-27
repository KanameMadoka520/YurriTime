import type { AutomationJobRecord } from "@shared/automation";
import type { AiRunRecord } from "@shared/ai";
import type { AiDraftInboxItem } from "./aiWorkspace";

export type WorkbenchFile = {
  id: number;
  filename: string;
  createdAt: string | Date;
  category?: string | null;
};

export type WorkbenchState = {
  draftInboxItems: AiDraftInboxItem[];
  pendingPreviewRuns: AiRunRecord[];
  actionableJobs: AutomationJobRecord[];
  recentFilesNeedingAttention: WorkbenchFile[];
  summary: {
    draftInboxCount: number;
    pendingPreviewCount: number;
    pendingJobCount: number;
    failedJobCount: number;
    recentFileCount: number;
  };
};

function toTime(value: string | Date | null | undefined) {
  if (!value) return 0;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function extractFileIdFromRun(run: Pick<AiRunRecord, "feature" | "inputText">) {
  switch (run.feature) {
    case "file-record-preview":
    case "file-query":
    case "file-workflow": {
      const [_feature, fileId] = run.inputText.split(":");
      return Number(fileId);
    }
    case "file-analysis": {
      const [_prefix, fileId] = run.inputText.split(":");
      return Number(fileId);
    }
    default:
      return null;
  }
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
    const fileId = extractFileIdFromRun(run);
    if (fileId && Number.isFinite(fileId)) {
      processedFileIds.add(fileId);
    }
  }

  const recentFilesNeedingAttention = [...input.files]
    .sort((left, right) => toTime(right.createdAt) - toTime(left.createdAt))
    .filter(file => !processedFileIds.has(file.id))
    .slice(0, 6);

  return {
    draftInboxItems,
    pendingPreviewRuns,
    actionableJobs,
    recentFilesNeedingAttention,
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
    },
  };
}
