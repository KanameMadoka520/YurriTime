import type { AiConfig, AiRunRecord } from "@shared/ai";
import {
  AI_PROVIDER_ROUTE_SCOPE_OPTIONS,
  type AiProviderRoutingPreferences,
  type AiProviderRoutingProfile,
} from "./aiProviderRouting";

export type AiProviderRoutingDiagnostic = {
  scope: (typeof AI_PROVIDER_ROUTE_SCOPE_OPTIONS)[number]["scope"];
  label: string;
  assignedProfileId: string | null;
  assignedProfileLabel: string | null;
  recentRunCount: number;
  recentFailedCount: number;
  latestRunAt: string | null;
  latestStatus: AiRunRecord["status"] | null;
};

function mapFeatureToScope(feature: AiRunRecord["feature"]) {
  switch (feature) {
    case "review":
      return "review";
    case "planning":
      return "planning";
    case "memory-query":
      return "memory";
    case "alerts":
      return "alerts";
    case "file-analysis":
      return "analysis";
    case "workflow":
    case "file-workflow":
      return "workflow";
    case "config-test":
      return "configTest";
    case "inbox-preview":
      return "preview";
    case "file-record-preview":
    case "file-query":
      return "records";
  }
}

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
      run => mapFeatureToScope(run.feature) === option.scope
    );
    const assignedProfileId = input.routingPreferences[option.scope] ?? null;
    const latestRun = scopeRuns[0] ?? null;

    return {
      scope: option.scope,
      label: option.label,
      assignedProfileId,
      assignedProfileLabel: assignedProfileId
        ? (profileNameById.get(assignedProfileId) ?? assignedProfileId)
        : null,
      recentRunCount: scopeRuns.length,
      recentFailedCount: scopeRuns.filter(run => run.status === "failed").length,
      latestRunAt: latestRun?.updatedAt ?? latestRun?.createdAt ?? null,
      latestStatus: latestRun?.status ?? null,
    } satisfies AiProviderRoutingDiagnostic;
  });
}
