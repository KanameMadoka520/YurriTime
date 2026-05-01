export type LocalRehearsalKeepServerMode = "never" | "on-failure" | "always";
export type LocalRehearsalMode = "all" | "prepare" | "rehearse";

function parsePositiveIntEnv(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function parseLocalRehearsalKeepServerMode(
  value: string | undefined,
  fallback: LocalRehearsalKeepServerMode = "never"
): LocalRehearsalKeepServerMode {
  if (!value) return fallback;
  const normalized = value.trim().toLowerCase();

  if (["1", "true", "yes", "on", "always"].includes(normalized)) {
    return "always";
  }
  if (["0", "false", "no", "off", "never"].includes(normalized)) {
    return "never";
  }
  if (normalized === "on-failure") {
    return "on-failure";
  }

  return fallback;
}

export function parseLocalRehearsalMode(
  value: string | undefined,
  fallback: LocalRehearsalMode = "all"
): LocalRehearsalMode {
  if (!value) return fallback;
  const normalized = value.trim().toLowerCase();
  if (
    normalized === "all" ||
    normalized === "prepare" ||
    normalized === "rehearse"
  ) {
    return normalized;
  }
  return fallback;
}

export function shouldKeepLocalMariaDbServer(input: {
  keepServerMode: LocalRehearsalKeepServerMode;
  runOk: boolean;
  startedByScript: boolean;
}) {
  if (!input.startedByScript) return true;

  switch (input.keepServerMode) {
    case "always":
      return true;
    case "on-failure":
      return !input.runOk;
    case "never":
    default:
      return false;
  }
}

export function getLocalRehearsalConfig(env: NodeJS.ProcessEnv = process.env) {
  const socketPath =
    env.MYSQL_LOCAL_REHEARSAL_SOCKET ?? "/run/mysqld/mysqld.sock";
  const port = parsePositiveIntEnv(env.MYSQL_LOCAL_REHEARSAL_PORT, 3306);
  const host = env.MYSQL_LOCAL_REHEARSAL_HOST ?? "127.0.0.1";
  const databaseName =
    env.MYSQL_LOCAL_REHEARSAL_DATABASE ?? "yurritime_owner_rehearsal";
  const databaseUser = env.MYSQL_LOCAL_REHEARSAL_USER ?? "yurri_rehearsal";
  const databasePassword =
    env.MYSQL_LOCAL_REHEARSAL_PASSWORD ?? "yurri_rehearsal_pass";
  const timeoutMs = parsePositiveIntEnv(
    env.MYSQL_LOCAL_REHEARSAL_TIMEOUT_MS,
    30_000
  );
  const autoInstall = !["0", "false", "no", "off"].includes(
    (env.MYSQL_LOCAL_REHEARSAL_AUTO_INSTALL ?? "1").trim().toLowerCase()
  );
  const keepServerMode = parseLocalRehearsalKeepServerMode(
    env.MYSQL_LOCAL_REHEARSAL_KEEP_SERVER,
    "never"
  );
  const mode = parseLocalRehearsalMode(env.MYSQL_LOCAL_REHEARSAL_MODE, "all");
  const reportFile =
    env.MYSQL_LOCAL_REHEARSAL_REPORT_FILE?.trim() ||
    env.MYSQL_REHEARSAL_REPORT_FILE?.trim() ||
    null;
  const databaseUrl = `mysql://${databaseUser}:${databasePassword}@${host}:${port}/${databaseName}`;

  return {
    socketPath,
    port,
    host,
    databaseName,
    databaseUser,
    databasePassword,
    timeoutMs,
    autoInstall,
    keepServerMode,
    mode,
    reportFile,
    databaseUrl,
  };
}
