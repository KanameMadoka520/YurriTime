import { describe, expect, it } from "vitest";
import {
  runMysqlOwnerDirectRehearsal,
  type MysqlOwnershipObservation,
  type MysqlOwnershipWorkerHandle,
} from "./rehearse-automation-ownership-runner";

function createFakeWorker(
  label: string,
  input?: {
    lines?: string[];
    onKill?: (signal: string) => void;
    shouldExitOnSignal?: (signal: string) => boolean;
  }
) {
  const state = {
    exitCode: null as number | null,
  };

  const worker: MysqlOwnershipWorkerHandle = {
    label,
    child: {
      get exitCode() {
        return state.exitCode;
      },
      kill(signal?: string | number) {
        const normalizedSignal = String(signal ?? "SIGTERM");
        input?.onKill?.(normalizedSignal);
        if (
          input?.shouldExitOnSignal?.(normalizedSignal) ??
          (normalizedSignal === "SIGTERM" || normalizedSignal === "SIGKILL")
        ) {
          state.exitCode = 0;
        }
        return true;
      },
    },
    lines: [...(input?.lines ?? [])],
  };

  return worker;
}

function createObservation(
  ownerConnectionId: string | null,
  observedAt = "2026-04-17T04:00:00.000Z"
): MysqlOwnershipObservation {
  return {
    lockName: "automation_scheduler",
    ownerConnectionId,
    observedAt,
  };
}

function createBaseEnv() {
  return {
    MYSQL_REHEARSAL_DATABASE_URL:
      "mysql://root:secret@127.0.0.1:3306/yurritime_rehearsal_test",
    MYSQL_REHEARSAL_TIMEOUT_MS: "40",
    MYSQL_REHEARSAL_TICK_MS: "5",
    JWT_SECRET: "test-secret",
  } satisfies NodeJS.ProcessEnv;
}

describe("runMysqlOwnerDirectRehearsal", () => {
  it("times out in wait-failover when ownership never changes after stopping the first owner", async () => {
    let firstOwnerStopped = false;
    const workerA = createFakeWorker("worker-a", {
      lines: ["Scheduler ownership acquired by worker-a."],
      onKill: signal => {
        if (signal === "SIGTERM") {
          firstOwnerStopped = true;
        }
      },
    });
    const workerB = createFakeWorker("worker-b");

    const report = await runMysqlOwnerDirectRehearsal({
      env: createBaseEnv(),
      pollIntervalMs: 5,
      deps: {
        spawnWorker: label => (label === "worker-a" ? workerA : workerB),
        ensureUsersTableExists: async () => {},
        observeAutomationSchedulerOwnership: async () =>
          firstOwnerStopped
            ? createObservation("101", "2026-04-17T04:00:10.000Z")
            : createObservation("101"),
        writeStdout: () => {},
        writeStderr: () => {},
      },
    });

    expect(report.ok).toBe(false);
    expect(report.error).toMatchObject({
      stage: "wait-failover",
    });
    expect(report.metrics.handoffLatencyMs).toBeNull();
    expect(report.stages).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "wait-initial-owner", ok: true }),
        expect.objectContaining({ name: "validate-single-owner", ok: true }),
        expect.objectContaining({ name: "wait-failover", ok: false }),
      ])
    );
    expect(report.observations).toMatchObject({
      initialOwnerConnectionId: "101",
      failoverOwnerConnectionId: null,
    });
  });

  it("waits for a delayed standby ownership log after database ownership already failed over", async () => {
    let firstOwnerStopped = false;
    let standbyStopped = false;
    const workerB = createFakeWorker("worker-b", {
      onKill: signal => {
        if (signal === "SIGTERM") {
          standbyStopped = true;
        }
      },
    });
    const workerA = createFakeWorker("worker-a", {
      lines: ["Scheduler ownership acquired by worker-a."],
      onKill: signal => {
        if (signal === "SIGTERM") {
          firstOwnerStopped = true;
          setTimeout(() => {
            workerB.lines.push("Scheduler ownership acquired by worker-b.");
          }, 10);
        }
      },
    });

    const report = await runMysqlOwnerDirectRehearsal({
      env: createBaseEnv(),
      pollIntervalMs: 5,
      deps: {
        spawnWorker: label => (label === "worker-a" ? workerA : workerB),
        ensureUsersTableExists: async () => {},
        observeAutomationSchedulerOwnership: async () => {
          if (!firstOwnerStopped) {
            return createObservation("101");
          }
          if (standbyStopped) {
            return createObservation(null, "2026-04-17T04:00:20.000Z");
          }
          return createObservation("202", "2026-04-17T04:00:12.000Z");
        },
        writeStdout: () => {},
        writeStderr: () => {},
      },
    });

    expect(report.ok).toBe(true);
    expect(report.owners).toMatchObject({
      initialOwner: "worker-a",
      failoverOwner: "worker-b",
    });
    expect(report.observations).toMatchObject({
      initialOwnerConnectionId: "101",
      failoverOwnerConnectionId: "202",
    });
    expect(report.matchedOwnershipLines["worker-b"]).toContain("worker-b");
    expect(report.metrics.handoffLatencyMs).not.toBeNull();
  });

  it("fails wait-failover when standby ownership log never appears after database ownership changed", async () => {
    let firstOwnerStopped = false;
    const workerA = createFakeWorker("worker-a", {
      lines: ["Scheduler ownership acquired by worker-a."],
      onKill: signal => {
        if (signal === "SIGTERM") {
          firstOwnerStopped = true;
        }
      },
    });
    const workerB = createFakeWorker("worker-b");

    const report = await runMysqlOwnerDirectRehearsal({
      env: createBaseEnv(),
      pollIntervalMs: 5,
      deps: {
        spawnWorker: label => (label === "worker-a" ? workerA : workerB),
        ensureUsersTableExists: async () => {},
        observeAutomationSchedulerOwnership: async () =>
          firstOwnerStopped
            ? createObservation("202", "2026-04-17T04:00:12.000Z")
            : createObservation("101"),
        writeStdout: () => {},
        writeStderr: () => {},
      },
    });

    expect(report.ok).toBe(false);
    expect(report.error).toMatchObject({
      stage: "wait-failover",
    });
    expect(report.observations).toMatchObject({
      initialOwnerConnectionId: "101",
      failoverOwnerConnectionId: "202",
    });
    expect(report.matchedOwnershipLines["worker-b"]).toBeNull();
    expect(report.stages).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "resolve-database-url", ok: true }),
        expect.objectContaining({ name: "validate-database-name", ok: true }),
        expect.objectContaining({ name: "ensure-users-table", ok: true }),
        expect.objectContaining({ name: "spawn-workers", ok: true }),
        expect.objectContaining({ name: "wait-initial-owner", ok: true }),
        expect.objectContaining({ name: "validate-single-owner", ok: true }),
        expect.objectContaining({ name: "wait-failover", ok: false }),
      ])
    );
  });

  it("records cleanup warnings when timed out workers cannot stop cleanly during finally", async () => {
    const workerA = createFakeWorker("worker-a", {
      shouldExitOnSignal: signal => signal === "SIGKILL",
    });
    const workerB = createFakeWorker("worker-b", {
      shouldExitOnSignal: signal => signal === "SIGKILL",
    });

    const report = await runMysqlOwnerDirectRehearsal({
      env: {
        ...createBaseEnv(),
        MYSQL_REHEARSAL_TIMEOUT_MS: "15",
      },
      pollIntervalMs: 5,
      deps: {
        spawnWorker: label => (label === "worker-a" ? workerA : workerB),
        ensureUsersTableExists: async () => {},
        observeAutomationSchedulerOwnership: async () =>
          createObservation(null),
        writeStdout: () => {},
        writeStderr: () => {},
      },
    });

    expect(report.ok).toBe(false);
    expect(report.error).toMatchObject({
      stage: "wait-initial-owner",
    });
    expect(report.warnings).toEqual(
      expect.arrayContaining([
        expect.stringContaining("cleanup:worker-a:Timed out after 15ms"),
        expect.stringContaining("cleanup:worker-b:Timed out after 15ms"),
      ])
    );
  });
});
