import { describe, expect, it } from "vitest";
import {
  buildAiRunRecipeTitle,
  canReplayAiRun,
  parseAiRunReplayPlan,
  summarizeAiRunReplayPlan,
} from "./aiRunReplay";

describe("aiRunReplay", () => {
  it("parses inbox preview runs into reusable draft plans", () => {
    expect(
      parseAiRunReplayPlan({
        feature: "inbox-preview",
        inputText: "昨晚 1 点睡，今天做了 2 个番茄",
      })
    ).toEqual({
      feature: "inbox-preview",
      sectionId: "ai-natural-language-draft",
      draftText: "昨晚 1 点睡，今天做了 2 个番茄",
    });
  });

  it("parses workflow runs with period and horizon", () => {
    expect(
      parseAiRunReplayPlan({
        feature: "workflow",
        inputText: "week:day:根据最近状态生成恢复型安排",
      })
    ).toEqual({
      feature: "workflow",
      sectionId: "ai-alerts-workflow",
      workflowPeriod: "week",
      workflowHorizon: "day",
      workflowObjective: "根据最近状态生成恢复型安排",
    });
  });

  it("parses file query runs while preserving question text", () => {
    expect(
      parseAiRunReplayPlan({
        feature: "file-query",
        inputText: "file-query:12:这份 PDF 最值得转成什么记录？",
      })
    ).toEqual({
      feature: "file-query",
      sectionId: "ai-memory-file",
      fileId: 12,
      fileQuestion: "这份 PDF 最值得转成什么记录？",
    });
  });

  it("rejects file replay plans when the feature and input prefix diverge", () => {
    expect(
      parseAiRunReplayPlan({
        feature: "file-analysis",
        inputText: "file-query:12:prefix mismatch",
      })
    ).toBeNull();
  });

  it("rejects unsupported or malformed runs", () => {
    expect(
      parseAiRunReplayPlan({
        feature: "planning",
        inputText: "month-only",
      })
    ).toBeNull();
    expect(
      canReplayAiRun({
        feature: "config-test",
        inputText: "Connection test",
      })
    ).toBe(false);
  });

  it("builds concise recipe titles and summaries", () => {
    const title = buildAiRunRecipeTitle(
      "planning",
      "week:把算法训练恢复到每周 5 天，同时把睡眠拉回 7 小时以上",
      feature => feature
    );
    expect(title).toContain("planning");
    expect(
      summarizeAiRunReplayPlan({
        feature: "alerts",
        sectionId: "ai-alerts-workflow",
      })
    ).toBe("生成提醒");
  });
});
