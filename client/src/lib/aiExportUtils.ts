import type { AiPlaybookRecommendation } from "./aiActionRegistry";
import type { AiPlaybookRecommendationDiagnosticRow } from "./aiRecommendationDiagnostics";
import { listAiRecommendationSourceEntries } from "./aiRecommendationPresentation";

export function csvEscape(value: unknown) {
  const text = String(value ?? "");
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function csvLine(values: readonly unknown[]) {
  return values.map(csvEscape).join(",");
}

export function formatExportGeneratedAt(
  value: Date | string | null | undefined
) {
  if (!value) return new Date().toISOString();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime())
    ? new Date().toISOString()
    : date.toISOString();
}

type RecommendationSourceInput =
  | AiPlaybookRecommendation
  | Pick<AiPlaybookRecommendationDiagnosticRow, "scoreBreakdown">;

export function formatRecommendationSourceLabelsCsv(
  input: RecommendationSourceInput
) {
  return listAiRecommendationSourceEntries(input)
    .map(entry => entry.label || entry.id)
    .filter(Boolean)
    .join("|");
}

export function formatRecommendationSourceIdsCsv(
  input: RecommendationSourceInput
) {
  return listAiRecommendationSourceEntries(input)
    .map(entry => entry.id)
    .filter(Boolean)
    .join("|");
}
