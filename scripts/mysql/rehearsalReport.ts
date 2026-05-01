import fs from "node:fs";
import path from "node:path";

export const MYSQL_OWNER_REHEARSAL_REPORT_PREFIX =
  "MYSQL_OWNER_REHEARSAL_REPORT=";

export type MysqlRehearsalStageReport = {
  name: string;
  ok: boolean;
  durationMs: number;
};

export type MysqlRehearsalErrorReport = {
  stage: string;
  message: string;
};

export type MysqlRehearsalCommandReport = {
  command: string;
  exitCode: number | null;
  durationMs: number;
  stdoutTail: string[];
  stderrTail: string[];
};

export type MysqlOwnerDirectReport = {
  reportVersion: 1;
  kind: "mysql-owner-rehearsal";
  mode: "direct-db";
  ok: boolean;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  database: {
    name: string;
    host: string;
    port: number | null;
    urlRedacted: string;
  };
  stages: MysqlRehearsalStageReport[];
  metrics: {
    tickMs: number;
    handoffLatencyMs: number | null;
  };
  observations: {
    lockName: string | null;
    initialOwnerConnectionId: string | null;
    failoverOwnerConnectionId: string | null;
  };
  owners: {
    initialOwner: string | null;
    failoverOwner: string | null;
  };
  workerLogTails: Record<string, string[]>;
  matchedOwnershipLines: Record<string, string | null>;
  warnings: string[];
  error: MysqlRehearsalErrorReport | null;
};

export type MysqlOwnerLocalContainerReport = {
  reportVersion: 1;
  kind: "mysql-owner-rehearsal";
  mode: "local-container";
  ok: boolean;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  database: {
    name: string;
    host: string;
    port: number | null;
    urlRedacted: string;
  };
  stages: MysqlRehearsalStageReport[];
  local: {
    autoInstall: boolean;
    keepServerMode: "never" | "on-failure" | "always";
    reusedExistingServer: boolean;
    startedByScript: boolean;
    socketPath: string;
    port: number;
    mode: "all" | "prepare" | "rehearse";
  };
  commands: {
    prepare: MysqlRehearsalCommandReport | null;
    rehearse: MysqlRehearsalCommandReport | null;
  };
  mariadbLogTail: string[];
  ownershipReport: MysqlOwnerDirectReport | null;
  warnings: string[];
  error: MysqlRehearsalErrorReport | null;
};

export function tailLines(lines: string[], maxLines = 80) {
  return lines.slice(-maxLines);
}

export function redactDatabaseUrl(databaseUrl: string) {
  try {
    const parsed = new URL(databaseUrl);
    if (!["mysql:", "mysql2:"].includes(parsed.protocol) || !parsed.hostname) {
      return "invalid-dsn";
    }
    const username = parsed.username
      ? decodeURIComponent(parsed.username)
      : "user";
    const host = parsed.hostname || "localhost";
    const port = parsed.port ? Number(parsed.port) : null;
    const databaseName = parsed.pathname.replace(/^\/+/, "").split("/")[0];
    return `mysql://${username}:***@${host}${port ? `:${port}` : ""}/${databaseName}`;
  } catch {
    return "invalid-dsn";
  }
}

export function buildMysqlDatabaseReport(databaseUrl: string) {
  const parsed = new URL(databaseUrl);
  if (!["mysql:", "mysql2:"].includes(parsed.protocol) || !parsed.hostname) {
    throw new Error("Invalid MySQL rehearsal URL");
  }
  return {
    name: parsed.pathname.replace(/^\/+/, "").split("/")[0] || "unknown",
    host: parsed.hostname || "localhost",
    port: parsed.port ? Number(parsed.port) : null,
    urlRedacted: redactDatabaseUrl(databaseUrl),
  };
}

export function buildMysqlDatabaseReportSafe(databaseUrl: string | null) {
  if (!databaseUrl) {
    return {
      name: "unknown",
      host: "unknown",
      port: null,
      urlRedacted: "unavailable",
    };
  }

  try {
    return buildMysqlDatabaseReport(databaseUrl);
  } catch {
    return {
      name: "unknown",
      host: "unknown",
      port: null,
      urlRedacted: redactDatabaseUrl(databaseUrl),
    };
  }
}

export function getMysqlRehearsalReportFile(env: NodeJS.ProcessEnv = process.env) {
  return (
    env.MYSQL_LOCAL_REHEARSAL_REPORT_FILE?.trim() ||
    env.MYSQL_REHEARSAL_REPORT_FILE?.trim() ||
    null
  );
}

export function writeMysqlRehearsalReport(
  reportFile: string | null,
  report: MysqlOwnerDirectReport | MysqlOwnerLocalContainerReport
) {
  if (!reportFile) return;
  const absolutePath = path.resolve(reportFile);
  fs.mkdirSync(path.dirname(absolutePath), { recursive: true });
  fs.writeFileSync(absolutePath, `${JSON.stringify(report, null, 2)}\n`);
}

export function emitMysqlOwnerMachineReport(report: MysqlOwnerDirectReport) {
  console.log(
    `${MYSQL_OWNER_REHEARSAL_REPORT_PREFIX}${JSON.stringify(report)}`
  );
}

export function extractMysqlOwnerMachineReport(output: string) {
  const lines = output.split(/\r?\n/).reverse();
  const prefixedLine = lines.find(line =>
    line.startsWith(MYSQL_OWNER_REHEARSAL_REPORT_PREFIX)
  );

  if (!prefixedLine) return null;

  try {
    return JSON.parse(
      prefixedLine.slice(MYSQL_OWNER_REHEARSAL_REPORT_PREFIX.length)
    ) as MysqlOwnerDirectReport;
  } catch {
    return null;
  }
}
