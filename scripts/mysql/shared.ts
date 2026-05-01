import path from "node:path";

export function getRepoRoot() {
  return path.resolve(import.meta.dirname, "..", "..");
}

export function getMysqlRehearsalDatabaseUrl(env: NodeJS.ProcessEnv = process.env) {
  const value = env.MYSQL_REHEARSAL_DATABASE_URL?.trim();
  if (!value) {
    throw new Error("MYSQL_REHEARSAL_DATABASE_URL is required");
  }
  return value;
}

export function getMysqlRehearsalDatabaseName(databaseUrl: string) {
  const parsed = new URL(databaseUrl);
  const databaseName = parsed.pathname.replace(/^\/+/, "").split("/")[0];
  if (!databaseName) {
    throw new Error("MYSQL_REHEARSAL_DATABASE_URL must include a database name");
  }
  return databaseName;
}

export function assertMysqlRehearsalDatabaseName(databaseName: string) {
  if (!/(?:_rehearsal|_test)$/i.test(databaseName)) {
    throw new Error(
      `Refusing to run against unsafe database "${databaseName}". Please use a dedicated schema ending with _rehearsal or _test.`
    );
  }
}

export function getMysqlRehearsalTickMs(env: NodeJS.ProcessEnv = process.env) {
  const parsed = Number.parseInt(env.MYSQL_REHEARSAL_TICK_MS ?? "1000", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1000;
}

export function getMysqlRehearsalTimeoutMs(
  env: NodeJS.ProcessEnv = process.env
) {
  const parsed = Number.parseInt(env.MYSQL_REHEARSAL_TIMEOUT_MS ?? "20000", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 20000;
}

export function getMysqlRehearsalBaseEnv(
  databaseUrl: string,
  env: NodeJS.ProcessEnv = process.env
) {
  return {
    ...env,
    DATABASE_URL: databaseUrl,
    AUTOMATION_SCHEDULER_EMBEDDED: "0",
    AUTOMATION_TICK_MS: String(getMysqlRehearsalTickMs(env)),
    JWT_SECRET: env.JWT_SECRET ?? "mysql-ownership-rehearsal",
    NODE_ENV: "test",
  };
}
