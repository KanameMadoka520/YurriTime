import {
  aiRunFeatureSchema,
  type AiProviderRouteScope,
  type AiRunRecord,
} from "@shared/ai";
import { buildAiAssistantHref } from "./aiAssistantRoute";
import type { AiRunScopeFilter } from "./aiRunFilters";
import { formatFeatureLabel } from "./aiDisplay";
import type { AiRunIssueCluster } from "./aiRunInsights";

const AI_RUN_FEATURE_BY_LABEL = new Map(
  aiRunFeatureSchema.options.map(feature => [formatFeatureLabel(feature), feature])
);

export type AiRunLogRouteFilters = Partial<{
  fileId: string | number | null;
  searchText: string | null;
  feature: AiRunRecord["feature"] | "all" | null;
  status: AiRunRecord["status"] | "all" | null;
  providerType: AiRunRecord["provider"]["providerType"] | "all" | null;
  routeScope: AiProviderRouteScope | "all" | null;
  scope: AiRunScopeFilter | null;
  runId: string | null;
}>;

export function buildAiRunLogHref(filters: AiRunLogRouteFilters = {}) {
  return buildAiAssistantHref({
    runId: filters.runId ?? null,
    fileId: filters.fileId ?? null,
    sectionId: "ai-run-log",
    runLogSearch: filters.searchText ?? null,
    runLogFeature: filters.feature ?? null,
    runLogStatus: filters.status ?? null,
    runLogProviderType: filters.providerType ?? null,
    runLogRouteScope: filters.routeScope ?? null,
    runLogScope: filters.scope ?? null,
  });
}

export function inferAiRunFeatureFromLabel(label: string | null | undefined) {
  if (!label) return null;
  return AI_RUN_FEATURE_BY_LABEL.get(label.trim()) ?? null;
}

export function buildAiRunLogFiltersForIssueCluster(
  cluster: Pick<
    AiRunIssueCluster,
    "key" | "searchText" | "features" | "providers" | "failedCount"
  >
) {
  return {
    searchText: cluster.searchText,
    providerType:
      cluster.providers.length === 1 &&
      cluster.providers[0]?.includes("OpenAI")
        ? "openai-responses"
        : null,
    feature:
      cluster.features.length === 1
        ? inferAiRunFeatureFromLabel(cluster.features[0])
        : null,
    status: cluster.key === "approval-warning" ? "preview_ready" : null,
    scope:
      cluster.key === "approval-warning"
        ? "preview-ready"
        : cluster.failedCount > 0
          ? "has-error"
          : null,
  } satisfies AiRunLogRouteFilters;
}

export function buildAiRunLogHrefForIssueCluster(
  cluster: Pick<
    AiRunIssueCluster,
    "key" | "searchText" | "features" | "providers" | "failedCount"
  >
) {
  return buildAiRunLogHref(buildAiRunLogFiltersForIssueCluster(cluster));
}
