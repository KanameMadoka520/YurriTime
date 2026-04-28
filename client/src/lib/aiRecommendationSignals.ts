export type AiPlaybookRecommendationSignalType = "context" | "fallback";

export type AiPlaybookRecommendationScoreBreakdownItem = {
  label: string;
  score: number;
  signalType?: AiPlaybookRecommendationSignalType;
  weightLabel?: string;
  sourceScore?: number;
  sourceId?: string;
  sourceLabel?: string;
};

type AiPlaybookRecommendationSecondarySignalWeight = {
  multiplier: number;
  minScore: number;
  maxScore?: number;
};

const CONTEXT_RECOMMENDATION_SIGNAL_LABELS = [
  "待审批草稿",
  "最新文件摘要",
  "最新文件追问",
  "文件项目草稿",
  "项目记录趋势",
  "自定义记录活跃",
  "跨类型记录复盘",
  "周一规划节奏",
  "周末复盘节奏",
] as const;

const FALLBACK_RECOMMENDATION_SIGNAL_LABELS = [
  "默认趋势问答",
  "默认恢复工作流",
  "默认风险检查",
  "默认项目规划",
  "默认阶段复盘",
] as const;

const RECOMMENDATION_SIGNAL_TYPE_BY_LABEL = new Map<
  string,
  AiPlaybookRecommendationSignalType
>([
  ...CONTEXT_RECOMMENDATION_SIGNAL_LABELS.map(
    label => [label, "context"] as const
  ),
  ...FALLBACK_RECOMMENDATION_SIGNAL_LABELS.map(
    label => [label, "fallback"] as const
  ),
]);

const RECOMMENDATION_SECONDARY_SIGNAL_WEIGHTS: Record<
  AiPlaybookRecommendationSignalType,
  AiPlaybookRecommendationSecondarySignalWeight
> = {
  context: {
    multiplier: 0.25,
    minScore: 1,
  },
  fallback: {
    multiplier: 0,
    minScore: 1,
    maxScore: 1,
  },
};

const RECOMMENDATION_SIGNAL_TYPE_LABELS = {
  context: "上下文",
  fallback: "默认兜底",
} satisfies Record<AiPlaybookRecommendationSignalType, string>;

const PRIMARY_RECOMMENDATION_SIGNAL_WEIGHT_LABEL = "主信号 100%";

const SECONDARY_RECOMMENDATION_SIGNAL_WEIGHT_LABELS = {
  context: "附加 25%",
  fallback: "附加固定 1 分",
} satisfies Record<AiPlaybookRecommendationSignalType, string>;

export function getAiPlaybookRecommendationSignalType(label: string) {
  return RECOMMENDATION_SIGNAL_TYPE_BY_LABEL.get(label) ?? "context";
}

export function getAiPlaybookRecommendationSignalTypeLabel(
  signalType: AiPlaybookRecommendationSignalType
) {
  return RECOMMENDATION_SIGNAL_TYPE_LABELS[signalType];
}

export function getAiPlaybookRecommendationPrimarySignalWeightLabel() {
  return PRIMARY_RECOMMENDATION_SIGNAL_WEIGHT_LABEL;
}

export function getAiPlaybookRecommendationSecondarySignalWeightLabel(
  signalType: AiPlaybookRecommendationSignalType
) {
  return SECONDARY_RECOMMENDATION_SIGNAL_WEIGHT_LABELS[signalType];
}

export function getAiPlaybookRecommendationScoreItemSignalType(
  item: AiPlaybookRecommendationScoreBreakdownItem
) {
  return item.signalType ?? getAiPlaybookRecommendationSignalType(item.label);
}

export function getAiPlaybookSecondaryRecommendationSignalScore(
  item: AiPlaybookRecommendationScoreBreakdownItem
) {
  const signalType = getAiPlaybookRecommendationScoreItemSignalType(item);
  const weight = RECOMMENDATION_SECONDARY_SIGNAL_WEIGHTS[signalType];
  const weightedScore = Math.max(
    weight.minScore,
    Math.round(item.score * weight.multiplier)
  );

  return typeof weight.maxScore === "number"
    ? Math.min(weight.maxScore, weightedScore)
    : weightedScore;
}
