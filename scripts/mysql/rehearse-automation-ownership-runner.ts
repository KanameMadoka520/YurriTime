import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import mysql from "mysql2/promise";
import {
  assertMysqlRehearsalDatabaseName,
  getMysqlRehearsalBaseEnv,
  getMysqlRehearsalDatabaseName,
  getMysqlRehearsalDatabaseUrl,
  getMysqlRehearsalTickMs,
  getMysqlRehearsalTimeoutMs,
  getRepoRoot,
} from "./shared";
import {
  buildMysqlDatabaseReportSafe,
  type MysqlOwnerDirectReport,
  type MysqlRehearsalStageReport,
} from "./rehearsalReport";

export type MysqlOwnershipObservation = {
  lockName: string;
  ownerConnectionId: string | null;
  observedAt: string;
};

type MysqlOwnershipWorkerChild = Pick<
  ChildProcessWithoutNullStreams,
  "exitCode" | "kill"
>;

export type MysqlOwnershipWorkerHandle = {
  label: string;
  child: MysqlOwnershipWorkerChild;
  lines: string[];
};

type MysqlOwnerDirectRehearsalDeps = {
  spawnWorker: (
    label: string,
    env: NodeJS.ProcessEnv,
    cwd: string
  ) => MysqlOwnershipWorkerHandle;
  ensureUsersTableExists: (databaseUrl: string) => Promise<void>;
  observeAutomationSchedulerOwnership: () => Promise<MysqlOwnershipObservation>;
  getRepoRoot: () => string;
  writeStdout: (line: string) => void;
  writeStderr: (line: string) => void;
};

export type MysqlOwnerDirectRehearsalInput = {
  env?: NodeJS.ProcessEnv;
  deps?: Partial<MysqlOwnerDirectRehearsalDeps>;
  pollIntervalMs?: number;
};

function hashString(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 33 + value.charCodeAt(index)) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

function toMysqlLockName(value: string) {
  if (value.length <= 64) return value;
  return `${value.slice(0, 55)}:${hashString(value)}`;
}

function getAutomationSchedulerLockName(databaseUrl: string) {
  try {
    const parsed = new URL(databaseUrl);
    const databaseName = parsed.pathname.replace(/^\/+/, "").split("/")[0];
    return toMysqlLockName(
      `yurritime:${databaseName || "database"}:automation:v1:scheduler`
    );
  } catch {
    return toMysqlLockName("yurritime:database:automation:v1:scheduler");
  }
}

function appendOutputLines(
  label: string,
  chunk: Buffer,
  sink: string[],
  writer: (line: string) => void
) {
  const text = chunk.toString("utf8");
  for (const part of text.split(/\r?\n/)) {
    if (!part.trim()) continue;
    sink.push(part);
    writer(`[${label}] ${part}\n`);
  }
}

function createDefaultSpawnWorker(input: {
  writeStdout: (line: string) => void;
  writeStderr: (line: string) => void;
}) {
  return function spawnWorker(
    label: string,
    env: NodeJS.ProcessEnv,
    cwd: string
  ) {
    const child = spawn(
      "pnpm",
      ["exec", "tsx", "server/_core/automationWorker.ts"],
      {
        cwd,
        env,
        stdio: ["ignore", "pipe", "pipe"],
      }
    );
    const lines: string[] = [];

    child.stdout.on("data", chunk => {
      appendOutputLines(label, chunk, lines, input.writeStdout);
    });
    child.stderr.on("data", chunk => {
      appendOutputLines(label, chunk, lines, input.writeStderr);
    });

    return {
      label,
      child,
      lines,
    } satisfies MysqlOwnershipWorkerHandle;
  };
}

async function ensureUsersTableExists(databaseUrl: string) {
  const connection = await mysql.createConnection(databaseUrl);
  try {
    const [rows] = await connection.query<Array<{ table_name?: string }>>(
      "SELECT table_name AS table_name FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'users'"
    );
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new Error(
        "The rehearsal schema is missing the users table. Run `pnpm prepare:mysql-owner` first."
      );
    }
  } finally {
    await connection.end();
  }
}

async function observeAutomationSchedulerOwnership(databaseUrl: string) {
  const connection = await mysql.createConnection(databaseUrl);
  const lockName = getAutomationSchedulerLockName(databaseUrl);

  try {
    const [rows] = await connection.query<
      Array<{ ownerConnectionId: number | null }>
    >("SELECT IS_USED_LOCK(?) AS ownerConnectionId", [lockName]);
    const ownerConnectionId =
      Array.isArray(rows) && rows.length > 0 ? rows[0].ownerConnectionId : null;

    return {
      lockName,
      ownerConnectionId:
        ownerConnectionId == null ? null : String(ownerConnectionId),
      observedAt: new Date().toISOString(),
    } satisfies MysqlOwnershipObservation;
  } finally {
    await connection.end();
  }
}

async function waitFor(
  condition: () => Promise<boolean>,
  timeoutMs: number,
  stepMs = 300
) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    if (await condition()) return;
    await new Promise(resolve => setTimeout(resolve, stepMs));
  }

  throw new Error(`Timed out after ${timeoutMs}ms`);
}

async function waitForExit(
  worker: MysqlOwnershipWorkerHandle,
  timeoutMs: number,
  stepMs: number
) {
  await waitFor(async () => worker.child.exitCode != null, timeoutMs, stepMs);
}

async function stopWorker(
  worker: MysqlOwnershipWorkerHandle,
  timeoutMs: number,
  stepMs: number
) {
  if (worker.child.exitCode != null) return;
  worker.child.kill("SIGTERM");

  try {
    await waitFor(
      async () =>
        worker.child.exitCode != null ||
        worker.lines.some(line => line.includes("Scheduler stopped cleanly.")),
      timeoutMs,
      stepMs
    );
  } catch (error) {
    worker.child.kill("SIGKILL");
    try {
      await waitForExit(worker, 5000, stepMs);
    } catch {
      // In containers, the outer pnpm/tsx wrapper may lag behind the actual worker exit.
    }
    throw error;
  }

  if (worker.child.exitCode == null) {
    worker.child.kill("SIGKILL");
    try {
      await waitForExit(worker, 5000, stepMs);
    } catch {
      // Best effort only; ownership checks below are the real correctness signal.
    }
  }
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

function findOwnershipMatch(worker: MysqlOwnershipWorkerHandle) {
  return (
    worker.lines.find(line => line.includes("Scheduler ownership acquired by")) ??
    null
  );
}

function toErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export async function runMysqlOwnerDirectRehearsal(
  input: MysqlOwnerDirectRehearsalInput = {}
): Promise<MysqlOwnerDirectReport> {
  const env = input.env ?? process.env;
  const pollIntervalMs = Math.max(1, input.pollIntervalMs ?? 300);
  const mergedDeps: MysqlOwnerDirectRehearsalDeps = {
    writeStdout: line => process.stdout.write(line),
    writeStderr: line => process.stderr.write(line),
    getRepoRoot,
    ensureUsersTableExists,
    observeAutomationSchedulerOwnership: () =>
      observeAutomationSchedulerOwnership(
        getMysqlRehearsalDatabaseUrl(input.env ?? process.env)
      ),
    ...input.deps,
    spawnWorker:
      input.deps?.spawnWorker ??
      createDefaultSpawnWorker({
        writeStdout: input.deps?.writeStdout ?? (line => process.stdout.write(line)),
        writeStderr: input.deps?.writeStderr ?? (line => process.stderr.write(line)),
      }),
  };

  const startedAt = new Date();
  const stages: MysqlRehearsalStageReport[] = [];
  const warnings: string[] = [];
  const repoRoot = mergedDeps.getRepoRoot();
  const runStage = createStageRunner(stages);
  const workers: MysqlOwnershipWorkerHandle[] = [];
  let currentStage = "bootstrap";
  const databaseUrlFromEnv = env.MYSQL_REHEARSAL_DATABASE_URL?.trim() || null;
  let databaseUrl: string | null = databaseUrlFromEnv;
  let databaseName = "unknown";
  let timeoutMs = getMysqlRehearsalTimeoutMs(env);
  let tickMs = getMysqlRehearsalTickMs(env);
  let baseEnv: NodeJS.ProcessEnv = env;
  let firstObservation: MysqlOwnershipObservation | null = null;
  let secondObservation: MysqlOwnershipObservation | null = null;
  let firstOwner: MysqlOwnershipWorkerHandle | null = null;
  let standby: MysqlOwnershipWorkerHandle | null = null;
  let handoffLatencyMs: number | null = null;
  let reportError: string | null = null;

  try {
    currentStage = "resolve-database-url";
    await runStage("resolve-database-url", async () => {
      databaseUrl = getMysqlRehearsalDatabaseUrl(env);
      databaseName = getMysqlRehearsalDatabaseName(databaseUrl);
      timeoutMs = getMysqlRehearsalTimeoutMs(env);
      tickMs = getMysqlRehearsalTickMs(env);
      baseEnv = getMysqlRehearsalBaseEnv(databaseUrl, env);
    });

    currentStage = "validate-database-name";
    await runStage("validate-database-name", async () => {
      assertMysqlRehearsalDatabaseName(databaseName);
    });

    currentStage = "ensure-users-table";
    await runStage("ensure-users-table", async () => {
      await mergedDeps.ensureUsersTableExists(databaseUrl!);
    });

    currentStage = "spawn-workers";
    await runStage("spawn-workers", async () => {
      workers.push(
        mergedDeps.spawnWorker("worker-a", baseEnv, repoRoot),
        mergedDeps.spawnWorker("worker-b", baseEnv, repoRoot)
      );
    });

    currentStage = "wait-initial-owner";
    await runStage("wait-initial-owner", async () => {
      await waitFor(async () => {
        const observation = await mergedDeps.observeAutomationSchedulerOwnership();
        return observation.ownerConnectionId != null;
      }, timeoutMs, pollIntervalMs);
    });

    firstObservation = await mergedDeps.observeAutomationSchedulerOwnership();

    currentStage = "validate-single-owner";
    await runStage("validate-single-owner", async () => {
      await waitFor(async () => {
        const ownerCandidateCount = workers.filter(worker =>
          findOwnershipMatch(worker)
        ).length;
        return ownerCandidateCount === 1;
      }, timeoutMs, pollIntervalMs);

      const ownerCandidates = workers.filter(worker => findOwnershipMatch(worker));
      if (ownerCandidates.length !== 1) {
        throw new Error(
          `Expected exactly one owner candidate, received ${ownerCandidates.length}.`
        );
      }

      firstOwner = ownerCandidates[0];
      standby =
        workers.find(worker => worker.label !== ownerCandidates[0].label) ?? null;
      if (!standby) {
        throw new Error("Standby worker not found");
      }
    });

    currentStage = "wait-failover";
    await runStage("wait-failover", async () => {
      if (!firstOwner || !standby || !firstObservation) {
        throw new Error("Owner validation did not complete");
      }

      const handoffStartedAt = Date.now();
      await stopWorker(firstOwner, timeoutMs, pollIntervalMs);

      await waitFor(async () => {
        const observation = await mergedDeps.observeAutomationSchedulerOwnership();
        return (
          observation.ownerConnectionId != null &&
          observation.ownerConnectionId !== firstObservation?.ownerConnectionId
        );
      }, timeoutMs + tickMs * 2, pollIntervalMs);

      secondObservation = await mergedDeps.observeAutomationSchedulerOwnership();
      await waitFor(
        async () => Boolean(standby && findOwnershipMatch(standby)),
        timeoutMs,
        pollIntervalMs
      );

      handoffLatencyMs = Date.now() - handoffStartedAt;
    });

    currentStage = "wait-lock-release";
    await runStage("wait-lock-release", async () => {
      if (!standby) {
        throw new Error("Standby worker not found");
      }

      await stopWorker(standby, timeoutMs, pollIntervalMs);
      await waitFor(async () => {
        const observation = await mergedDeps.observeAutomationSchedulerOwnership();
        return observation.ownerConnectionId == null;
      }, timeoutMs, pollIntervalMs);
    });
  } catch (error) {
    reportError = toErrorMessage(error);
  } finally {
    await Promise.all(
      workers.map(async worker => {
        try {
          await stopWorker(worker, Math.min(timeoutMs, 5000), pollIntervalMs);
        } catch (error) {
          warnings.push(`cleanup:${worker.label}:${toErrorMessage(error)}`);
          worker.child.kill("SIGKILL");
        }
      })
    );
  }

  return {
    reportVersion: 1,
    kind: "mysql-owner-rehearsal",
    mode: "direct-db",
    ok: reportError == null,
    startedAt: startedAt.toISOString(),
    finishedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt.getTime(),
    database: buildMysqlDatabaseReportSafe(databaseUrl),
    stages,
    metrics: {
      tickMs,
      handoffLatencyMs,
    },
    observations: {
      lockName: firstObservation?.lockName ?? secondObservation?.lockName ?? null,
      initialOwnerConnectionId: firstObservation?.ownerConnectionId ?? null,
      failoverOwnerConnectionId: secondObservation?.ownerConnectionId ?? null,
    },
    owners: {
      initialOwner: firstOwner?.label ?? null,
      failoverOwner: standby?.label ?? null,
    },
    workerLogTails: Object.fromEntries(
      workers.map(worker => [worker.label, worker.lines.slice(-60)])
    ),
    matchedOwnershipLines: Object.fromEntries(
      workers.map(worker => [worker.label, findOwnershipMatch(worker)])
    ),
    warnings,
    error:
      reportError == null
        ? null
        : {
            stage: currentStage,
            message: reportError,
          },
  };
}
