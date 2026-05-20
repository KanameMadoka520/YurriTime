import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "yurri-automation-"));
process.env.LOCAL_SERVER_DATA_FILE = path.join(
  tempDir,
  "local-server-data.json"
);

const aiPromise = import("./ai");
const automationPromise = import("./automation");
const localDbPromise = import("./localDb");

describe("automation", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  afterAll(() => {
    delete process.env.LOCAL_SERVER_DATA_FILE;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("enqueues a due scheduled rule once and completes the job", async () => {
    const ai = await aiPromise;
    const automation = await automationPromise;
    const localDb = await localDbPromise;

    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ output_text: "自动化提醒内容" }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          })
      )
    );

    const { user } = await localDb.registerLocalAuthUser({
      username: "automation_due",
      name: "Automation Due",
      password: "secret123",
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
        id: "rule_daily_alerts",
        label: "每日提醒",
        enabled: true,
        feature: "alerts",
        scheduleType: "daily",
        time: "21:00",
        weekday: null,
        conditionType: "none",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-12T20:00:00.000Z",
        updatedAt: "2026-04-12T20:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
    ]);

    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-12T21:05:00.000Z")
    );

    const jobsAfterFirstTick = await automation.listAutomationJobs(user.id);
    expect(jobsAfterFirstTick).toHaveLength(1);
    expect(jobsAfterFirstTick[0]?.status).toBe("completed");
    expect(jobsAfterFirstTick[0]?.runId).toBeTruthy();
    expect(await automation.listAutomationEvaluations(user.id)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ruleId: "rule_daily_alerts",
          outcome: "enqueued",
          eventKey: "daily:2026-04-12",
        }),
      ])
    );

    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-12T21:45:00.000Z")
    );

    const jobsAfterSecondTick = await automation.listAutomationJobs(user.id);
    expect(jobsAfterSecondTick).toHaveLength(1);
    expect(
      (await automation.listAutomationEvaluations(user.id))
        .filter(
          item =>
            item.ruleId === "rule_daily_alerts" &&
            item.eventKey === "daily:2026-04-12"
        )
        .map(item => item.outcome)
    ).toEqual(["enqueued"]);

    const runs = await ai.listAiRuns(user.id);
    expect(runs[0]?.feature).toBe("alerts");
  }, 120000);

  it("supports manually enqueueing a disabled rule immediately", async () => {
    const ai = await aiPromise;
    const automation = await automationPromise;
    const localDb = await localDbPromise;

    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ output_text: "手动执行复盘内容" }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          })
      )
    );

    const { user } = await localDb.registerLocalAuthUser({
      username: "automation_manual",
      name: "Automation Manual",
      password: "secret123",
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
        id: "rule_review",
        label: "手动周复盘",
        enabled: false,
        feature: "review",
        scheduleType: "weekly",
        time: "20:30",
        weekday: 0,
        conditionType: "none",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "睡眠与训练恢复",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-12T20:00:00.000Z",
        updatedAt: "2026-04-12T20:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
    ]);

    const job = await automation.enqueueAutomationRuleNow(
      user.id,
      "rule_review"
    );
    expect(job.triggerSource).toBe("manual");
    expect(job.triggeredAt).toBeTruthy();

    const jobs = await automation.listAutomationJobs(user.id);
    expect(jobs[0]?.status).toBe("completed");
    expect(await automation.listAutomationEvaluations(user.id)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ruleId: "rule_review",
          outcome: "enqueued",
          triggerSource: "manual",
          eventKey: expect.stringMatching(/^manual:/),
          scheduledFor: null,
          triggeredAt: expect.any(String),
        }),
      ])
    );

    const runs = await ai.listAiRuns(user.id);
    expect(runs[0]?.feature).toBe("review");
  }, 120000);

  it("can generate a structured learning-plan draft through automation scheduling", async () => {
    const ai = await aiPromise;
    const automation = await automationPromise;
    const localDb = await localDbPromise;

    const today = "2026-04-14";
    const weekEnd = "2026-04-20";
    let callIndex = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        callIndex += 1;

        if (callIndex === 1) {
          return new Response(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      review: {
                        summary: "最近一周节奏基本稳定，但高强度任务偏晚。",
                        wins: ["有持续记录"],
                        gaps: ["白天高质量专注不足"],
                        signals: [
                          {
                            metric: "pomodoro",
                            detail: "晚间专注中断较多",
                          },
                        ],
                      },
                      plan: {
                        title: "自动化生成的学习计划",
                        objective: "为下一周自动生成可执行计划",
                        summary: "将高强度任务前移到上午，并保留复盘槽位。",
                        horizon: "week",
                        reviewWindow: "week",
                        window: {
                          startDate: today,
                          endDate: weekEnd,
                          timezone: "Etc/UTC",
                        },
                        assumptions: ["上午可以稳定安排 90 分钟训练"],
                        successMetrics: [
                          {
                            id: "focus-minutes",
                            label: "专注时长",
                            target: ">= 600",
                            unit: "minutes",
                            source: "pomodoro",
                            notes: "",
                          },
                        ],
                        steps: [
                          {
                            id: "step-1",
                            title: "上午算法训练",
                            objective: "把高强度任务前移到上午",
                            mode: "practice",
                            plannedDate: today,
                            plannedMinutes: 90,
                            successSignal: "完成 2 题并记录错因",
                            dependencies: [],
                            evidenceRecordTypes: ["problem", "custom-record"],
                            notes: "",
                          },
                        ],
                      },
                    }),
                  },
                },
              ],
            }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }
          );
        }

        if (callIndex === 2) {
          return new Response(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      risks: [
                        {
                          title: "上午训练被打断",
                          severity: "medium",
                          summary: "临时事务会挤占上午时间。",
                          triggerSignal: "连续两天上午未完成训练",
                          mitigation: "预留午后补位时段。",
                          ownerRole: "risk-assessor",
                          relatedStepIds: ["step-1"],
                        },
                      ],
                    }),
                  },
                },
              ],
            }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }
          );
        }

        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    memoryAssets: [
                      {
                        title: "上午深度工作优先",
                        kind: "insight",
                        status: "accepted",
                        summary: "上午更适合高强度任务。",
                        detail: "自动化生成计划时继续优先保留上午训练块。",
                        tags: ["focus"],
                        evidence: [
                          {
                            label: "signal",
                            detail: "晚间专注中断较多",
                          },
                        ],
                        confidence: 78,
                        suggestedAction: "下轮计划继续优先上午安排训练。",
                        relatedStepIds: ["step-1"],
                      },
                    ],
                  }),
                },
              },
            ],
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }
        );
      })
    );

    const { user } = await localDb.registerLocalAuthUser({
      username: "automation_learning_plan",
      name: "Automation Learning Plan",
      password: "secret123",
    });

    await ai.saveAiConfig(user.id, {
      enabled: true,
      providerLabel: "LM Studio",
      baseUrl: "http://127.0.0.1:1234/v1",
      model: "local-model",
      temperature: 0.2,
    });

    await automation.saveAutomationRules(user.id, [
      {
        id: "rule_learning_plan_weekly",
        label: "自动学习计划闭环",
        enabled: true,
        feature: "planning",
        aiOperationMode: "learning-plan",
        scheduleType: "daily",
        time: "21:00",
        weekday: null,
        conditionType: "none",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "为下一周自动生成可执行计划",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-14T20:00:00.000Z",
        updatedAt: "2026-04-14T20:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
    ]);

    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-14T21:05:00.000Z")
    );

    const jobs = await automation.listAutomationJobs(user.id);
    expect(jobs[0]?.status).toBe("completed");
    expect(jobs[0]?.runId).toBeNull();
    expect(jobs[0]?.resultSummary).toContain("学习计划草稿已生成");

    const learningCenter = await ai.getLearningCenterState(user.id);
    expect(learningCenter.latestDraftId).toBeTruthy();
    expect(learningCenter.drafts[0]?.title).toBe("自动化生成的学习计划");
    expect(learningCenter.drafts[0]?.state).toBe("validated");
  }, 120000);

  it("serializes manual runs behind an in-flight scheduled tick so both histories are preserved", async () => {
    const ai = await aiPromise;
    const automation = await automationPromise;
    const localDb = await localDbPromise;

    let resolveScheduledFetch!: () => void;
    const scheduledFetchStarted = new Promise<void>(resolve => {
      resolveScheduledFetch = resolve;
    });
    let releaseScheduledFetch!: () => void;
    const scheduledFetchRelease = new Promise<void>(resolve => {
      releaseScheduledFetch = resolve;
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        resolveScheduledFetch();
        await scheduledFetchRelease;
        return new Response(JSON.stringify({ output_text: "串行执行提醒" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      })
    );

    const { user } = await localDb.registerLocalAuthUser({
      username: "automation_serialized_manual",
      name: "Automation Serialized Manual",
      password: "secret123",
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
        id: "rule_serialized_alerts",
        label: "串行提醒",
        enabled: true,
        feature: "alerts",
        scheduleType: "daily",
        time: "21:00",
        weekday: null,
        conditionType: "none",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-12T20:00:00.000Z",
        updatedAt: "2026-04-12T20:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
    ]);

    const scheduledTickPromise = automation.processAutomationForUser(
      user.id,
      new Date("2026-04-12T21:05:00.000Z")
    );
    await scheduledFetchStarted;

    const manualRunPromise = automation.enqueueAutomationRuleNow(
      user.id,
      "rule_serialized_alerts"
    );

    releaseScheduledFetch();
    await scheduledTickPromise;
    const manualJob = await manualRunPromise;

    expect(manualJob.triggerSource).toBe("manual");

    const jobs = await automation.listAutomationJobs(user.id);
    expect(jobs).toHaveLength(2);
    expect(jobs.map(job => job.triggerSource).sort()).toEqual([
      "manual",
      "schedule",
    ]);
    expect(jobs.every(job => job.status === "completed")).toBe(true);

    const evaluations = await automation.listAutomationEvaluations(user.id);
    expect(evaluations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ruleId: "rule_serialized_alerts",
          triggerSource: "schedule",
          outcome: "enqueued",
          eventKey: "daily:2026-04-12",
        }),
        expect.objectContaining({
          ruleId: "rule_serialized_alerts",
          triggerSource: "manual",
          outcome: "enqueued",
          eventKey: expect.stringMatching(/^manual:/),
        }),
      ])
    );
  }, 120000);

  it("does not write evaluation history before a rule reaches its due slot", async () => {
    const automation = await automationPromise;
    const localDb = await localDbPromise;

    const { user } = await localDb.registerLocalAuthUser({
      username: "automation_not_due",
      name: "Automation Not Due",
      password: "secret123",
    });

    await automation.saveAutomationRules(user.id, [
      {
        id: "rule_not_due_alerts",
        label: "未到时间提醒规则",
        enabled: true,
        feature: "alerts",
        scheduleType: "daily",
        time: "21:00",
        weekday: null,
        conditionType: "none",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-12T20:00:00.000Z",
        updatedAt: "2026-04-12T20:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
    ]);

    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-12T20:45:00.000Z")
    );

    expect(await automation.listAutomationJobs(user.id)).toEqual([]);
    expect(await automation.listAutomationEvaluations(user.id)).toEqual([]);
  });

  it("records diagnostics snapshots for manual scans", async () => {
    const automation = await automationPromise;
    const localDb = await localDbPromise;

    const { user } = await localDb.registerLocalAuthUser({
      username: "automation_diagnostics",
      name: "Automation Diagnostics",
      password: "secret123",
    });

    await automation.saveAutomationRules(user.id, [
      {
        id: "rule_diag_alerts",
        label: "诊断提醒",
        enabled: true,
        feature: "alerts",
        scheduleType: "daily",
        time: "21:00",
        weekday: null,
        conditionType: "none",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-12T20:00:00.000Z",
        updatedAt: "2026-04-12T20:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
    ]);

    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-12T20:45:00.000Z"),
      "manual-scan"
    );

    expect(await automation.getAutomationDiagnostics(user.id)).toEqual(
      expect.objectContaining({
        snapshot: expect.objectContaining({
          lastTickSource: "manual-scan",
          lastTickStatus: "ok",
          lastTickSummary: expect.objectContaining({
            scannedRules: 1,
            dueRules: 0,
            enqueuedJobs: 0,
            completedJobs: 0,
            failedJobs: 0,
          }),
        }),
        runtime: expect.objectContaining({
          tickIntervalMs: 60000,
        }),
      })
    );
  });

  it("uses weekly schedule slot keys when recording evaluation events", async () => {
    const automation = await automationPromise;
    const localDb = await localDbPromise;

    const { user } = await localDb.registerLocalAuthUser({
      username: "automation_weekly_event_key",
      name: "Automation Weekly Event Key",
      password: "secret123",
    });

    await automation.saveAutomationRules(user.id, [
      {
        id: "rule_weekly_alerts",
        label: "周日提醒",
        enabled: true,
        feature: "alerts",
        scheduleType: "weekly",
        time: "20:30",
        weekday: 0,
        conditionType: "none",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-12T19:00:00.000Z",
        updatedAt: "2026-04-12T19:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
    ]);

    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-12T20:31:00.000Z")
    );

    expect(await automation.listAutomationEvaluations(user.id)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ruleId: "rule_weekly_alerts",
          outcome: "enqueued",
          eventKey: "weekly:2026-04-12",
          scheduledFor: "2026-04-12T20:30:00.000Z",
          triggerSource: "schedule",
        }),
      ])
    );
  });

  it("keeps both skipped-disabled and enqueued evaluations for the same slot after a rule is re-enabled", async () => {
    const automation = await automationPromise;
    const localDb = await localDbPromise;

    const { user } = await localDb.registerLocalAuthUser({
      username: "automation_disabled_to_enabled",
      name: "Automation Disabled To Enabled",
      password: "secret123",
    });

    const baseRule = {
      id: "rule_reenabled_alerts",
      label: "重新启用提醒规则",
      feature: "alerts" as const,
      scheduleType: "daily" as const,
      time: "21:00",
      weekday: null,
      conditionType: "none" as const,
      conditionThreshold: 1,
      conditionWindow: "today" as const,
      conditionTag: "",
      reviewPeriod: "week" as const,
      focus: "",
      planHorizon: "week" as const,
      planGoal: "",
      workflowPeriod: "week" as const,
      workflowHorizon: "week" as const,
      workflowObjective: "",
      createdAt: "2026-04-15T20:00:00.000Z",
      updatedAt: "2026-04-15T20:00:00.000Z",
      lastTriggeredAt: null,
      lastCompletedAt: null,
    };

    await automation.saveAutomationRules(user.id, [
      {
        ...baseRule,
        enabled: false,
      },
    ]);

    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-15T21:05:00.000Z")
    );

    await automation.saveAutomationRules(user.id, [
      {
        ...baseRule,
        enabled: true,
      },
    ]);

    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-15T21:20:00.000Z")
    );

    expect(await automation.listAutomationJobs(user.id)).toHaveLength(1);
    expect(
      (await automation.listAutomationEvaluations(user.id))
        .filter(
          item =>
            item.ruleId === "rule_reenabled_alerts" &&
            item.eventKey === "daily:2026-04-15"
        )
        .map(item => item.outcome)
        .sort()
    ).toEqual(["enqueued", "skipped-disabled"]);
  });

  it("captures project source snapshots on automation jobs", async () => {
    const ai = await aiPromise;
    const automation = await automationPromise;
    const localDb = await localDbPromise;

    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ output_text: "项目工作流执行完成" }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          })
      )
    );

    const { user } = await localDb.registerLocalAuthUser({
      username: "automation_project_snapshot",
      name: "Automation Project Snapshot",
      password: "secret123",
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
        id: "project-workflow-21",
        label: "项目目标页 · 工作流规则",
        enabled: true,
        sourceKind: "project",
        sourceRecordId: 21,
        sourceRuleKind: "workflow",
        feature: "workflow",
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
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "围绕项目目标页推进收口动作",
        createdAt: "2026-04-12T20:00:00.000Z",
        updatedAt: "2026-04-12T20:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
    ]);

    await automation.enqueueAutomationRuleNow(user.id, "project-workflow-21");

    const jobs = await automation.listAutomationJobs(user.id);
    expect(jobs[0]).toMatchObject({
      ruleId: "project-workflow-21",
      sourceKind: "project",
      sourceRecordId: 21,
      sourceRuleKind: "workflow",
    });
  }, 120000);

  it("records weekly schedule evaluation metadata with a weekly event key", async () => {
    const ai = await aiPromise;
    const automation = await automationPromise;
    const localDb = await localDbPromise;

    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              output_text: "本周项目推进稳定，建议继续围绕收口动作安排恢复节奏。",
            }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }
          )
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              output_text: JSON.stringify({
                summary: "生成项目周工作流草稿",
                warnings: [],
                followUpQuestions: [],
                operations: [],
              }),
            }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }
          )
        )
    );

    const { user } = await localDb.registerLocalAuthUser({
      username: "automation_weekly_eval",
      name: "Automation Weekly Eval",
      password: "secret123",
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
        id: "project-weekly-workflow-34",
        label: "项目周工作流",
        enabled: true,
        sourceKind: "project",
        sourceRecordId: 34,
        sourceRuleKind: "workflow",
        feature: "workflow",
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
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "围绕项目 34 生成本周恢复型工作流",
        createdAt: "2026-04-12T20:00:00.000Z",
        updatedAt: "2026-04-12T20:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
    ]);

    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-12T21:02:00.000Z")
    );

    const jobs = await automation.listAutomationJobs(user.id);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({
      ruleId: "project-weekly-workflow-34",
      triggerSource: "schedule",
      triggerKey: "weekly:2026-04-12",
      scheduledFor: "2026-04-12T21:00:00.000Z",
      sourceKind: "project",
      sourceRecordId: 34,
      sourceRuleKind: "workflow",
    });

    const evaluations = await automation.listAutomationEvaluations(user.id);
    expect(evaluations).toHaveLength(1);
    expect(evaluations[0]).toMatchObject({
      ruleId: "project-weekly-workflow-34",
      label: "项目周工作流",
      feature: "workflow",
      sourceKind: "project",
      sourceRecordId: 34,
      sourceRuleKind: "workflow",
      triggerSource: "schedule",
      outcome: "enqueued",
      eventKey: "weekly:2026-04-12",
      scheduledFor: "2026-04-12T21:00:00.000Z",
      reasonCode: null,
      details: {},
      summary: "已加入执行队列",
    });
  }, 120000);

  it("supports planning automation rules that create preview-ready runs", async () => {
    const ai = await aiPromise;
    const automation = await automationPromise;
    const localDb = await localDbPromise;

    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              output_text: JSON.stringify({
                summary: "为下一周生成计划草稿",
                warnings: [],
                followUpQuestions: [],
                operations: [
                  {
                    kind: "setDailyGoal",
                    data: {
                      date: "2026-04-13",
                      targetProblems: 4,
                    },
                  },
                ],
              }),
            }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }
          )
      )
    );

    const { user } = await localDb.registerLocalAuthUser({
      username: "automation_planning",
      name: "Automation Planning",
      password: "secret123",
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
        id: "rule_planning",
        label: "周规划",
        enabled: true,
        feature: "planning",
        scheduleType: "weekly",
        time: "20:45",
        weekday: 0,
        conditionType: "none",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "为下一周生成学习与恢复计划",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-12T20:00:00.000Z",
        updatedAt: "2026-04-12T20:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
    ]);

    const job = await automation.enqueueAutomationRuleNow(
      user.id,
      "rule_planning"
    );
    expect(job.triggerSource).toBe("manual");

    const jobs = await automation.listAutomationJobs(user.id);
    expect(jobs[0]?.status).toBe("completed");
    expect(jobs[0]?.runId).toBeTruthy();

    const runs = await ai.listAiRuns(user.id);
    expect(runs[0]?.feature).toBe("planning");
    expect(runs[0]?.status).toBe("preview_ready");

    const rawAssets = await localDb.getUserSetting(
      user.id,
      "ai-assistant-assets-v1"
    );
    const parsedAssets = JSON.parse(String(rawAssets ?? "{}")) as {
      memoryCards?: Array<Record<string, unknown>>;
    };
    expect(parsedAssets.memoryCards).toHaveLength(1);
    expect(parsedAssets.memoryCards?.[0]).toMatchObject({
      title: "自动化 · 周规划",
      sourceRunId: runs[0]?.id,
      sourceFeature: "planning",
    });
    expect(parsedAssets.memoryCards?.[0]?.tags).toEqual(
      expect.arrayContaining(["automation", "plan", "planning"])
    );
  }, 120000);

  it("supports schedule rules with pending approval thresholds", async () => {
    const ai = await aiPromise;
    const automation = await automationPromise;
    const localDb = await localDbPromise;

    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              output_text: JSON.stringify({
                summary: "生成一条待确认草稿",
                warnings: [],
                followUpQuestions: [],
                operations: [
                  {
                    kind: "addCustomRecord",
                    data: {
                      date: "2026-04-13",
                      recordType: "note",
                      title: "测试草稿",
                      value: null,
                      unit: undefined,
                      tags: ["ai"],
                      notes: "来自自动化条件测试",
                    },
                  },
                ],
              }),
            }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }
          )
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              output_text: "由于待审批积压，建议今晚统一处理。",
            }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }
          )
        )
    );

    const { user } = await localDb.registerLocalAuthUser({
      username: "automation_condition",
      name: "Automation Condition",
      password: "secret123",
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
        id: "rule_alerts_pending_threshold",
        label: "待审批过多时提醒",
        enabled: true,
        feature: "alerts",
        scheduleType: "daily",
        time: "21:00",
        weekday: null,
        conditionType: "pending-ai-approvals-at-least",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-13T20:00:00.000Z",
        updatedAt: "2026-04-13T20:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
    ]);

    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-13T21:05:00.000Z")
    );
    expect(await automation.listAutomationJobs(user.id)).toHaveLength(0);
    expect(await automation.listAutomationEvaluations(user.id)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ruleId: "rule_alerts_pending_threshold",
          outcome: "skipped-condition-failed",
          reasonCode: "condition-not-met",
          eventKey: "daily:2026-04-13",
        }),
      ])
    );

    await ai.createAiPreviewFromText(user.id, "今天新增一条测试记录");

    const previewRuns = await ai.listAiRuns(user.id);
    expect(previewRuns[0]?.status).toBe("preview_ready");

    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-13T21:10:00.000Z")
    );

    const jobs = await automation.listAutomationJobs(user.id);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]?.status).toBe("completed");
    expect(await automation.listAutomationEvaluations(user.id)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ruleId: "rule_alerts_pending_threshold",
          outcome: "skipped-condition-failed",
          eventKey: "daily:2026-04-13",
        }),
        expect.objectContaining({
          ruleId: "rule_alerts_pending_threshold",
          outcome: "enqueued",
          eventKey: "daily:2026-04-13",
        }),
      ])
    );

    const runs = await ai.listAiRuns(user.id);
    expect(runs.some(run => run.feature === "alerts")).toBe(true);
  }, 120000);

  it("supports stale approvals, pomodoro, sleep, and custom-record threshold conditions", async () => {
    const automation = await automationPromise;
    const localDb = await localDbPromise;
    const ai = await aiPromise;

    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              output_text: "条件已满足，自动化提醒已生成。",
            }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }
          )
      )
    );

    const { user } = await localDb.registerLocalAuthUser({
      username: "automation_remaining_conditions",
      name: "Automation Remaining Conditions",
      password: "secret123",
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

    await localDb.setUserSetting(
      user.id,
      "ai-run-log-v1",
      JSON.stringify([
        {
          id: "run_stale_preview",
          feature: "inbox-preview",
          status: "preview_ready",
          createdAt: "2026-04-16T08:00:00.000Z",
          updatedAt: "2026-04-16T08:00:00.000Z",
          confirmedAt: null,
          undoneAt: null,
          inputText: "生成一条旧审批草稿",
          summary: "生成一条旧审批草稿",
          warnings: [],
          followUpQuestions: [],
          artifacts: [],
          operations: [],
          appliedOperations: [],
          responseText: null,
          error: null,
          provider: {
            providerType: "openai-responses",
            providerLabel: "OpenAI",
            baseUrl: "https://api.openai.com/v1",
            model: "gpt-4o-mini",
          },
        },
      ])
    );

    await automation.saveAutomationRules(user.id, [
      {
        id: "rule_stale_approvals",
        label: "旧审批过多时提醒",
        enabled: true,
        feature: "alerts",
        scheduleType: "daily",
        time: "21:00",
        weekday: null,
        conditionType: "stale-ai-approvals-at-least",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-16T08:00:00.000Z",
        updatedAt: "2026-04-16T08:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
      {
        id: "rule_pomodoros_below",
        label: "番茄不足时提醒",
        enabled: true,
        feature: "alerts",
        scheduleType: "daily",
        time: "21:00",
        weekday: null,
        conditionType: "completed-pomodoros-below",
        conditionThreshold: 2,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-16T08:00:00.000Z",
        updatedAt: "2026-04-16T08:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
      {
        id: "rule_sleep_below",
        label: "睡眠偏低时提醒",
        enabled: true,
        feature: "alerts",
        scheduleType: "daily",
        time: "21:00",
        weekday: null,
        conditionType: "sleep-hours-below",
        conditionThreshold: 7,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-16T08:00:00.000Z",
        updatedAt: "2026-04-16T08:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
      {
        id: "rule_custom_records_below",
        label: "记录偏少时提醒",
        enabled: true,
        feature: "alerts",
        scheduleType: "daily",
        time: "21:00",
        weekday: null,
        conditionType: "custom-records-below",
        conditionThreshold: 2,
        conditionWindow: "week",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-16T08:00:00.000Z",
        updatedAt: "2026-04-16T08:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
    ]);

    await localDb.addPomodoroSession({
      userId: user.id,
      date: "2026-04-16",
      startTime: "09:00:00",
      duration: 25,
      category: "algorithm",
      taskNote: "条件测试番茄",
      completed: true,
    });

    await localDb.addSleepRecord({
      userId: user.id,
      date: "2026-04-16",
      bedTime: "01:00",
      wakeTime: "07:00",
      napMinutes: 0,
      quality: 3,
    });

    await localDb.addCustomRecord({
      userId: user.id,
      date: "2026-04-15",
      recordType: "note",
      title: "本周唯一自定义记录",
      value: null,
      unit: null,
      tags: ["project"],
      notes: "用于 custom-records-below 条件测试",
    });

    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-16T21:05:00.000Z")
    );

    const jobs = await automation.listAutomationJobs(user.id);
    expect(jobs).toHaveLength(4);
    expect(jobs.every(job => job.status === "completed")).toBe(true);

    const evaluations = await automation.listAutomationEvaluations(user.id);
    expect(
      evaluations
        .filter(item => item.eventKey === "daily:2026-04-16")
        .map(item => item.ruleId)
        .sort()
    ).toEqual([
      "rule_custom_records_below",
      "rule_pomodoros_below",
      "rule_sleep_below",
      "rule_stale_approvals",
    ]);
    expect(
      evaluations
        .filter(item => item.eventKey === "daily:2026-04-16")
        .every(item => item.outcome === "enqueued")
    ).toBe(true);
  }, 120000);

  it("applies completed-pomodoros-below week windows as a rolling seven-day range", async () => {
    const automation = await automationPromise;
    const localDb = await localDbPromise;
    const ai = await aiPromise;

    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              output_text: "七天窗口番茄条件命中，已生成提醒。",
            }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }
          )
      )
    );

    const { user } = await localDb.registerLocalAuthUser({
      username: "automation_pomodoro_week_window",
      name: "Automation Pomodoro Week Window",
      password: "secret123",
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
        id: "rule_pomodoros_week_inclusive",
        label: "七天边界内番茄计数",
        enabled: true,
        feature: "alerts",
        scheduleType: "daily",
        time: "21:00",
        weekday: null,
        conditionType: "completed-pomodoros-below",
        conditionThreshold: 2,
        conditionWindow: "week",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-16T08:00:00.000Z",
        updatedAt: "2026-04-16T08:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
      {
        id: "rule_pomodoros_week_exclusive",
        label: "七天窗口排除更早番茄",
        enabled: true,
        feature: "alerts",
        scheduleType: "daily",
        time: "21:00",
        weekday: null,
        conditionType: "completed-pomodoros-below",
        conditionThreshold: 3,
        conditionWindow: "week",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-16T08:00:00.000Z",
        updatedAt: "2026-04-16T08:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
    ]);

    await localDb.addPomodoroSession({
      userId: user.id,
      date: "2026-04-16",
      startTime: "09:00:00",
      duration: 25,
      category: "algorithm",
      taskNote: "窗口内当天番茄",
      completed: true,
    });
    await localDb.addPomodoroSession({
      userId: user.id,
      date: "2026-04-10",
      startTime: "10:00:00",
      duration: 25,
      category: "algorithm",
      taskNote: "窗口内第六天番茄",
      completed: true,
    });
    await localDb.addPomodoroSession({
      userId: user.id,
      date: "2026-04-09",
      startTime: "11:00:00",
      duration: 25,
      category: "algorithm",
      taskNote: "窗口外更早番茄",
      completed: true,
    });

    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-16T21:05:00.000Z")
    );

    const jobs = await automation.listAutomationJobs(user.id);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({
      ruleId: "rule_pomodoros_week_exclusive",
      status: "completed",
      triggerKey: "daily:2026-04-16",
    });

    const evaluations = await automation.listAutomationEvaluations(user.id);
    expect(evaluations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ruleId: "rule_pomodoros_week_inclusive",
          outcome: "skipped-condition-failed",
          reasonCode: "condition-not-met",
          eventKey: "daily:2026-04-16",
        }),
        expect.objectContaining({
          ruleId: "rule_pomodoros_week_exclusive",
          outcome: "enqueued",
          reasonCode: null,
          eventKey: "daily:2026-04-16",
        }),
      ])
    );
  }, 120000);

  it("supports memory-tag conditions based on active memory cards", async () => {
    const ai = await aiPromise;
    const automation = await automationPromise;
    const localDb = await localDbPromise;

    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({ output_text: "基于记忆标签生成提醒" }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }
          )
      )
    );

    const { user } = await localDb.registerLocalAuthUser({
      username: "automation_memory_tag",
      name: "Automation Memory Tag",
      password: "secret123",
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
        id: "rule_memory_tag",
        label: "存在睡眠记忆时提醒",
        enabled: true,
        feature: "alerts",
        scheduleType: "daily",
        time: "21:00",
        weekday: null,
        conditionType: "memory-tag-present",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "sleep",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-13T20:00:00.000Z",
        updatedAt: "2026-04-13T20:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
    ]);

    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-13T21:05:00.000Z")
    );
    expect(await automation.listAutomationJobs(user.id)).toHaveLength(0);

    await localDb.setUserSetting(
      user.id,
      "ai-assistant-assets-v1",
      JSON.stringify({
        memoryCards: [
          {
            id: "memory_sleep_1",
            title: "睡眠恢复记忆",
            summary: "最近需要持续关注睡眠恢复节奏",
            content: "sleep memory",
            tags: ["sleep", "insight"],
            sourceFeature: "review",
            sourceRunId: "run_memory_sleep_1",
            sourceRecordId: null,
            createdAt: "2026-04-13T20:30:00.000Z",
            updatedAt: "2026-04-13T20:30:00.000Z",
            pinned: false,
            archived: false,
          },
        ],
      })
    );

    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-13T21:10:00.000Z")
    );

    const jobs = await automation.listAutomationJobs(user.id);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]?.status).toBe("completed");

    const runs = await ai.listAiRuns(user.id);
    expect(runs.some(run => run.feature === "alerts")).toBe(true);
  }, 120000);

  it("supports pinned-memory-tag conditions only for pinned active cards", async () => {
    const ai = await aiPromise;
    const automation = await automationPromise;
    const localDb = await localDbPromise;

    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({ output_text: "基于置顶记忆生成工作流" }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }
          )
      )
    );

    const { user } = await localDb.registerLocalAuthUser({
      username: "automation_pinned_memory_tag",
      name: "Automation Pinned Memory Tag",
      password: "secret123",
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
        id: "rule_pinned_memory_tag",
        label: "存在置顶 workflow 记忆时提醒",
        enabled: true,
        feature: "alerts",
        scheduleType: "daily",
        time: "21:00",
        weekday: null,
        conditionType: "pinned-memory-tag-present",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "workflow",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-13T20:00:00.000Z",
        updatedAt: "2026-04-13T20:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
    ]);

    await localDb.setUserSetting(
      user.id,
      "ai-assistant-assets-v1",
      JSON.stringify({
        memoryCards: [
          {
            id: "memory_workflow_1",
            title: "工作流记忆",
            summary: "保持恢复型工作流节奏",
            content: "workflow memory",
            tags: ["workflow"],
            sourceFeature: "workflow",
            sourceRunId: "run_memory_workflow_1",
            sourceRecordId: null,
            createdAt: "2026-04-13T20:30:00.000Z",
            updatedAt: "2026-04-13T20:30:00.000Z",
            pinned: false,
            archived: false,
          },
        ],
      })
    );

    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-13T21:05:00.000Z")
    );
    expect(await automation.listAutomationJobs(user.id)).toHaveLength(0);

    await localDb.setUserSetting(
      user.id,
      "ai-assistant-assets-v1",
      JSON.stringify({
        memoryCards: [
          {
            id: "memory_workflow_1",
            title: "工作流记忆",
            summary: "保持恢复型工作流节奏",
            content: "workflow memory",
            tags: ["workflow"],
            sourceFeature: "workflow",
            sourceRunId: "run_memory_workflow_1",
            sourceRecordId: null,
            createdAt: "2026-04-13T20:30:00.000Z",
            updatedAt: "2026-04-13T20:40:00.000Z",
            pinned: true,
            archived: false,
          },
        ],
      })
    );

    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-13T21:10:00.000Z")
    );

    const jobs = await automation.listAutomationJobs(user.id);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]?.status).toBe("completed");
  }, 120000);

  it("records exact skipped-condition-failed details for pinned memory tag conditions", async () => {
    const automation = await automationPromise;
    const localDb = await localDbPromise;

    const { user } = await localDb.registerLocalAuthUser({
      username: "automation_pinned_memory_details",
      name: "Automation Pinned Memory Details",
      password: "secret123",
    });

    await automation.saveAutomationRules(user.id, [
      {
        id: "rule_pinned_memory_tag_details",
        label: "置顶 workflow 记忆缺失时提醒",
        enabled: true,
        feature: "alerts",
        scheduleType: "daily",
        time: "21:00",
        weekday: null,
        conditionType: "pinned-memory-tag-present",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "workflow",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-17T20:00:00.000Z",
        updatedAt: "2026-04-17T20:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
    ]);

    await localDb.setUserSetting(
      user.id,
      "ai-assistant-assets-v1",
      JSON.stringify({
        memoryCards: [
          {
            id: "memory_unpinned_workflow_tag",
            title: "未置顶 workflow 记忆",
            summary: "同标签但未置顶，不应满足条件",
            content: "workflow memory",
            tags: ["workflow"],
            sourceFeature: "workflow",
            sourceRunId: "run_unpinned_workflow_tag",
            sourceRecordId: null,
            createdAt: "2026-04-17T20:10:00.000Z",
            updatedAt: "2026-04-17T20:10:00.000Z",
            pinned: false,
            archived: false,
          },
        ],
      })
    );

    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-17T21:05:00.000Z")
    );

    expect(await automation.listAutomationJobs(user.id)).toEqual([]);

    const evaluations = await automation.listAutomationEvaluations(user.id);
    expect(evaluations).toHaveLength(1);
    expect(evaluations[0]).toMatchObject({
      ruleId: "rule_pinned_memory_tag_details",
      outcome: "skipped-condition-failed",
      reasonCode: "condition-not-met",
      eventKey: "daily:2026-04-17",
      summary: "条件未满足：pinned-memory-tag-present",
    });
    expect(evaluations[0]?.details).toEqual({
      conditionType: "pinned-memory-tag-present",
      conditionThreshold: 1,
      conditionWindow: "today",
      conditionTag: "workflow",
    });
  });

  it("preserves server-managed fields when saving an existing rule", async () => {
    const automation = await automationPromise;
    const localDb = await localDbPromise;

    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-04-14T09:00:00.000Z"));

    const { user } = await localDb.registerLocalAuthUser({
      username: "automation_save_merge",
      name: "Automation Save Merge",
      password: "secret123",
    });

    await localDb.setUserSetting(
      user.id,
      "automation-rules-v1",
      JSON.stringify([
        {
          id: "rule_existing",
          label: "旧规则",
          enabled: true,
          feature: "planning",
          scheduleType: "weekly",
          time: "20:45",
          weekday: 1,
          conditionType: "none",
          conditionThreshold: 1,
          conditionWindow: "today",
          conditionTag: "",
          reviewPeriod: "week",
          focus: "",
          planHorizon: "week",
          planGoal: "旧目标",
          workflowPeriod: "week",
          workflowHorizon: "week",
          workflowObjective: "",
          createdAt: "2026-04-12T08:00:00.000Z",
          updatedAt: "2026-04-13T08:00:00.000Z",
          lastTriggeredAt: "2026-04-13T20:45:00.000Z",
          lastCompletedAt: "2026-04-13T20:46:00.000Z",
        },
      ])
    );

    const saved = await automation.saveAutomationRules(user.id, [
      {
        id: "rule_existing",
        label: "新规则标题",
        enabled: false,
        feature: "planning",
        scheduleType: "weekly",
        time: "21:15",
        weekday: 2,
        conditionType: "none",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "month",
        focus: "新的 focus",
        planHorizon: "day",
        planGoal: "新的目标",
        workflowPeriod: "month",
        workflowHorizon: "day",
        workflowObjective: "",
        createdAt: "2099-01-01T00:00:00.000Z",
        updatedAt: "2099-01-01T00:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
    ]);

    expect(saved).toEqual([
      expect.objectContaining({
        id: "rule_existing",
        label: "新规则标题",
        enabled: false,
        time: "21:15",
        weekday: 2,
        reviewPeriod: "month",
        focus: "新的 focus",
        planHorizon: "day",
        planGoal: "新的目标",
        workflowPeriod: "month",
        workflowHorizon: "day",
        createdAt: "2026-04-12T08:00:00.000Z",
        updatedAt: "2026-04-14T09:00:00.000Z",
        lastTriggeredAt: "2026-04-13T20:45:00.000Z",
        lastCompletedAt: "2026-04-13T20:46:00.000Z",
      }),
    ]);
  });

  it("records skipped-disabled evaluations once per schedule slot", async () => {
    const automation = await automationPromise;
    const localDb = await localDbPromise;

    const { user } = await localDb.registerLocalAuthUser({
      username: "automation_disabled_eval",
      name: "Automation Disabled Eval",
      password: "secret123",
    });

    await automation.saveAutomationRules(user.id, [
      {
        id: "rule_disabled_alerts",
        label: "停用提醒规则",
        enabled: false,
        feature: "alerts",
        scheduleType: "daily",
        time: "21:00",
        weekday: null,
        conditionType: "none",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-13T20:00:00.000Z",
        updatedAt: "2026-04-13T20:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
    ]);

    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-13T21:05:00.000Z")
    );
    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-13T21:25:00.000Z")
    );

    expect(await automation.listAutomationJobs(user.id)).toHaveLength(0);
    expect(await automation.listAutomationEvaluations(user.id)).toEqual([
      expect.objectContaining({
        ruleId: "rule_disabled_alerts",
        outcome: "skipped-disabled",
        reasonCode: "rule-disabled",
        eventKey: "daily:2026-04-13",
      }),
    ]);
  });

  it("keeps skipped-disabled and enqueued evaluations for the same daily slot after re-enabling", async () => {
    const ai = await aiPromise;
    const automation = await automationPromise;
    const localDb = await localDbPromise;

    const { user } = await localDb.registerLocalAuthUser({
      username: "automation_disabled_then_enabled",
      name: "Automation Disabled Then Enabled",
      password: "secret123",
    });

    await automation.saveAutomationRules(user.id, [
      {
        id: "rule_disabled_then_enabled",
        label: "先停用后启用提醒",
        enabled: false,
        feature: "alerts",
        scheduleType: "daily",
        time: "21:00",
        weekday: null,
        conditionType: "none",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-15T20:00:00.000Z",
        updatedAt: "2026-04-15T20:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
    ]);

    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-15T21:05:00.000Z")
    );

    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ output_text: "启用后正常执行提醒" }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          })
      )
    );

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
        id: "rule_disabled_then_enabled",
        label: "先停用后启用提醒",
        enabled: true,
        feature: "alerts",
        scheduleType: "daily",
        time: "21:00",
        weekday: null,
        conditionType: "none",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-15T20:00:00.000Z",
        updatedAt: "2026-04-15T20:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: null,
      },
    ]);

    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-15T21:20:00.000Z")
    );

    const jobs = await automation.listAutomationJobs(user.id);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({
      ruleId: "rule_disabled_then_enabled",
      triggerSource: "schedule",
      triggerKey: "daily:2026-04-15",
      scheduledFor: "2026-04-15T21:00:00.000Z",
      status: "completed",
    });

    const slotEvaluations = (await automation.listAutomationEvaluations(user.id))
      .filter(
        item =>
          item.ruleId === "rule_disabled_then_enabled" &&
          item.eventKey === "daily:2026-04-15"
      );

    expect(slotEvaluations).toHaveLength(2);
    expect(slotEvaluations.map(item => item.outcome)).toEqual([
      "enqueued",
      "skipped-disabled",
    ]);
    expect(slotEvaluations.map(item => item.triggerSource)).toEqual([
      "schedule",
      "schedule",
    ]);
    expect(slotEvaluations.map(item => item.scheduledFor)).toEqual([
      "2026-04-15T21:00:00.000Z",
      "2026-04-15T21:00:00.000Z",
    ]);
    expect(slotEvaluations[0]).toMatchObject({
      reasonCode: null,
      details: {},
      summary: "已加入执行队列",
    });
    expect(slotEvaluations[1]).toMatchObject({
      reasonCode: "rule-disabled",
      details: {},
      summary: "规则已停用，因此本次调度未创建任务",
    });
  }, 120000);

  it("records skipped-duplicate evaluations once when a schedule slot is already occupied", async () => {
    const automation = await automationPromise;
    const localDb = await localDbPromise;

    const { user } = await localDb.registerLocalAuthUser({
      username: "automation_duplicate_eval",
      name: "Automation Duplicate Eval",
      password: "secret123",
    });

    await automation.saveAutomationRules(user.id, [
      {
        id: "rule_duplicate_slot",
        label: "重复槽位提醒",
        enabled: true,
        feature: "alerts",
        scheduleType: "daily",
        time: "21:00",
        weekday: null,
        conditionType: "none",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: "2026-04-14T20:00:00.000Z",
        updatedAt: "2026-04-14T20:00:00.000Z",
        lastTriggeredAt: null,
        lastCompletedAt: "2026-04-13T21:02:00.000Z",
      },
    ]);

    await localDb.setUserSetting(
      user.id,
      "automation-jobs-v1",
      JSON.stringify([
        {
          id: "job_existing_slot",
          ruleId: "rule_duplicate_slot",
          label: "重复槽位提醒",
          feature: "alerts",
          triggerSource: "schedule",
          triggerKey: "daily:2026-04-14",
          scheduledFor: "2026-04-14T21:00:00.000Z",
          status: "completed",
          createdAt: "2026-04-14T21:00:00.000Z",
          updatedAt: "2026-04-14T21:02:00.000Z",
          startedAt: "2026-04-14T21:00:10.000Z",
          completedAt: "2026-04-14T21:02:00.000Z",
          error: null,
          runId: "run_existing_slot",
          resultSummary: "上一轮已完成",
        },
      ])
    );

    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-14T21:05:00.000Z")
    );
    await automation.processAutomationForUser(
      user.id,
      new Date("2026-04-14T21:20:00.000Z")
    );

    expect(await automation.listAutomationJobs(user.id)).toHaveLength(1);
    expect(await automation.listAutomationEvaluations(user.id)).toEqual([
      expect.objectContaining({
        ruleId: "rule_duplicate_slot",
        outcome: "skipped-duplicate",
        reasonCode: "duplicate-trigger",
        eventKey: "daily:2026-04-14",
      }),
    ]);
  });

  it("rejects invalid automation rule save payloads", async () => {
    const automation = await automationPromise;
    const localDb = await localDbPromise;

    const { user } = await localDb.registerLocalAuthUser({
      username: "automation_invalid_payload",
      name: "Automation Invalid Payload",
      password: "secret123",
    });

    const baseRule = {
      id: "rule_invalid_base",
      label: "无效规则",
      enabled: true,
      feature: "alerts" as const,
      scheduleType: "daily" as const,
      time: "21:00",
      weekday: null,
      conditionType: "none" as const,
      conditionThreshold: 1,
      conditionWindow: "today" as const,
      conditionTag: "",
      reviewPeriod: "week" as const,
      focus: "",
      planHorizon: "week" as const,
      planGoal: "",
      workflowPeriod: "week" as const,
      workflowHorizon: "week" as const,
      workflowObjective: "",
      createdAt: "2026-04-13T20:00:00.000Z",
      updatedAt: "2026-04-13T20:00:00.000Z",
      lastTriggeredAt: null,
      lastCompletedAt: null,
    };

    await expect(
      automation.saveAutomationRules(user.id, [
        {
          ...baseRule,
          id: "rule_invalid_time",
          time: "25:99",
        },
      ])
    ).rejects.toThrow();

    await expect(
      automation.saveAutomationRules(user.id, [
        {
          ...baseRule,
          id: "rule_invalid_weekly",
          scheduleType: "weekly",
          weekday: null,
        },
      ])
    ).rejects.toThrow();

    await expect(
      automation.saveAutomationRules(user.id, [
        {
          ...baseRule,
          id: "rule_invalid_project_feature",
          sourceKind: "project",
          sourceRecordId: 21,
          sourceRuleKind: "planning",
          feature: "alerts",
        },
      ])
    ).rejects.toThrow();

    await expect(
      automation.saveAutomationRules(user.id, [
        {
          ...baseRule,
          id: "rule_invalid_project_kind_mismatch",
          sourceKind: "project",
          sourceRecordId: 21,
          sourceRuleKind: "workflow",
          feature: "planning",
        },
      ])
    ).rejects.toThrow();

    await expect(
      automation.saveAutomationRules(user.id, [
        {
          ...baseRule,
          id: "rule_duplicate",
        },
        {
          ...baseRule,
          id: "rule_duplicate",
          label: "重复规则",
        },
      ])
    ).rejects.toThrow();
  });
});
