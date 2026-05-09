import {
  AI_PROVIDER_ROUTE_SCOPE_OPTIONS,
  type AiProviderRoutingPreferences,
  type AiProviderRoutingProfile,
} from "./aiProviderRouting";

export function assignRoutingScope(
  preferences: AiProviderRoutingPreferences,
  scope: keyof AiProviderRoutingPreferences,
  profileId: string | null
) {
  return {
    ...preferences,
    [scope]: profileId,
  };
}

export function applyRoutingPreset(
  preferences: AiProviderRoutingPreferences,
  profiles: AiProviderRoutingProfile[],
  resolvePreset: (
    profiles: AiProviderRoutingProfile[]
  ) => Partial<AiProviderRoutingPreferences>
) {
  return {
    ...preferences,
    ...resolvePreset(profiles),
  };
}

export function fillUnassignedRouting(
  preferences: AiProviderRoutingPreferences,
  profileId: string
) {
  return {
    ...preferences,
    ...Object.fromEntries(
      AI_PROVIDER_ROUTE_SCOPE_OPTIONS.filter(
        option => !preferences[option.scope]
      ).map(option => [option.scope, profileId])
    ),
  } as AiProviderRoutingPreferences;
}

export function clearProfileRouting(
  preferences: AiProviderRoutingPreferences,
  profileId: string
) {
  return Object.fromEntries(
    Object.entries(preferences).map(([scope, assignedProfileId]) => [
      scope,
      assignedProfileId === profileId ? null : assignedProfileId,
    ])
  ) as AiProviderRoutingPreferences;
}
