import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const appRouterPromise = import("./routers").then(module => module.appRouter);
const automationPromise = import("./automation");
const aiPromise = import("./ai");
const localDbPromise = import("./localDb");
let tempDir = "";

function createPublicContext(): TrpcContext {
  return {
    user: null,
    req: {
      protocol: "http",
      headers: {},
    } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

function createProtectedContext(user: NonNullable<TrpcContext["user"]>): TrpcContext {
  return {
    ...createPublicContext(),
    user,
  };
}

describe("system.health", () => {
  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "yurri-system-health-"));
    process.env.LOCAL_SERVER_DATA_FILE = path.join(
      tempDir,
      "local-server-data.json"
    );
    process.env.LOCAL_UPLOAD_DIR = path.join(tempDir, "uploads");
  });

  afterEach(() => {
    delete process.env.LOCAL_SERVER_DATA_FILE;
    delete process.env.LOCAL_UPLOAD_DIR;
    if (tempDir) {
      fs.rmSync(tempDir, { recursive: true, force: true });
      tempDir = "";
    }
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it(
    "returns automation and service health summaries for local mode",
    async () => {
      const appRouter = await appRouterPromise;
      const automation = await automationPromise;
      const localDb = await localDbPromise;

      const { user } = await localDb.registerLocalAuthUser({
        username: "system_health_owner",
        name: "System Health Owner",
        password: "secret123",
      });

      await automation.saveAutomationRules(user.id, []);
      await automation.processAutomationForUser(
        user.id,
        new Date("2026-04-17T03:10:00.000Z"),
        "manual-scan"
      );

      const caller = appRouter.createCaller(createProtectedContext(user));
      const result = await caller.system.health();

      expect(result.ok).toBe(true);
      expect(result.serverTime).toEqual(expect.any(String));
      expect(result.automation).toEqual(
        expect.objectContaining({
          totalUsers: 1,
          trackedUsers: 1,
          okUsers: 1,
          runtime: expect.objectContaining({
            storageMode: "local-server",
            owner: expect.objectContaining({
              status: "none",
              source: null,
            }),
          }),
          latestTick: expect.objectContaining({
            userId: user.id,
            source: "manual-scan",
            status: "ok",
          }),
          activity: expect.objectContaining({
            windows: expect.arrayContaining([
              expect.objectContaining({
                key: "24h",
              }),
              expect.objectContaining({
                key: "7d",
              }),
              expect.objectContaining({
                key: "30d",
              }),
            ]),
            recentEvents: expect.arrayContaining([
              expect.objectContaining({
                kind: "scan-ok",
                userId: user.id,
              }),
            ]),
          }),
        })
      );
      expect(result.services).toEqual(
        expect.objectContaining({
          status: "not-configured",
          database: expect.objectContaining({
            status: "ok",
            mode: "local-server",
            canConnect: true,
          }),
          storage: expect.objectContaining({
            status: "ok",
            driver: "local",
            writable: true,
          }),
          ai: expect.objectContaining({
            status: "not-configured",
            enabledUsers: 0,
          }),
        })
      );
    },
    120_000
  );

  it(
    "reports never-scanned users and AI users that still need verification",
    async () => {
      const appRouter = await appRouterPromise;
      const localDb = await localDbPromise;
      const existingUsers = await localDb.listLocalAuthUsers();

      const { user } = await localDb.registerLocalAuthUser({
        username: "system_health_never_scanned",
        name: "System Health Never Scanned",
        password: "secret123",
      });
      await localDb.setUserSetting(
        user.id,
        "ai-config-v1",
        JSON.stringify({
          enabled: true,
          providerType: "ollama-openai-chat",
          providerLabel: "Ollama",
          baseUrl: "http://127.0.0.1:11434/v1",
          apiKey: "",
          model: "llama3.1",
          anthropicVersion: "2023-06-01",
          extraHeadersJson: "",
          systemPrompt: "",
          temperature: 0.2,
        })
      );

      const caller = appRouter.createCaller(createProtectedContext(user));
      const result = await caller.system.health();

      expect(result.automation).toEqual(
        expect.objectContaining({
          totalUsers: existingUsers.length + 1,
          trackedUsers: 0,
          neverScannedUsers: 1,
          idleUsers: 1,
          latestTick: null,
        })
      );
      expect(result.services).toEqual(
        expect.objectContaining({
          status: "unknown",
          ai: expect.objectContaining({
            status: "unknown",
            enabledUsers: 1,
            validConfigUsers: 1,
            unverifiedUsers: 1,
            connectionVerifiedUsers: 0,
            workflowProvenUsers: 0,
          }),
        })
      );
    },
    60_000
  );

  it(
    "includes source record metadata on automation activity events",
    async () => {
      const appRouter = await appRouterPromise;
      const automation = await automationPromise;
      const ai = await aiPromise;
      const localDb = await localDbPromise;

      vi.stubGlobal(
        "fetch",
        vi.fn(
          async () =>
            new Response(
              JSON.stringify({
                output_text: "已生成围绕项目目标页的收口计划草稿。",
              }),
              {
                status: 200,
                headers: { "Content-Type": "application/json" },
              }
            )
        )
      );

      const { user } = await localDb.registerLocalAuthUser({
        username: "system_health_source_record",
        name: "System Health Source Record",
        password: "secret123",
      });
      const { id: sourceRecordId } = await localDb.addCustomRecord({
        userId: user.id,
        date: "2026-04-17",
        recordType: "project",
        title: "项目目标页",
        value: null,
        unit: null,
        tags: null,
        notes: "用于 system.health 关联记录元数据测试",
      });

      await ai.saveAiConfig(user.id, {
        enabled: true,
        providerType: "openai-responses",
        providerLabel: "OpenAI",
        baseUrl: "https://api.openai.com/v1",
        apiKey: "test-key",
        model: "gpt-4o-mini",
        temperature: 0.2,
      });

      await automation.saveAutomationRules(user.id, [
        {
          id: "project-planning-health",
          label: "项目计划生成",
          enabled: true,
          sourceKind: "project",
          sourceRecordId,
          sourceRuleKind: "planning",
          feature: "planning",
          scheduleType: "weekly",
          time: "21:00",
          weekday: 0,
          conditionType: "none",
          conditionThreshold: 1,
          conditionWindow: "today",
          conditionTag: "",
          reviewPeriod: "week",
          focus: "",
          planHorizon: "week",
          planGoal: "围绕项目目标页生成本周推进计划",
          workflowPeriod: "week",
          workflowHorizon: "week",
          workflowObjective: "",
          createdAt: "2026-04-17T04:00:00.000Z",
          updatedAt: "2026-04-17T04:00:00.000Z",
          lastTriggeredAt: null,
          lastCompletedAt: null,
        },
      ]);

      await automation.enqueueAutomationRuleNow(user.id, "project-planning-health");

      const caller = appRouter.createCaller(createProtectedContext(user));
      const result = await caller.system.health();

      expect(result.automation?.activity.recentEvents).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            sourceRecordId,
            sourceRecordTitle: "项目目标页",
            sourceRecordType: "project",
            sourceRuleKind: "planning",
            label: "项目计划生成",
            jobId: expect.any(String),
          }),
          expect.objectContaining({
            kind: "evaluation-enqueued",
            sourceRecordId,
            sourceRecordTitle: "项目目标页",
            sourceRecordType: "project",
            sourceRuleKind: "planning",
          }),
        ])
      );

      vi.unstubAllGlobals();
    },
    30_000
  );

  it("keeps a minimal public health endpoint available", async () => {
    const appRouter = await appRouterPromise;
    const caller = appRouter.createCaller(createPublicContext());
    const result = await caller.system.publicHealth();

    expect(result).toEqual(
      expect.objectContaining({
        ok: true,
        serverTime: expect.any(String),
      })
    );
  });

  it("returns a degraded system summary when database enumeration fails", async () => {
    const appRouter = await appRouterPromise;
    const db = await import("./db");
    const localDb = await localDbPromise;

    const { user } = await localDb.registerLocalAuthUser({
      username: "system_health_db_degraded",
      name: "System Health DB Degraded",
      password: "secret123",
    });

    const listUserIdsSpy = vi
      .spyOn(db, "listUserIds")
      .mockRejectedValue(new Error("db unavailable"));
    const dbHealthSpy = vi.spyOn(db, "getDatabaseSystemHealth").mockResolvedValue({
      status: "degraded",
      mode: "database",
      canConnect: false,
      checkedAt: "2026-04-17T00:00:00.000Z",
    });

    const caller = appRouter.createCaller(createProtectedContext(user));
    const result = await caller.system.health();

    expect(result.automation).toEqual(
      expect.objectContaining({
        totalUsers: 0,
        trackedUsers: 0,
        latestTick: null,
        activity: expect.objectContaining({
          windows: expect.arrayContaining([
            expect.objectContaining({ key: "24h" }),
            expect.objectContaining({ key: "7d" }),
            expect.objectContaining({ key: "30d" }),
          ]),
        }),
      })
    );
    expect(result.services).toEqual(
      expect.objectContaining({
        status: "degraded",
        database: expect.objectContaining({
          status: "degraded",
          canConnect: false,
        }),
      })
    );

    listUserIdsSpy.mockRestore();
    dbHealthSpy.mockRestore();
  });
});
