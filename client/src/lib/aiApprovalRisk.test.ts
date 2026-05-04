import { describe, expect, it } from "vitest";
import type { AiRunRecord } from "@shared/ai";
import {
  evaluateAiApprovalRisk,
  formatAiApprovalRiskLevel,
  summarizeAiApprovalRisks,
} from "./aiApprovalRisk";

const provider: AiRunRecord["provider"] = {
  providerType: "openai-responses",
  providerLabel: "OpenAI",
  baseUrl: "https://api.openai.com/v1",
  model: "gpt-4.1-mini",
  configFingerprint: "test",
};

function createRun(overrides: Partial<AiRunRecord>): AiRunRecord {
  return {
    id: "run_default",
    feature: "planning",
    status: "preview_ready",
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-01T09:10:00.000Z",
    confirmedAt: null,
    undoneAt: null,
    inputText: "规划今天",
    summary: "生成待审批草稿。",
    warnings: [],
    followUpQuestions: [],
    artifacts: [],
    operations: [],
    appliedOperations: [],
    responseText: null,
    error: null,
    provider,
    ...overrides,
  };
}

describe("aiApprovalRisk", () => {
  it("classifies simple approval drafts as low risk", () => {
    const risk = evaluateAiApprovalRisk(
      createRun({
        feature: "review",
        operations: [
          {
            kind: "addCustomRecord",
            data: {
              date: "2026-05-01",
              recordType: "review",
              title: "周复盘",
              value: null,
              unit: "",
              tags: ["review"],
              notes: "记录复盘结论。",
            },
          },
        ],
      }),
      { now: new Date("2026-05-01T10:00:00.000Z") }
    );

    expect(risk.level).toBe("low");
    expect(risk.label).toBe("低风险");
    expect(risk.score).toBeLessThan(30);
  });

  it("classifies warning-heavy multi-operation drafts as high risk", () => {
    const risk = evaluateAiApprovalRisk(
      createRun({
        id: "run_high_risk",
        feature: "workflow",
        warnings: ["会批量新增记录", "请确认日期范围"],
        followUpQuestions: ["是否覆盖已有计划？"],
        operations: [
          {
            kind: "addCustomRecord",
            data: {
              date: "2026-05-01",
              recordType: "project",
              title: "批量恢复计划",
              value: null,
              unit: "",
              tags: ["project"],
              notes: "恢复计划。",
            },
          },
          {
            kind: "addScheduleBlock",
            data: {
              title: "复盘",
              category: "project",
              dayOfWeek: 1,
              startHour: 9,
              startMinute: 0,
              endHour: 10,
              endMinute: 0,
            },
          },
          {
            kind: "setDailyGoal",
            data: {
              date: "2026-05-01",
              targetProblems: 3,
            },
          },
        ],
      }),
      { now: new Date("2026-05-03T10:00:00.000Z") }
    );

    expect(risk.level).toBe("high");
    expect(risk.score).toBeGreaterThanOrEqual(60);
    expect(risk.reasons.map(reason => reason.code)).toEqual(
      expect.arrayContaining([
        "warnings",
        "follow-up-questions",
        "mixed-operation-kinds",
        "sensitive-text",
        "stale-preview",
      ])
    );
  });

  it("summarizes approval risks and sorts highest risk drafts first", () => {
    const summary = summarizeAiApprovalRisks(
      [
        createRun({
          id: "run_low",
          feature: "review",
          operations: [
            {
              kind: "addCustomRecord",
              data: {
                date: "2026-05-01",
                recordType: "review",
                title: "复盘",
                value: null,
                unit: "",
                tags: [],
                notes: "",
              },
            },
          ],
        }),
        createRun({
          id: "run_high",
          feature: "workflow",
          warnings: ["会批量覆盖已有计划", "需要人工确认"],
          followUpQuestions: ["是否覆盖已有计划？"],
          summary: "批量覆盖已有计划并同步日程。",
          operations: Array.from({ length: 6 }, (_, index) => ({
            kind: "addCustomRecord" as const,
            data: {
              date: "2026-05-01",
              recordType: "project",
              title: `批量项目记录 ${index + 1}`,
              value: null,
              unit: "",
              tags: [],
              notes: "",
            },
          })),
        }),
        createRun({
          id: "run_completed",
          status: "completed",
        }),
      ],
      { now: new Date("2026-05-01T10:00:00.000Z") }
    );

    expect(summary.total).toBe(2);
    expect(summary.high).toBe(1);
    expect(summary.low).toBe(1);
    expect(summary.highest[0]?.run.id).toBe("run_high");
    expect(formatAiApprovalRiskLevel("medium")).toBe("中风险");
  });
});
