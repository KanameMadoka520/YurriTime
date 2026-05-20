import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

const tempDir = fs.mkdtempSync(
  path.join(os.tmpdir(), "yurri-ai-learning-plan-")
);
process.env.LOCAL_SERVER_DATA_FILE = path.join(tempDir, "local-server-data.json");

const aiPromise = import("./ai");
const localDbPromise = import("./localDb");
const automationPromise = import("./automation");

function addUtcDays(dateKey: string, days: number) {
  const parsed = new Date(`${dateKey}T00:00:00.000Z`);
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

describe("ai learning plan center", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  afterAll(() => {
    delete process.env.LOCAL_SERVER_DATA_FILE;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("supports structured generate -> approve -> activate -> replay -> undo lifecycle", async () => {
    const ai = await aiPromise;
    const localDb = await localDbPromise;
    const automation = await automationPromise;

    const { user } = await localDb.registerLocalAuthUser({
      username: "learning-center",
      name: "Learning Center",
      password: "secret123",
    });

    await ai.saveAiConfig(user.id, {
      enabled: true,
      providerLabel: "LM Studio",
      baseUrl: "http://127.0.0.1:1234/v1",
      model: "local-model",
      temperature: 0.1,
    });

    const today = new Date().toISOString().slice(0, 10);
    const endOfWeek = addUtcDays(today, 6);

    let callIndex = 0;
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      callIndex += 1;
      const body = JSON.parse(String(init?.body ?? "{}"));
      expect(body.messages[0].content).toContain("只能输出合法 JSON");

      if (callIndex === 1) {
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    review: {
                      summary: "最近一周学习有连续性，但晚间效率波动较大。",
                      wins: ["连续记录了学习与睡眠数据"],
                      gaps: ["深度工作时间主要集中在晚上"],
                      signals: [
                        {
                          metric: "pomodoro",
                          detail: "晚间学习更容易中断",
                        },
                      ],
                    },
                    plan: {
                      title: "下一周恢复型学习计划",
                      objective: "稳定下一周的学习节奏并提升白天高质量专注",
                      summary: "优先把高强度学习块前移到白天，并留出复盘槽位。",
                      horizon: "week",
                      reviewWindow: "week",
                      window: {
                        startDate: today,
                        endDate: endOfWeek,
                        timezone: "Etc/UTC",
                      },
                      assumptions: ["白天至少能保证 90 分钟完整专注时段"],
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
                          objective: "用高精力时段处理算法训练",
                          mode: "practice",
                          plannedDate: today,
                          plannedMinutes: 90,
                          successSignal: "完成至少 2 题并记录错因",
                          dependencies: [],
                          evidenceRecordTypes: ["problem", "custom-record"],
                          notes: "",
                        },
                        {
                          id: "step-2",
                          title: "周中复盘",
                          objective: "检查节奏是否偏移",
                          mode: "review",
                          plannedDate: addUtcDays(today, 2),
                          plannedMinutes: 45,
                          successSignal: "输出 1 条节奏修正结论",
                          dependencies: ["step-1"],
                          evidenceRecordTypes: ["custom-record"],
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
                        title: "晚间高强度学习回流",
                        severity: "high",
                        summary: "如果上午学习块被打断，任务可能重新堆到晚上。",
                        triggerSignal: "连续两天上午没有完成 step-1",
                        mitigation: "预留中午补位时段，并在晚上只保留轻量复盘。",
                        ownerRole: "risk-assessor",
                        relatedStepIds: ["step-1", "step-2"],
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
                      title: "上午专注优先于晚间补救",
                      kind: "insight",
                      status: "accepted",
                      summary: "把高强度任务放在上午更容易稳定完成。",
                      detail:
                        "最近一周的波动主要来自晚间补救式学习，下轮计划应优先保证上午深度工作。",
                      tags: ["focus", "schedule"],
                      evidence: [
                        {
                          label: "review-signal",
                          detail: "晚间学习更容易中断",
                        },
                      ],
                      confidence: 82,
                      suggestedAction: "后续计划默认上午安排高强度训练块。",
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
    });
    vi.stubGlobal("fetch", fetchMock);

    const generated = await ai.generateLearningPlanDraft(user.id, {
      objective: "稳定下一周的学习节奏并提升白天高质量专注",
      horizon: "week",
      reviewWindow: "week",
      idempotencyKey: "learning-generate-1",
    });

    expect(generated.draft.state).toBe("validated");
    expect(generated.risks).toHaveLength(1);
    expect(generated.memoryAssets).toHaveLength(1);
    expect(generated.agentEnvelopes).toHaveLength(3);
    expect(generated.automationRecommendations.length).toBeGreaterThan(0);
    expect(callIndex).toBe(3);

    const generatedState = await ai.getLearningCenterState(user.id);
    const riskGovernanceAction = generatedState.governanceActions.find(
      action => action.type === "review-risk"
    );
    expect(riskGovernanceAction?.status).toBe("pending");

    const resolvedRiskAction = await ai.resolveLearningGovernanceAction(user.id, {
      actionId: riskGovernanceAction!.id,
      outcome: "approved",
      idempotencyKey: "learning-resolve-risk-1",
    });
    expect(resolvedRiskAction.governanceAction.status).toBe("approved");

    const generatedAgain = await ai.generateLearningPlanDraft(user.id, {
      objective: "稳定下一周的学习节奏并提升白天高质量专注",
      horizon: "week",
      reviewWindow: "week",
      idempotencyKey: "learning-generate-1",
    });
    expect(generatedAgain.draft.id).toBe(generated.draft.id);
    expect(callIndex).toBe(3);

    const approved = await ai.approveLearningPlanDraft(user.id, {
      draftId: generated.draft.id,
      idempotencyKey: "learning-approve-1",
    });
    expect(approved.draft.state).toBe("approved");
    expect(approved.governanceAction.status).toBe("approved");

    const activated = await ai.activateLearningPlanDraft(user.id, {
      draftId: generated.draft.id,
      idempotencyKey: "learning-activate-1",
    });
    expect(activated.draft.state).toBe("executed");
    expect(activated.plan.status).toBe("active");

    const firstRecommendation = (
      await ai.getLearningCenterState(user.id)
    ).automationRecommendations[0];
    expect(firstRecommendation?.planId).toBe(activated.plan.id);

    const appliedRecommendation = await ai.applyLearningAutomationRecommendation(
      user.id,
      {
        recommendationId: firstRecommendation!.id,
        idempotencyKey: "learning-apply-automation-1",
      }
    );
    expect(appliedRecommendation.recommendation.status).toBe("applied");
    expect(appliedRecommendation.automationRuleId).toBeTruthy();

    const automationRulesAfterApply = await automation.listAutomationRules(user.id);
    expect(
      automationRulesAfterApply.find(
        rule => rule.id === appliedRecommendation.automationRuleId
      )
    ).toBeTruthy();

    const undoneRecommendation = await ai.undoLearningAutomationRecommendation(
      user.id,
      {
        recommendationId: firstRecommendation!.id,
        idempotencyKey: "learning-undo-automation-1",
      }
    );
    expect(undoneRecommendation.recommendation.status).toBe("approved");

    const automationRulesAfterUndo = await automation.listAutomationRules(user.id);
    expect(
      automationRulesAfterUndo.find(
        rule => rule.id === undoneRecommendation.removedRuleId
      )
    ).toBeFalsy();

    const replayed = await ai.replayLearningPlanDraft(user.id, {
      draftId: generated.draft.id,
      idempotencyKey: "learning-replay-1",
    });
    expect(replayed.sourceDraftId).toBe(generated.draft.id);
    expect(replayed.draft.state).toBe("replayed");

    const undone = await ai.undoLearningPlanActivation(user.id, {
      planId: activated.plan.id,
      idempotencyKey: "learning-undo-1",
    });
    expect(undone.plan.status).toBe("rolled_back");
    expect(undone.restoredPlanId).toBeNull();

    const centerState = await ai.getLearningCenterState(user.id);
    expect(centerState.activePlanId).toBeNull();
    expect(centerState.latestDraftId).toBe(replayed.draft.id);
    expect(
      centerState.automationRecommendations.find(
        recommendation => recommendation.id === firstRecommendation!.id
      )?.status
    ).toBe("approved");
    expect(centerState.drafts.find(draft => draft.id === generated.draft.id)?.state).toBe(
      "undone"
    );
    expect(centerState.auditLog.map(event => event.type)).toEqual(
      expect.arrayContaining([
        "draft-created",
        "draft-approved",
        "plan-activated",
        "draft-replayed",
        "plan-undone",
      ])
    );
  }, 120000);
});
