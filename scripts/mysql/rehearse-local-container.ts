import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import fs from "node:fs";
import {
  assertMysqlRehearsalDatabaseName,
  getRepoRoot,
} from "./shared";
import {
  getLocalRehearsalConfig,
  shouldKeepLocalMariaDbServer,
} from "./localRehearsalHelpers";
import {
  MYSQL_OWNER_REHEARSAL_REPORT_PREFIX,
  buildMysqlDatabaseReportSafe,
  extractMysqlOwnerMachineReport,
  tailLines,
  writeMysqlRehearsalReport,
  type MysqlOwnerDirectReport,
  type MysqlOwnerLocalContainerReport,
  type MysqlRehearsalCommandReport,
  type MysqlRehearsalStageReport,
} from "./rehearsalReport";
import { createFilteredLineBuffer } from "./lineBuffer";

type LocalMariaDbHandle = {
  child: ChildProcessWithoutNullStreams;
  startedByScript: true;
};

type LocalMariaDbStartResult = {
  handle: LocalMariaDbHandle | null;
  reusedExistingServer: boolean;
  startedByScript: boolean;
};

type CapturedCommandResult = MysqlRehearsalCommandReport & {
  stdoutText: string;
  stderrText: string;
};

function toPersistedCommandReport(
  commandResult: CapturedCommandResult | MysqlRehearsalCommandReport | null
) {
  if (!commandResult) return null;
  const { command, exitCode, durationMs, stdoutTail, stderrTail } =
    commandResult;
  return {
    command,
    exitCode,
    durationMs,
    stdoutTail,
    stderrTail,
  } satisfies MysqlRehearsalCommandReport;
}

function appendPrefixedOutput(
  label: string,
  chunk: Buffer,
  sink: string[],
  writer: (text: string) => void
) {
  const text = chunk.toString("utf8");
  for (const part of text.split(/\r?\n/)) {
    if (!part.trim()) continue;
    sink.push(part);
    writer(`[${label}] ${part}\n`);
  }
}

function runCommand(
  cmd: string,
  args: string[],
  input?: {
    cwd?: string;
    env?: NodeJS.ProcessEnv;
    stdinText?: string;
    allowFailure?: boolean;
  }
) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd: input?.cwd,
      env: input?.env ?? process.env,
      stdio: ["pipe", "inherit", "inherit"],
    });

    if (input?.stdinText) {
      child.stdin.write(input.stdinText);
    }
    child.stdin.end();

    child.on("error", reject);
    child.on("exit", code => {
      if (code === 0 || input?.allowFailure) {
        resolve();
        return;
      }

      reject(
        new Error(`${cmd} ${args.join(" ")} exited with code ${code ?? "unknown"}`)
      );
    });
  });
}

async function runAndCapture(
  cmd: string,
  args: string[],
  input?: {
    cwd?: string;
    env?: NodeJS.ProcessEnv;
    allowFailure?: boolean;
    outputLabel?: string;
    silent?: boolean;
    lineFilter?: (line: string) => boolean;
  }
) {
  return new Promise<CapturedCommandResult>((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd: input?.cwd,
      env: input?.env ?? process.env,
      stdio: ["ignore", "pipe", "pipe"],
    });

    const stdoutBuffer = createFilteredLineBuffer({
      lineFilter: input?.lineFilter,
    });
    const stderrBuffer = createFilteredLineBuffer({
      lineFilter: input?.lineFilter,
    });
    let stdoutText = "";
    let stderrText = "";
    const startedAt = Date.now();
    const outputLabel = input?.outputLabel ?? cmd;

    child.stdout.on("data", chunk => {
      const text = chunk.toString("utf8");
      stdoutText += text;
      const emitted = stdoutBuffer.append(text);
      if (!input?.silent) {
        emitted.forEach(line =>
          process.stdout.write(`[${outputLabel}] ${line}\n`)
        );
      }
    });
    child.stderr.on("data", chunk => {
      const text = chunk.toString("utf8");
      stderrText += text;
      const emitted = stderrBuffer.append(text);
      if (!input?.silent) {
        emitted.forEach(line =>
          process.stderr.write(`[${outputLabel}] ${line}\n`)
        );
      }
    });

    child.on("error", reject);
    child.on("exit", code => {
      const stdoutRemainder = stdoutBuffer.flush();
      const stderrRemainder = stderrBuffer.flush();
      if (!input?.silent) {
        stdoutRemainder.forEach(line =>
          process.stdout.write(`[${outputLabel}] ${line}\n`)
        );
        stderrRemainder.forEach(line =>
          process.stderr.write(`[${outputLabel}] ${line}\n`)
        );
      }

      const report: CapturedCommandResult = {
        command: `${cmd} ${args.join(" ")}`,
        exitCode: code,
        durationMs: Date.now() - startedAt,
        stdoutTail: tailLines(stdoutBuffer.getLines(), 40),
        stderrTail: tailLines(stderrBuffer.getLines(), 40),
        stdoutText,
        stderrText,
      };

      if (code === 0 || input?.allowFailure) {
        resolve(report);
        return;
      }

      reject(
        Object.assign(
          new Error(
            `${cmd} ${args.join(" ")} exited with code ${code ?? "unknown"}`
          ),
          {
            commandReport: report,
          }
        )
      );
    });
  });
}

async function commandExists(command: string) {
  const result = await runAndCapture("bash", ["-lc", `command -v ${command}`], {
    allowFailure: true,
    outputLabel: "command -v",
    silent: true,
  });
  return result.exitCode === 0 && result.stdoutText.trim().length > 0;
}

async function waitFor(
  condition: () => Promise<boolean>,
  timeoutMs: number,
  stepMs = 500
) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    if (await condition()) return;
    await new Promise(resolve => setTimeout(resolve, stepMs));
  }
  throw new Error(`Timed out after ${timeoutMs}ms`);
}

function createStageRunner(stages: MysqlRehearsalStageReport[]) {
  return async function runStage<T>(name: string, task: () => Promise<T>) {
    const startedAt = Date.now();
    try {
      const result = await task();
      stages.push({
        name,
        ok: true,
        durationMs: Date.now() - startedAt,
      });
      return result;
    } catch (error) {
      stages.push({
        name,
        ok: false,
        durationMs: Date.now() - startedAt,
      });
      throw error;
    }
  };
}

function toErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

async function ensureMariadbInstalled(autoInstall: boolean) {
  const hasMariaDb =
    (await commandExists("mariadbd")) &&
    (await commandExists("mysql")) &&
    (await commandExists("mariadb-install-db"));

  if (hasMariaDb) return;

  if (!autoInstall) {
    throw new Error(
      "MariaDB is not installed. Enable MYSQL_LOCAL_REHEARSAL_AUTO_INSTALL=1 or install mariadb-server manually."
    );
  }

  if (typeof process.getuid === "function" && process.getuid() !== 0) {
    throw new Error("Auto-install requires root privileges inside the container.");
  }

  console.log("[rehearse:mysql-owner:local] Installing MariaDB server ...");
  await runCommand("apt-get", ["update"]);
  await runCommand(
    "apt-get",
    ["install", "-y", "mariadb-server"],
    {
      env: {
        ...process.env,
        DEBIAN_FRONTEND: "noninteractive",
      },
    }
  );
}

async function mysqlPing(socketPath: string) {
  const result = await runAndCapture(
    "mysqladmin",
    [`--socket=${socketPath}`, "ping"],
    {
      allowFailure: true,
      outputLabel: "mysqladmin",
      silent: true,
    }
  );
  return result.exitCode === 0;
}

async function ensureDataDirectoryInitialized() {
  if (fs.existsSync("/var/lib/mysql/mysql")) return;

  console.log("[rehearse:mysql-owner:local] Initializing MariaDB data directory ...");
  fs.mkdirSync("/var/lib/mysql", { recursive: true });
  await runCommand("chown", ["-R", "mysql:mysql", "/var/lib/mysql"]);
  await runCommand("mariadb-install-db", [
    "--user=mysql",
    "--datadir=/var/lib/mysql",
  ]);
}

async function startLocalMariaDb(
  socketPath: string,
  port: number,
  timeoutMs: number,
  mariaDbLogs: string[],
  onSpawned?: (handle: LocalMariaDbHandle) => void
): Promise<LocalMariaDbStartResult> {
  if (await mysqlPing(socketPath)) {
    console.log("[rehearse:mysql-owner:local] Reusing existing MariaDB server.");
    return {
      handle: null,
      reusedExistingServer: true,
      startedByScript: false,
    };
  }

  console.log("[rehearse:mysql-owner:local] Starting local MariaDB server ...");
  fs.mkdirSync("/run/mysqld", { recursive: true });
  await runCommand("chown", ["mysql:mysql", "/run/mysqld"]);

  const child = spawn(
    "su",
    [
      "-s",
      "/bin/bash",
      "mysql",
      "-c",
      `mariadbd --datadir=/var/lib/mysql --socket=${socketPath} --pid-file=/run/mysqld/mysqld.pid --bind-address=127.0.0.1 --port=${port} --console`,
    ],
    {
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
  const handle = { child, startedByScript: true } satisfies LocalMariaDbHandle;
  onSpawned?.(handle);

  child.stdout.on("data", chunk => {
    appendPrefixedOutput("mariadbd", chunk, mariaDbLogs, line =>
      process.stdout.write(line)
    );
  });
  child.stderr.on("data", chunk => {
    appendPrefixedOutput("mariadbd", chunk, mariaDbLogs, line =>
      process.stderr.write(line)
    );
  });

  await waitFor(async () => {
    if (child.exitCode != null) {
      throw new Error(
        `MariaDB exited before becoming ready (exit code ${child.exitCode})`
      );
    }
    return await mysqlPing(socketPath);
  }, timeoutMs, 500);

  return {
    handle,
    reusedExistingServer: false,
    startedByScript: true,
  };
}

async function stopLocalMariaDb(handle: LocalMariaDbHandle | null) {
  if (!handle || handle.child.exitCode != null) return;

  handle.child.kill("SIGTERM");

  try {
    await waitFor(async () => handle.child.exitCode != null, 10_000, 300);
  } catch {
    handle.child.kill("SIGKILL");
  }
}

async function provisionRehearsalDatabase(input: {
  socketPath: string;
  databaseName: string;
  databaseUser: string;
  databasePassword: string;
}) {
  const safeDatabaseName = input.databaseName.replace(/`/g, "``");
  const safeUser = input.databaseUser.replace(/'/g, "''");
  const safePassword = input.databasePassword.replace(/'/g, "''");

  const sql = `
CREATE DATABASE IF NOT EXISTS \`${safeDatabaseName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '${safeUser}'@'127.0.0.1' IDENTIFIED BY '${safePassword}';
CREATE USER IF NOT EXISTS '${safeUser}'@'localhost' IDENTIFIED BY '${safePassword}';
GRANT ALL PRIVILEGES ON \`${safeDatabaseName}\`.* TO '${safeUser}'@'127.0.0.1';
GRANT ALL PRIVILEGES ON \`${safeDatabaseName}\`.* TO '${safeUser}'@'localhost';
FLUSH PRIVILEGES;
`;

  await runCommand("mysql", [`--socket=${input.socketPath}`, "-uroot"], {
    stdinText: sql,
  });
}

function getCommandFailureReport(error: unknown) {
  if (
    error &&
    typeof error === "object" &&
    "commandReport" in error &&
    error.commandReport
  ) {
    return error.commandReport as MysqlRehearsalCommandReport;
  }
  return null;
}

async function main(): Promise<MysqlOwnerLocalContainerReport> {
  const startedAt = new Date();
  const config = getLocalRehearsalConfig();
  const stages: MysqlRehearsalStageReport[] = [];
  const warnings: string[] = [];
  const mariaDbLogs: string[] = [];
  const runStage = createStageRunner(stages);
  const repoRoot = getRepoRoot();
  let handle: LocalMariaDbHandle | null = null;
  let reusedExistingServer = false;
  let startedByScript = false;
  let currentStage = "bootstrap";
  let prepareReport: MysqlRehearsalCommandReport | null = null;
  let rehearseReport: MysqlRehearsalCommandReport | null = null;
  let ownershipReport: MysqlOwnerDirectReport | null = null;
  let reportError: string | null = null;

  try {
    currentStage = "validate-database-name";
    await runStage("validate-database-name", async () => {
      assertMysqlRehearsalDatabaseName(config.databaseName);
    });

    currentStage = "ensure-mariadb-installed";
    await runStage("ensure-mariadb-installed", async () => {
      await ensureMariadbInstalled(config.autoInstall);
    });

    currentStage = "ensure-data-directory";
    await runStage("ensure-data-directory", async () => {
      await ensureDataDirectoryInitialized();
    });

    currentStage = "start-mariadb";
    const mariaDbStart = await runStage("start-mariadb", async () => {
      return await startLocalMariaDb(
        config.socketPath,
        config.port,
        config.timeoutMs,
        mariaDbLogs,
        nextHandle => {
          handle = nextHandle;
          startedByScript = true;
          reusedExistingServer = false;
        }
      );
    });
    handle = mariaDbStart.handle;
    reusedExistingServer = mariaDbStart.reusedExistingServer;
    startedByScript = mariaDbStart.startedByScript;

    currentStage = "provision-rehearsal-db";
    await runStage("provision-rehearsal-db", async () => {
      await provisionRehearsalDatabase({
        socketPath: config.socketPath,
        databaseName: config.databaseName,
        databaseUser: config.databaseUser,
        databasePassword: config.databasePassword,
      });
    });

    const childEnv = {
      ...process.env,
      MYSQL_REHEARSAL_DATABASE_URL: config.databaseUrl,
      MYSQL_REHEARSAL_REPORT_FILE: "",
      MYSQL_LOCAL_REHEARSAL_REPORT_FILE: "",
    };

    console.log(
      `[rehearse:mysql-owner:local] Using rehearsal database ${config.databaseName}.`
    );

    if (config.mode !== "rehearse") {
      currentStage = "prepare-schema";
      const prepareResult = await runStage("prepare-schema", async () => {
        return await runAndCapture("pnpm", ["prepare:mysql-owner"], {
          cwd: repoRoot,
          env: childEnv,
          outputLabel: "prepare:mysql-owner",
          allowFailure: true,
        });
      });
      prepareReport = prepareResult;
      if (prepareResult.exitCode !== 0) {
        throw new Error("pnpm prepare:mysql-owner failed");
      }
    }

    if (config.mode !== "prepare") {
      currentStage = "rehearse-ownership";
      const rehearseResult = await runStage("rehearse-ownership", async () => {
        return await runAndCapture("pnpm", ["rehearse:mysql-owner"], {
          cwd: repoRoot,
          env: {
            ...childEnv,
            MYSQL_REHEARSAL_EMIT_MACHINE_REPORT: "1",
          },
          outputLabel: "rehearse:mysql-owner",
          allowFailure: true,
          lineFilter: line =>
            !line.startsWith(MYSQL_OWNER_REHEARSAL_REPORT_PREFIX),
        });
      });
      rehearseReport = rehearseResult;
      ownershipReport = extractMysqlOwnerMachineReport(rehearseResult.stdoutText);
      if (rehearseResult.exitCode !== 0) {
        throw new Error(
          ownershipReport?.error?.message ?? "pnpm rehearse:mysql-owner failed"
        );
      }
    }
  } catch (error) {
    const commandFailure = getCommandFailureReport(error);
    if (currentStage === "prepare-schema" && commandFailure) {
      prepareReport = commandFailure;
    }
    if (currentStage === "rehearse-ownership" && commandFailure) {
      rehearseReport = commandFailure;
    }
    reportError = toErrorMessage(error);
  } finally {
    const keepServer = shouldKeepLocalMariaDbServer({
      keepServerMode: config.keepServerMode,
      runOk: reportError == null,
      startedByScript,
    });

    if (!keepServer) {
      try {
        await stopLocalMariaDb(handle);
      } catch (error) {
        warnings.push(`cleanup:mariadbd:${toErrorMessage(error)}`);
      }
    }
  }

  return {
    reportVersion: 1,
    kind: "mysql-owner-rehearsal",
    mode: "local-container",
    ok: reportError == null,
    startedAt: startedAt.toISOString(),
    finishedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt.getTime(),
    database: buildMysqlDatabaseReportSafe(config.databaseUrl),
    stages,
    local: {
      autoInstall: config.autoInstall,
      keepServerMode: config.keepServerMode,
      reusedExistingServer,
      startedByScript,
      socketPath: config.socketPath,
      port: config.port,
      mode: config.mode,
    },
    commands: {
      prepare: toPersistedCommandReport(prepareReport),
      rehearse: toPersistedCommandReport(rehearseReport),
    },
    mariadbLogTail: tailLines(mariaDbLogs, 80),
    ownershipReport,
    warnings,
    error:
      reportError == null
        ? null
        : {
            stage:
              currentStage === "rehearse-ownership" &&
              ownershipReport?.error?.stage
                ? ownershipReport.error.stage
                : currentStage,
            message:
              currentStage === "rehearse-ownership" &&
              ownershipReport?.error?.message
                ? ownershipReport.error.message
                : reportError,
          },
  };
}

main()
  .then(report => {
    writeMysqlRehearsalReport(getLocalRehearsalConfig().reportFile, report);

    if (!report.ok) {
      console.error("[rehearse:mysql-owner:local] Failed:", report.error);
      process.exit(1);
      return;
    }

    process.exit(0);
  })
  .catch(error => {
    console.error("[rehearse:mysql-owner:local] Failed:", error);
    process.exit(1);
  });
