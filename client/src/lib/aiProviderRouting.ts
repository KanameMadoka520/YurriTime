import type { AiProviderRouteScope } from "@shared/ai";

export type AiProviderRoutingPreferences = Record<
  AiProviderRouteScope,
  string | null
>;

export type AiProviderRoutingProfile = {
  id: string;
  baseUrl: string;
};

export type AiProviderRoutingPreset = {
  key: string;
  label: string;
  description: string;
  resolve: (
    profiles: AiProviderRoutingProfile[]
  ) => Partial<AiProviderRoutingPreferences>;
};

export const AI_PROVIDER_ROUTE_SCOPE_OPTIONS: Array<{
  scope: AiProviderRouteScope;
  label: string;
}> = [
  { scope: "preview", label: "自然语言预览" },
  { scope: "records", label: "记录提取/文件问答" },
  { scope: "analysis", label: "文件分析" },
  { scope: "review", label: "周/月复盘" },
  { scope: "planning", label: "计划生成" },
  { scope: "memory", label: "记忆问答" },
  { scope: "alerts", label: "提醒生成" },
  { scope: "workflow", label: "多步工作流" },
  { scope: "configTest", label: "连接测试" },
];

function pickLocalProfile(profiles: AiProviderRoutingProfile[]) {
  return (
    profiles.find(profile => profile.baseUrl.includes("127.0.0.1")) ??
    profiles.find(profile => profile.baseUrl.includes("host.docker.internal")) ??
    null
  );
}

function pickHostedProfile(profiles: AiProviderRoutingProfile[]) {
  return (
    profiles.find(
      profile =>
        profile.baseUrl.startsWith("https://") &&
        !profile.baseUrl.includes("127.0.0.1")
    ) ?? null
  );
}

export const AI_PROVIDER_ROUTING_PRESETS: AiProviderRoutingPreset[] = [
  {
    key: "local-first",
    label: "本地优先",
    description: "优先把记录提取、分析和提醒分配给本地模型。",
    resolve: profiles => {
      const localProfile = pickLocalProfile(profiles);
      return localProfile
        ? {
            preview: localProfile.id,
            records: localProfile.id,
            analysis: localProfile.id,
            memory: localProfile.id,
            alerts: localProfile.id,
          }
        : {};
    },
  },
  {
    key: "quality-first",
    label: "质量优先",
    description: "优先把复盘、计划和工作流分配给更像云端推理的 Provider。",
    resolve: profiles => {
      const hostedProfile = pickHostedProfile(profiles);
      return hostedProfile
        ? {
            review: hostedProfile.id,
            planning: hostedProfile.id,
            workflow: hostedProfile.id,
          }
        : {};
    },
  },
];

// Suggest a mixed routing strategy so users can start with a reasonable split
// and then fine-tune only the scopes that matter to them.
export function buildSuggestedRoutingPreferences(
  profiles: AiProviderRoutingProfile[]
): Partial<AiProviderRoutingPreferences> {
  const localProfile = pickLocalProfile(profiles);
  const hostedProfile = pickHostedProfile(profiles);

  return {
    preview: localProfile?.id ?? null,
    records: localProfile?.id ?? null,
    analysis: localProfile?.id ?? null,
    memory: localProfile?.id ?? null,
    alerts: localProfile?.id ?? null,
    review: hostedProfile?.id ?? null,
    planning: hostedProfile?.id ?? null,
    workflow: hostedProfile?.id ?? null,
    configTest: hostedProfile?.id ?? localProfile?.id ?? null,
  };
}
