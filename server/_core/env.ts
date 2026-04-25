const databaseUrl = process.env.DATABASE_URL ?? "";

function parseBooleanEnv(value: string | undefined, fallback: boolean) {
  if (value == null || value.trim() === "") return fallback;
  const normalized = value.trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "off"].includes(normalized)) return false;
  return fallback;
}

function parsePositiveIntEnv(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export const ENV = {
  appId: process.env.VITE_APP_ID ?? "",
  cookieSecret: process.env.JWT_SECRET ?? "",
  databaseUrl,
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  isProduction: process.env.NODE_ENV === "production",
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
  useLocalServerData: databaseUrl.length === 0,
  localServerDataFile: process.env.LOCAL_SERVER_DATA_FILE ?? "",
  automationSchedulerEmbedded: parseBooleanEnv(
    process.env.AUTOMATION_SCHEDULER_EMBEDDED,
    databaseUrl.length === 0
  ),
  automationTickMs: parsePositiveIntEnv(
    process.env.AUTOMATION_TICK_MS,
    60_000
  ),
};
