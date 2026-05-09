import type {
  AiProviderRouteScope,
  AiProviderType,
  AiRunFeature,
  AiRunRecord,
  AiRunStatus,
} from "@shared/ai";
import { mapAiRunFeatureToRouteScope } from "@shared/ai";
import {
  describeOperation,
  formatFeatureLabel,
  formatOperationKindLabel,
  formatRunStatus,
} from "./aiDisplay";

export const AI_RUN_SCOPE_FILTER_VALUES = [
  "all",
  "preview-ready",
  "has-artifacts",
  "has-error",
  "has-applied",
] as const;

export type AiRunScopeFilter = (typeof AI_RUN_SCOPE_FILTER_VALUES)[number];

export const AI_RUN_SCOPE_FILTER_OPTIONS: Array<{
  value: AiRunScopeFilter;
  label: string;
}> = [
  { value: "all", label: "全部内容" },
  { value: "preview-ready", label: "待确认草稿" },
  { value: "has-artifacts", label: "有步骤轨迹" },
  { value: "has-error", label: "有错误" },
  { value: "has-applied", label: "已应用过写入" },
];

export type AiRunFilterState = {
  searchText: string;
  feature: AiRunFeature | "all";
  status: AiRunStatus | "all";
  providerType: AiProviderType | "all";
  routeScope: AiProviderRouteScope | "all";
  scope: AiRunScopeFilter;
};

export type AiRunSearchContext = {
  sourceFileNamesByRunId?: ReadonlyMap<string, string>;
};

function buildAiRunSearchText(run: AiRunRecord, context?: AiRunSearchContext) {
  const artifactText = run.artifacts
    .map(artifact => `${artifact.title} ${artifact.content}`)
    .join(" ");
  const operationText = run.operations
    .map(
      operation =>
        `${formatOperationKindLabel(operation.kind)} ${describeOperation(operation)} ${JSON.stringify(operation.data)}`
    )
    .join(" ");

  return [
    run.id,
    run.feature,
    formatFeatureLabel(run.feature),
    run.status,
    formatRunStatus(run.status),
    run.provider.providerType,
    run.provider.providerLabel,
    run.provider.model,
    run.summary,
    run.inputText,
    run.responseText ?? "",
    run.error ?? "",
    run.warnings.join(" "),
    run.followUpQuestions.join(" "),
    context?.sourceFileNamesByRunId?.get(run.id) ?? "",
    artifactText,
    operationText,
  ]
    .join(" ")
    .toLocaleLowerCase();
}

export function filterAiRuns(
  runs: AiRunRecord[],
  filters: AiRunFilterState,
  context?: AiRunSearchContext
) {
  const normalizedSearch = filters.searchText.trim().toLocaleLowerCase();
  const searchTerms = normalizedSearch
    .split(/\s+/)
    .map(term => term.split("|").filter(Boolean))
    .filter(term => term.length > 0);

  return runs.filter(run => {
    if (filters.feature !== "all" && run.feature !== filters.feature) {
      return false;
    }

    if (filters.status !== "all" && run.status !== filters.status) {
      return false;
    }

    if (
      filters.providerType !== "all" &&
      run.provider.providerType !== filters.providerType
    ) {
      return false;
    }

    if (
      filters.routeScope !== "all" &&
      mapAiRunFeatureToRouteScope(run.feature) !== filters.routeScope
    ) {
      return false;
    }

    if (filters.scope === "preview-ready" && run.status !== "preview_ready") {
      return false;
    }

    if (filters.scope === "has-artifacts" && run.artifacts.length === 0) {
      return false;
    }

    if (filters.scope === "has-error" && !run.error) {
      return false;
    }

    if (filters.scope === "has-applied" && run.appliedOperations.length === 0) {
      return false;
    }

    if (searchTerms.length === 0) {
      return true;
    }

    const runSearchText = buildAiRunSearchText(run, context);
    return searchTerms.every(term =>
      term.some(alternative => runSearchText.includes(alternative))
    );
  });
}
