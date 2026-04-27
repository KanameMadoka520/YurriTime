import type { AiDraftOperation, AiRunFeature, AiRunStatus } from "@shared/ai";

export function formatRunTime(value: string) {
  return new Date(value).toLocaleString("zh-CN", {
    hour12: false,
  });
}

export function getTodayDateString() {
  return new Date().toISOString().slice(0, 10);
}

export function getRunStatusTone(status: AiRunStatus | string) {
  switch (status) {
    case "applied":
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300";
    case "preview_ready":
      return "bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300";
    case "tested":
      return "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300";
    case "completed":
      return "bg-violet-100 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300";
    case "undone":
      return "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300";
    default:
      return "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300";
  }
}

export function formatRunStatus(status: AiRunStatus | string) {
  switch (status) {
    case "preview_ready":
      return "待确认";
    case "applied":
      return "已写入";
    case "undone":
      return "已撤销";
    case "tested":
      return "连接测试";
    case "completed":
      return "已完成";
    case "failed":
      return "失败";
    default:
      return status;
  }
}

export function formatOperationKindLabel(
  kind: AiDraftOperation["kind"] | string
) {
  switch (kind) {
    case "addContest":
      return "比赛记录";
    case "addProblem":
      return "刷题记录";
    case "addPomodoroSession":
      return "番茄钟";
    case "addSleepRecord":
      return "睡眠记录";
    case "addScheduleBlock":
      return "日程块";
    case "setDailyGoal":
      return "每日目标";
    case "addCustomRecord":
      return "自定义记录";
    default:
      return kind;
  }
}

export function formatFeatureLabel(feature: AiRunFeature | string) {
  switch (feature) {
    case "config-test":
      return "连接测试";
    case "inbox-preview":
      return "自然语言草稿";
    case "file-record-preview":
      return "文件记录草稿";
    case "file-query":
      return "文件问答";
    case "file-workflow":
      return "文件工作流";
    case "review":
      return "AI 复盘";
    case "planning":
      return "AI 规划";
    case "memory-query":
      return "数据问答";
    case "alerts":
      return "AI Alerts";
    case "file-analysis":
      return "文件分析";
    case "workflow":
      return "Agent Workflow";
    default:
      return feature;
  }
}

export function describeOperation(operation: AiDraftOperation) {
  switch (operation.kind) {
    case "addContest":
      return `比赛记录 · ${String(operation.data.platform ?? "")} ${String(operation.data.type ?? "")}`.trim();
    case "addProblem":
      return `刷题记录 · ${String(operation.data.title ?? "")}`;
    case "addPomodoroSession":
      return `番茄钟 · ${String(operation.data.duration ?? "")} 分钟`;
    case "addSleepRecord":
      return `睡眠记录 · ${String(operation.data.date ?? "")}`;
    case "addScheduleBlock":
      return `日程块 · ${String(operation.data.title ?? "")}`;
    case "setDailyGoal":
      return `每日目标 · ${String(operation.data.date ?? "")} ${String(operation.data.targetProblems ?? "")} 题`;
    case "addCustomRecord":
      return `自定义记录 · ${String(operation.data.title ?? "")}`;
  }
}
