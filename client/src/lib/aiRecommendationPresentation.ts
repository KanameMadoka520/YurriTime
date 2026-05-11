import type {
  AiPlaybookRecommendation,
  AiPlaybookRecommendationScoreBreakdownItem,
} from "./aiActionRegistry";

type AiRecommendationScoreBreakdownInput =
  | readonly AiPlaybookRecommendationScoreBreakdownItem[]
  | Pick<AiPlaybookRecommendation, "scoreBreakdown">;

type AiRecommendationSourceEntry = {
  label: string;
  id: string;
};

type AiRecommendationSourceSummaryOptions = {
  includeIds?: boolean;
  delimiter?: string;
};

type AiRecommendationSourceBadgeOptions = {
  maxVisible?: number;
};

type AiRecommendationScoreBreakdownFormatOptions = {
  includeSourceLabel?: boolean;
  includeSourceIds?: boolean;
  includeWeightLabel?: boolean;
  includeSourceScore?: boolean;
  delimiter?: string;
};

function getScoreBreakdown(
  input: AiRecommendationScoreBreakdownInput
): readonly AiPlaybookRecommendationScoreBreakdownItem[] {
  return "scoreBreakdown" in input ? input.scoreBreakdown : input;
}

export function listAiRecommendationSourceEntries(
  input: AiRecommendationScoreBreakdownInput
) {
  const entries = getScoreBreakdown(input)
    .map(item => ({
      label: item.sourceLabel?.trim() || "",
      id: item.sourceId?.trim() || "",
    }))
    .filter(item => item.label || item.id);

  return Array.from(
    new Map(
      entries.map(item => [`${item.label}::${item.id}`, item] as const)
    ).values()
  ) satisfies AiRecommendationSourceEntry[];
}

export function formatAiRecommendationSourceSummary(
  input: AiRecommendationScoreBreakdownInput,
  options: AiRecommendationSourceSummaryOptions = {}
) {
  const entries = listAiRecommendationSourceEntries(input);
  if (entries.length === 0) return "";

  return entries
    .map(entry => {
      if (options.includeIds && entry.label && entry.id) {
        return `${entry.label}（${entry.id}）`;
      }
      return entry.label || entry.id;
    })
    .filter(Boolean)
    .join(options.delimiter ?? "；");
}

export function formatAiRecommendationSourceBadge(
  input: AiRecommendationScoreBreakdownInput,
  options: AiRecommendationSourceBadgeOptions = {}
) {
  const labels = listAiRecommendationSourceEntries(input)
    .map(entry => entry.label || entry.id)
    .filter(Boolean);
  if (labels.length === 0) return "";

  const maxVisible = Math.max(1, options.maxVisible ?? 2);
  const visibleLabels = labels.slice(0, maxVisible);
  const hiddenCount = Math.max(0, labels.length - visibleLabels.length);

  return `来源：${visibleLabels.join(" + ")}${
    hiddenCount > 0 ? ` +${hiddenCount}` : ""
  }`;
}

export function hasAiRecommendationScoreBreakdownSource(
  item: AiPlaybookRecommendationScoreBreakdownItem
) {
  return Boolean(item.sourceLabel?.trim() || item.sourceId?.trim());
}

export function formatAiRecommendationScoreBreakdownSource(
  item: AiPlaybookRecommendationScoreBreakdownItem,
  options: { includeIds?: boolean } = {}
) {
  const sourceLabel = item.sourceLabel?.trim() || "";
  const sourceId = item.sourceId?.trim() || "";

  if (options.includeIds && sourceLabel && sourceId) {
    return `${sourceLabel}/${sourceId}`;
  }

  return sourceLabel || sourceId;
}

export function formatAiRecommendationScoreBreakdownItem(
  item: AiPlaybookRecommendationScoreBreakdownItem,
  options: AiRecommendationScoreBreakdownFormatOptions = {}
) {
  const metadata = [
    options.includeSourceLabel
      ? formatAiRecommendationScoreBreakdownSource(item, {
          includeIds: options.includeSourceIds,
        })
      : "",
    options.includeWeightLabel ? item.weightLabel?.trim() || "" : "",
    options.includeSourceScore && typeof item.sourceScore === "number"
      ? `原始分 ${item.sourceScore}`
      : "",
  ].filter(Boolean);

  return `${item.label} +${item.score}${
    metadata.length > 0 ? `（${metadata.join("；")}）` : ""
  }`;
}

export function formatAiRecommendationScoreBreakdownSummary(
  input: AiRecommendationScoreBreakdownInput,
  options: AiRecommendationScoreBreakdownFormatOptions = {}
) {
  const scoreBreakdown = getScoreBreakdown(input);
  if (scoreBreakdown.length === 0) return "";

  return scoreBreakdown
    .map(item => formatAiRecommendationScoreBreakdownItem(item, options))
    .join(options.delimiter ?? "；");
}
