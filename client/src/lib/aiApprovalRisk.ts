import type { AiDraftOperation, AiRunRecord } from "@shared/ai";
import { formatOperationKindLabel } from "./aiDisplay";

export type AiApprovalRiskLevel = "low" | "medium" | "high";

export type AiApprovalRiskReason = {
  code: string;
  label: string;
  score: number;
};

export type AiApprovalRisk = {
  level: AiApprovalRiskLevel;
  label: string;
  score: number;
  reasons: AiApprovalRiskReason[];
};

type AiApprovalRiskOptions = {
  now?: Date;
  staleMs?: number;
};

const RISK_LEVEL_LABELS = {
  low: "低风险",
  medium: "中风险",
  high: "高风险",
} satisfies Record<AiApprovalRiskLevel, string>;

function toTime(value: string | Date | null | undefined) {
  if (!value) return 0;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function clampScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function getRiskLevel(score: number): AiApprovalRiskLevel {
  if (score >= 60) return "high";
  if (score >= 30) return "medium";
  return "low";
}

function hasSensitiveText(run: AiRunRecord) {
  const text = [
    run.inputText,
    run.summary,
    run.responseText ?? "",
    run.warnings.join(" "),
    ...run.operations.map(operation => JSON.stringify(operation.data)),
  ]
    .join(" ")
    .toLocaleLowerCase();
  return /删除|覆盖|批量|恢复|迁移|清空|delete|overwrite|batch|restore|wipe/.test(
    text
  );
}

function getOperationKindReasons(operations: readonly AiDraftOperation[]) {
  const kinds = new Set(operations.map(operation => operation.kind));
  const reasons: AiApprovalRiskReason[] = [];

  if (kinds.size >= 3) {
    reasons.push({
      code: "mixed-operation-kinds",
      label: "包含多类写入操作",
      score: 10,
    });
  }

  if (kinds.has("addScheduleBlock")) {
    reasons.push({
      code: "schedule-write",
      label: `包含${formatOperationKindLabel("addScheduleBlock")}`,
      score: 8,
    });
  }

  if (kinds.has("setDailyGoal")) {
    reasons.push({
      code: "goal-write",
      label: `包含${formatOperationKindLabel("setDailyGoal")}`,
      score: 8,
    });
  }

  if (kinds.has("addContest") || kinds.has("addProblem")) {
    reasons.push({
      code: "algorithm-write",
      label: "会影响算法训练统计",
      score: 6,
    });
  }

  return reasons;
}

export function formatAiApprovalRiskLevel(level: AiApprovalRiskLevel) {
  return RISK_LEVEL_LABELS[level];
}

export function getAiApprovalRiskTone(level: AiApprovalRiskLevel) {
  switch (level) {
    case "high":
      return "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300";
    case "medium":
      return "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300";
    default:
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300";
  }
}

export function evaluateAiApprovalRisk(
  run: AiRunRecord,
  options: AiApprovalRiskOptions = {}
): AiApprovalRisk {
  const reasons: AiApprovalRiskReason[] = [];
  const staleMs = options.staleMs ?? 24 * 60 * 60 * 1000;
  const now = options.now ?? new Date();

  if (run.warnings.length > 0) {
    reasons.push({
      code: "warnings",
      label: `${run.warnings.length} 条 AI 警告`,
      score: Math.min(30, run.warnings.length * 15),
    });
  }

  if (run.followUpQuestions.length > 0) {
    reasons.push({
      code: "follow-up-questions",
      label: `${run.followUpQuestions.length} 个待确认问题`,
      score: Math.min(16, run.followUpQuestions.length * 8),
    });
  }

  if (run.operations.length === 0) {
    reasons.push({
      code: "no-operations",
      label: "没有结构化写入操作",
      score: 5,
    });
  } else if (run.operations.length >= 6) {
    reasons.push({
      code: "many-operations",
      label: `${run.operations.length} 条写入操作`,
      score: 25,
    });
  } else if (run.operations.length >= 3) {
    reasons.push({
      code: "several-operations",
      label: `${run.operations.length} 条写入操作`,
      score: 14,
    });
  } else {
    reasons.push({
      code: "few-operations",
      label: `${run.operations.length} 条写入操作`,
      score: 4,
    });
  }

  reasons.push(...getOperationKindReasons(run.operations));

  if (run.feature === "workflow" || run.feature === "file-workflow") {
    reasons.push({
      code: "workflow-feature",
      label: "来自工作流生成",
      score: 10,
    });
  }

  if (run.feature === "planning") {
    reasons.push({
      code: "planning-feature",
      label: "来自规划生成",
      score: 5,
    });
  }

  if (hasSensitiveText(run)) {
    reasons.push({
      code: "sensitive-text",
      label: "文本包含批量/覆盖/恢复等敏感词",
      score: 20,
    });
  }

  const updatedAt = toTime(run.updatedAt);
  if (updatedAt > 0 && toTime(now) - updatedAt >= staleMs) {
    reasons.push({
      code: "stale-preview",
      label: "草稿已超过 24 小时未审批",
      score: 10,
    });
  }

  const score = clampScore(
    reasons.reduce((sum, reason) => sum + reason.score, 0)
  );
  const level = getRiskLevel(score);

  return {
    level,
    label: formatAiApprovalRiskLevel(level),
    score,
    reasons: reasons.sort(
      (left, right) =>
        right.score - left.score || left.label.localeCompare(right.label)
    ),
  };
}

export function summarizeAiApprovalRisks(
  runs: readonly AiRunRecord[],
  options: AiApprovalRiskOptions = {}
) {
  const risks = runs
    .filter(run => run.status === "preview_ready")
    .map(run => ({
      run,
      risk: evaluateAiApprovalRisk(run, options),
    }));

  return {
    total: risks.length,
    high: risks.filter(item => item.risk.level === "high").length,
    medium: risks.filter(item => item.risk.level === "medium").length,
    low: risks.filter(item => item.risk.level === "low").length,
    highest: [...risks]
      .sort((left, right) => right.risk.score - left.risk.score)
      .slice(0, 5),
  };
}
