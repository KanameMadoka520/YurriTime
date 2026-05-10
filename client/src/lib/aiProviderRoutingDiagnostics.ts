import type { AiConfig, AiRunRecord } from "@shared/ai";
import {
  AI_PROVIDER_ROUTE_SCOPE_OPTIONS,
  type AiProviderRoutingPreferences,
  type AiProviderRoutingProfile,
} from "./aiProviderRouting";
import { mapAiRunFeatureToRouteScope } from "@shared/ai";
import { buildAiRunLogHref } from "./aiRunLogRoute";

export type AiProviderRoutingDiagnostic = {
  scope: (typeof AI_PROVIDER_ROUTE_SCOPE_OPTIONS)[number]["scope"];
  label: string;
  assignedProfileId: string | null;
  assignedProfileLabel: string | null;
  recentRunCount: number;
  recentFailedCount: number;
  latestRunAt: string | null;
  latestStatus: AiRunRecord["status"] | null;
  isUnassigned: boolean;
  hasHighFailureRatio: boolean;
  suggestedProfileId: string | null;
  suggestedProfileLabel: string | null;
  suggestionReason: string | null;
  runLogHref: string;
  failedRunLogHref: string;
};

export type AiProviderRoutingPatchSuggestion = {
  scope: (typeof AI_PROVIDER_ROUTE_SCOPE_OPTIONS)[number]["scope"];
  label: string;
  currentProfileId: string | null;
  currentProfileLabel: string | null;
  nextProfileId: string;
  nextProfileLabel: string;
  reason: string;
  mode: "assign" | "reassign";
  runLogHref: string;
  failedRunLogHref: string;
};

export function buildAiProviderRoutingDiagnostics(input: {
  profiles: Array<
    AiProviderRoutingProfile &
      Partial<Pick<AiConfig, "providerLabel" | "model">>
  >;
  routingPreferences: AiProviderRoutingPreferences;
  runs: AiRunRecord[];
}) {
  const profileNameById = new Map(
    input.profiles.map(profile => [
      profile.id,
      profile.providerLabel || profile.model || profile.id,
    ])
  );

  return AI_PROVIDER_ROUTE_SCOPE_OPTIONS.map(option => {
    const scopeRuns = input.runs.filter(
      run => mapAiRunFeatureToRouteScope(run.feature) === option.scope
    );
    const assignedProfileId = input.routingPreferences[option.scope] ?? null;
    const latestRun = scopeRuns[0] ?? null;
    const recentFailedCount = scopeRuns.filter(run => run.status === "failed").length;
    const suggestedProfile =
      input.profiles.find(profile => profile.id !== assignedProfileId) ??
      input.profiles[0] ??
      null;

    return {
      scope: option.scope,
      label: option.label,
      assignedProfileId,
      assignedProfileLabel: assignedProfileId
        ? (profileNameById.get(assignedProfileId) ?? assignedProfileId)
        : null,
      recentRunCount: scopeRuns.length,
      recentFailedCount,
      latestRunAt: latestRun?.updatedAt ?? latestRun?.createdAt ?? null,
      latestStatus: latestRun?.status ?? null,
      isUnassigned: !assignedProfileId,
      hasHighFailureRatio:
        scopeRuns.length >= 2 && recentFailedCount / scopeRuns.length >= 0.5,
      suggestedProfileId: suggestedProfile?.id ?? null,
      suggestedProfileLabel: suggestedProfile
        ? (profileNameById.get(suggestedProfile.id) ?? suggestedProfile.id)
        : null,
      suggestionReason: !assignedProfileId
        ? "当前未指定首选 Provider"
        : scopeRuns.length >= 2 && recentFailedCount / scopeRuns.length >= 0.5
          ? "最近失败率偏高"
          : null,
      runLogHref: buildAiRunLogHref({
        routeScope: option.scope,
      }),
      failedRunLogHref: buildAiRunLogHref({
        routeScope: option.scope,
        status: "failed",
      }),
    } satisfies AiProviderRoutingDiagnostic;
  });
}

export function buildAiProviderRoutingPatchSuggestions(
  diagnostics: readonly AiProviderRoutingDiagnostic[]
) {
  return diagnostics
    .filter(
      item =>
        item.suggestedProfileId &&
        item.suggestedProfileLabel &&
        (item.isUnassigned ||
          (item.hasHighFailureRatio &&
            item.suggestedProfileId !== item.assignedProfileId))
    )
    .map(item => ({
      scope: item.scope,
      label: item.label,
      currentProfileId: item.assignedProfileId,
      currentProfileLabel: item.assignedProfileLabel,
      nextProfileId: item.suggestedProfileId as string,
      nextProfileLabel: item.suggestedProfileLabel as string,
      reason: item.suggestionReason ?? "建议切换到更合适的 Provider",
      mode: (item.isUnassigned
        ? "assign"
        : "reassign") as AiProviderRoutingPatchSuggestion["mode"],
      runLogHref: item.runLogHref,
      failedRunLogHref: item.failedRunLogHref,
    }))
    .sort(
      (left, right) =>
        Number(right.mode === "assign") - Number(left.mode === "assign") ||
        left.label.localeCompare(right.label)
    ) satisfies AiProviderRoutingPatchSuggestion[];
}

export function applyAiProviderRoutingPatchSuggestions(
  routingPreferences: AiProviderRoutingPreferences,
  suggestions: readonly AiProviderRoutingPatchSuggestion[]
) {
  return suggestions.reduce(
    (nextPreferences, suggestion) => ({
      ...nextPreferences,
      [suggestion.scope]: suggestion.nextProfileId,
    }),
    { ...routingPreferences }
  );
}
