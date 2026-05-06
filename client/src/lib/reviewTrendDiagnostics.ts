import type { ReviewPeriod } from "./review";

export type CrossModuleTrendDiagnosticLevel =
  | "critical"
  | "warning"
  | "positive"
  | "neutral";

export type CrossModuleTrendDiagnostic = {
  id: string;
  level: CrossModuleTrendDiagnosticLevel;
  title: string;
  detail: string;
  value: string;
  score: number;
};

export type CrossModuleTrendDiagnosis = {
  level: "empty" | "balanced" | "opportunity" | "warning";
  title: string;
  summary: string;
  diagnostics: CrossModuleTrendDiagnostic[];
};

export type CrossModuleTrendDiagnosisInput = {
  period: ReviewPeriod;
  current: {
    algorithmProblems: number;
    algorithmAcRate: number;
    focusMinutes: number;
    goalCompletionRate: number;
    goalGap: number;
    sleepAvgHours: number;
    customEntries: number;
    scheduleCompletionRate: number;
    scheduleDeltaHours: number;
  };
  previous: {
    algorithmProblems: number;
    algorithmAcRate: number;
    focusMinutes: number;
    goalCompletionRate: number;
    goalGap: number;
    sleepAvgHours: number;
    customEntries: number;
    scheduleCompletionRate: number;
    scheduleDeltaHours: number;
  };
  customMomentumLevel?: "empty" | "rising" | "steady" | "falling";
  aiEvidenceQuality?: "none" | "weak" | "partial" | "strong";
  aiEvidenceScore?: number;
};

function formatSigned(value: number, unit = "", digits = 0) {
  const normalized = value.toFixed(digits);
  return `${value > 0 ? "+" : ""}${normalized}${unit}`;
}

function hasAnyTrendData(input: CrossModuleTrendDiagnosisInput) {
  return [
    input.current.algorithmProblems,
    input.previous.algorithmProblems,
    input.current.focusMinutes,
    input.previous.focusMinutes,
    input.current.goalCompletionRate,
    input.previous.goalCompletionRate,
    input.current.sleepAvgHours,
    input.previous.sleepAvgHours,
    input.current.customEntries,
    input.previous.customEntries,
    input.current.scheduleCompletionRate,
    input.previous.scheduleCompletionRate,
    input.aiEvidenceScore ?? 0,
  ].some(value => Math.abs(value) > 0);
}

function summarizeLevel(diagnostics: CrossModuleTrendDiagnostic[]) {
  if (
    diagnostics.some(
      diagnostic =>
        diagnostic.level === "critical" || diagnostic.level === "warning"
    )
  ) {
    return "warning";
  }
  if (diagnostics.some(diagnostic => diagnostic.level === "positive")) {
    return "balanced";
  }
  return "opportunity";
}

export function buildCrossModuleTrendDiagnosis(
  input: CrossModuleTrendDiagnosisInput
): CrossModuleTrendDiagnosis {
  const periodLabel = input.period === "week" ? "本周" : "本月";
  if (!hasAnyTrendData(input)) {
    return {
      level: "empty",
      title: "暂无足够趋势信号",
      summary:
        "当前周期还没有形成可比较的跨模块数据，先补充记录后再判断联动关系。",
      diagnostics: [],
    };
  }

  const diagnostics: CrossModuleTrendDiagnostic[] = [];
  const goalRateDelta =
    input.current.goalCompletionRate - input.previous.goalCompletionRate;
  const goalGapDelta = input.current.goalGap - input.previous.goalGap;
  const focusDelta = input.current.focusMinutes - input.previous.focusMinutes;
  const algorithmDelta =
    input.current.algorithmProblems - input.previous.algorithmProblems;
  const acRateDelta =
    input.current.algorithmAcRate - input.previous.algorithmAcRate;
  const sleepDelta = input.current.sleepAvgHours - input.previous.sleepAvgHours;
  const customDelta =
    input.current.customEntries - input.previous.customEntries;
  const scheduleRateDelta =
    input.current.scheduleCompletionRate -
    input.previous.scheduleCompletionRate;

  if (input.current.goalGap > 0 && (goalGapDelta > 0 || goalRateDelta <= -10)) {
    diagnostics.push({
      id: "goal-gap",
      level: "warning",
      title: "目标缺口扩大",
      detail: `${periodLabel}目标达成率 ${input.current.goalCompletionRate.toFixed(0)}%，缺口 ${input.current.goalGap} 题，适合先收敛下一周期目标。`,
      value: `${formatSigned(goalRateDelta, "%")} 达成率`,
      score: 95,
    });
  }

  if (
    (input.current.scheduleCompletionRate > 0 ||
      input.current.scheduleDeltaHours < 0) &&
    (input.current.scheduleCompletionRate < 60 || scheduleRateDelta <= -15)
  ) {
    diagnostics.push({
      id: "schedule-execution",
      level: "warning",
      title: "计划兑现偏低",
      detail: `${periodLabel}计划兑现率 ${input.current.scheduleCompletionRate.toFixed(0)}%，实际与计划相差 ${input.current.scheduleDeltaHours.toFixed(1)}h。`,
      value: `${input.current.scheduleCompletionRate.toFixed(0)}% 兑现`,
      score: 90,
    });
  }

  if (
    focusDelta >= 30 &&
    (algorithmDelta < 0 || acRateDelta <= -10) &&
    input.current.focusMinutes > 0
  ) {
    diagnostics.push({
      id: "focus-conversion",
      level: "warning",
      title: "专注投入未转化",
      detail: `专注时间增加 ${focusDelta.toFixed(0)} min，但刷题量或 AC 率没有同步上升，建议复盘任务选择与验收标准。`,
      value: `${formatSigned(focusDelta, " min")} 专注`,
      score: 80,
    });
  }

  if (
    input.current.sleepAvgHours > 0 &&
    (input.current.sleepAvgHours < 6.5 || sleepDelta <= -0.5)
  ) {
    diagnostics.push({
      id: "sleep-risk",
      level: input.current.sleepAvgHours < 6.5 ? "critical" : "warning",
      title: "恢复状态偏低",
      detail: `${periodLabel}平均睡眠 ${input.current.sleepAvgHours.toFixed(1)}h，可能拖累专注和执行兑现。`,
      value: `${formatSigned(sleepDelta, "h", 1)} 睡眠`,
      score: input.current.sleepAvgHours < 6.5 ? 100 : 75,
    });
  }

  if (input.customMomentumLevel === "falling" || customDelta < -2) {
    diagnostics.push({
      id: "custom-record-health",
      level: "warning",
      title: "记录样本减少",
      detail: `自定义记录较上一周期 ${formatSigned(customDelta, " 条")}，复盘证据可能变薄。`,
      value: `${input.current.customEntries} 条记录`,
      score: 65,
    });
  }

  if (
    input.aiEvidenceQuality === "none" ||
    input.aiEvidenceQuality === "weak" ||
    (input.aiEvidenceScore ?? 100) < 70
  ) {
    diagnostics.push({
      id: "ai-evidence",
      level: "warning",
      title: "AI 证据链偏弱",
      detail: `AI 计划证据评分 ${input.aiEvidenceScore ?? 0}，需要补充验证方式或产物引用，避免复盘只剩描述。`,
      value: `${input.aiEvidenceScore ?? 0} 分证据`,
      score: 85,
    });
  }

  if (diagnostics.length === 0) {
    if (algorithmDelta > 0) {
      diagnostics.push({
        id: "algorithm-up",
        level: "positive",
        title: "算法产出上升",
        detail: `${periodLabel}刷题量较上一周期增加 ${algorithmDelta} 题，训练节奏正在改善。`,
        value: `${formatSigned(algorithmDelta, " 题")}`,
        score: 50,
      });
    }
    if (focusDelta > 0) {
      diagnostics.push({
        id: "focus-up",
        level: "positive",
        title: "专注时间上升",
        detail: `${periodLabel}专注时间增加 ${focusDelta.toFixed(0)} min，可以继续观察产出转化。`,
        value: `${formatSigned(focusDelta, " min")}`,
        score: 45,
      });
    }
    if (goalRateDelta >= 10) {
      diagnostics.push({
        id: "goal-up",
        level: "positive",
        title: "目标达成改善",
        detail: `${periodLabel}目标达成率提升 ${goalRateDelta.toFixed(0)}%，执行闭环更稳定。`,
        value: `${formatSigned(goalRateDelta, "%")}`,
        score: 40,
      });
    }
  }

  const prioritized = diagnostics
    .sort((left, right) => right.score - left.score)
    .slice(0, 4);
  const level = summarizeLevel(prioritized);

  return {
    level,
    title: level === "warning" ? "跨模块趋势需要处理" : "跨模块趋势整体稳定",
    summary:
      prioritized.length === 0
        ? "当前没有明显跨模块风险，可以继续积累更多样本。"
        : prioritized.map(diagnostic => diagnostic.title).join(" / "),
    diagnostics: prioritized,
  };
}

export function formatCrossModuleTrendDiagnosisMarkdown(input: {
  diagnosis: CrossModuleTrendDiagnosis;
  periodLabel?: string;
}) {
  const periodLabel = input.periodLabel ?? "当前周期";
  const diagnosticLines =
    input.diagnosis.diagnostics.length > 0
      ? input.diagnosis.diagnostics.map(
          diagnostic =>
            `- [${diagnostic.level}] ${diagnostic.title}：${diagnostic.value}；${diagnostic.detail}`
        )
      : ["- 暂无足够趋势信号"];

  return [
    "# YurriTime 跨模块趋势诊断摘要",
    "",
    `- 范围：${periodLabel}`,
    `- 诊断等级：${input.diagnosis.level}`,
    `- 诊断标题：${input.diagnosis.title}`,
    `- 摘要：${input.diagnosis.summary}`,
    "",
    "## 诊断信号",
    ...diagnosticLines,
  ].join("\n");
}

export function buildCrossModuleTrendReviewFocus(input: {
  diagnosis: CrossModuleTrendDiagnosis;
  periodLabel?: string;
}) {
  return [
    "请基于 YurriTime 跨模块趋势诊断摘要，帮我做一次面向行动的周期复盘校准。",
    "",
    formatCrossModuleTrendDiagnosisMarkdown(input),
    "",
    "请输出：",
    "1. 哪些跨模块信号最需要优先处理。",
    "2. 这些信号可能说明目标、计划、专注、恢复、记录或 AI 证据链中哪里断开。",
    "3. 给出下一周期 3 个最小可执行调整。",
    "4. 指出需要补充哪些记录或证据，才能让下次复盘更可靠。",
    "5. 不要臆造不存在的数据，只基于摘要中的数字和诊断信号判断。",
  ].join("\n");
}
