import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

type AutomationModule = typeof import("./automation");
type DbModule = typeof import("./db");

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "yurri-automation-scheduler-"));

let loadedAutomation: AutomationModule | null = null;

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((nextResolve, nextReject) => {
    resolve = nextResolve;
    reject = nextReject;
  });
  return { promise, resolve, reject };
}

async function loadModules(input?: {
  databaseUrl?: string | null;
  embedded?: string | null;
  useFakeTimers?: boolean;
}) {
  vi.resetModules();
  if (input?.useFakeTimers ?? true) {
    vi.useFakeTimers();
  } else {
    vi.useRealTimers();
  }

  if (input?.databaseUrl == null) {
    delete process.env.DATABASE_URL;
  } else {
    process.env.DATABASE_URL = input.databaseUrl;
  }

  if (input?.embedded == null) {
    delete process.env.AUTOMATION_SCHEDULER_EMBEDDED;
  } else {
    process.env.AUTOMATION_SCHEDULER_EMBEDDED = input.embedded;
  }

  process.env.LOCAL_SERVER_DATA_FILE = path.join(
    tempDir,
    `local-server-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`
  );

  const db = await import("./db");
  const automation = await import("./automation");
  loadedAutomation = automation;

  vi.spyOn(db, "listUserIds").mockResolvedValue([]);
  vi.spyOn(db, "getUserSetting").mockResolvedValue(null);
  vi.spyOn(db, "observeAutomationSchedulerOwnership").mockResolvedValue({
    lockName: "test-automation-lock",
    ownerConnectionId: null,
    observedAt: "2026-04-17T00:00:00.000Z",
  });

  return {
    automation,
    db,
  };
}

afterEach(async () => {
  if (loadedAutomation) {
    await loadedAutomation.stopAutomationScheduler();
  }
  loadedAutomation = null;
  vi.useRealTimers();
  vi.restoreAllMocks();
  delete process.env.DATABASE_URL;
  delete process.env.AUTOMATION_SCHEDULER_EMBEDDED;
  delete process.env.LOCAL_SERVER_DATA_FILE;
});

afterAll(() => {
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe("automation scheduler lifecycle", () => {
  it(
    "does not start the embedded scheduler in database mode when disabled",
    async () => {
      const dbDisabled = await loadModules({
        databaseUrl: "mysql://tester:secret@127.0.0.1:3306/yurritime_test",
        embedded: "0",
      });
      expect(dbDisabled.automation.startAutomationScheduler()).toBe(false);
    },
    120_000
  );

  it(
    "can still start the embedded scheduler in database mode when explicitly enabled",
    async () => {
      const dbEnabled = await loadModules({
        databaseUrl: "mysql://tester:secret@127.0.0.1:3306/yurritime_test",
        embedded: "1",
      });
      vi.spyOn(
        dbEnabled.db,
        "acquireAutomationSchedulerOwnership"
      ).mockResolvedValue({
        ownerId: "scheduler-test",
        lockName: "test-automation-lock",
        connectionId: "11",
        acquiredAt: "2026-04-17T00:00:00.000Z",
        isHeld: vi.fn().mockResolvedValue(true),
        release: vi.fn().mockResolvedValue(undefined),
      });
      expect(dbEnabled.automation.startAutomationScheduler()).toBe(true);
      await vi.advanceTimersByTimeAsync(0);
    },
    120_000
  );

  it("starts a worker in database mode, acquires ownership once, and reuses it across ticks", async () => {
    const { automation, db } = await loadModules({
      databaseUrl: "mysql://tester:secret@127.0.0.1:3306/yurritime_test",
      embedded: "0",
    });
    const release = vi.fn().mockResolvedValue(undefined);
    const isHeld = vi.fn().mockResolvedValue(true);

    const acquireSpy = vi
      .spyOn(db, "acquireAutomationSchedulerOwnership")
      .mockResolvedValue({
        ownerId: "scheduler-test",
        lockName: "test-automation-lock",
        connectionId: "21",
        acquiredAt: "2026-04-17T00:00:00.000Z",
        isHeld,
        release,
      });

    expect(automation.startAutomationWorker()).toBe(true);
    await vi.advanceTimersByTimeAsync(0);
    await automation.processAutomationTick(
      new Date("2026-04-17T00:01:00.000Z"),
      "worker"
    );
    await automation.processAutomationTick(
      new Date("2026-04-17T00:02:00.000Z"),
      "worker"
    );

    expect(acquireSpy).toHaveBeenCalledTimes(1);
    expect(db.listUserIds).toHaveBeenCalledTimes(3);

    const diagnostics = await automation.getAutomationDiagnostics(1);
    expect(diagnostics.runtime).toMatchObject({
      started: true,
      storageMode: "database",
      ownershipStatus: "self",
      ownerSource: "worker",
    });

    await automation.stopAutomationScheduler();
    expect(release).toHaveBeenCalledTimes(1);
  });

  it("keeps standby workers idle when ownership is held elsewhere", async () => {
    const { automation, db } = await loadModules({
      databaseUrl: "mysql://tester:secret@127.0.0.1:3306/yurritime_test",
      embedded: "0",
    });

    vi.spyOn(db, "acquireAutomationSchedulerOwnership").mockResolvedValue(null);
    vi.spyOn(db, "observeAutomationSchedulerOwnership").mockResolvedValue({
      lockName: "test-automation-lock",
      ownerConnectionId: "88",
      observedAt: "2026-04-17T00:01:00.000Z",
    });
    vi.spyOn(db, "getUserSetting").mockImplementation(async (_userId, key) => {
      if (key === "automation-diagnostics-v1") {
        return JSON.stringify({
          lastTickSource: "worker",
          lastTickStatus: "ok",
          lastTickStartedAt: "2026-04-17T00:00:00.000Z",
          lastTickCompletedAt: "2026-04-17T00:00:05.000Z",
          lastTickError: null,
          lastTickSummary: {
            scannedRules: 0,
            dueRules: 0,
            enqueuedJobs: 0,
            skippedDisabled: 0,
            skippedConditionFailed: 0,
            skippedDuplicate: 0,
            completedJobs: 0,
            failedJobs: 0,
          },
          updatedAt: "2026-04-17T00:00:05.000Z",
        });
      }
      return null;
    });

    expect(automation.startAutomationWorker()).toBe(true);
    await vi.advanceTimersByTimeAsync(0);

    expect(db.listUserIds).not.toHaveBeenCalled();

    const diagnostics = await automation.getAutomationDiagnostics(1);
    expect(diagnostics.runtime).toMatchObject({
      started: true,
      ownershipStatus: "other",
      ownerSource: "worker",
      ownerObservedAt: "2026-04-17T00:01:00.000Z",
    });
  });

  it("prevents overlapping ticks inside the same process", async () => {
    const { automation, db } = await loadModules();
    const waitForUsers = deferred<number[]>();

    vi.spyOn(db, "listUserIds").mockReturnValue(waitForUsers.promise);

    const firstTick = automation.processAutomationTick(
      new Date("2026-04-17T00:00:00.000Z"),
      "embedded-local"
    );
    const secondTick = automation.processAutomationTick(
      new Date("2026-04-17T00:00:01.000Z"),
      "embedded-local"
    );

    await Promise.resolve();
    expect(db.listUserIds).toHaveBeenCalledTimes(1);
    expect((await automation.getAutomationDiagnostics(1)).runtime.busy).toBe(
      true
    );

    waitForUsers.resolve([]);
    await firstTick;
    await secondTick;

    expect((await automation.getAutomationDiagnostics(1)).runtime.busy).toBe(
      false
    );
  });

  it("drains the active tick before releasing ownership on shutdown", async () => {
    const { automation, db } = await loadModules({
      databaseUrl: "mysql://tester:secret@127.0.0.1:3306/yurritime_test",
      embedded: "0",
    });
    const release = vi.fn().mockResolvedValue(undefined);
    const waitForUsers = deferred<number[]>();

    vi.spyOn(db, "acquireAutomationSchedulerOwnership").mockResolvedValue({
      ownerId: "scheduler-test",
      lockName: "test-automation-lock",
      connectionId: "41",
      acquiredAt: "2026-04-17T00:00:00.000Z",
      isHeld: vi.fn().mockResolvedValue(true),
      release,
    });
    vi.spyOn(db, "listUserIds").mockReturnValue(waitForUsers.promise);

    expect(automation.startAutomationWorker()).toBe(true);
    await vi.advanceTimersByTimeAsync(0);

    const stopPromise = automation.stopAutomationScheduler();
    expect(release).not.toHaveBeenCalled();

    waitForUsers.resolve([]);
    await stopPromise;

    expect(release).toHaveBeenCalledTimes(1);
  });
});
