import type { AiProviderRouteScope, AiRunRecord } from "@shared/ai";
import { buildAiAssistantHref } from "./aiAssistantRoute";

export type AiRunLogRouteFilters = Partial<{
  searchText: string | null;
  feature: AiRunRecord["feature"] | "all" | null;
  status: AiRunRecord["status"] | "all" | null;
  providerType: AiRunRecord["provider"]["providerType"] | "all" | null;
  routeScope: AiProviderRouteScope | "all" | null;
}>;

export function buildAiRunLogHref(filters: AiRunLogRouteFilters = {}) {
  return buildAiAssistantHref({
    sectionId: "ai-run-log",
    runLogSearch: filters.searchText ?? null,
    runLogFeature: filters.feature ?? null,
    runLogStatus: filters.status ?? null,
    runLogProviderType: filters.providerType ?? null,
    runLogRouteScope: filters.routeScope ?? null,
  });
}
