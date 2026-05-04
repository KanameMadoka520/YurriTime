import { describe, expect, it } from "vitest";
import type { AiRunRecord } from "@shared/ai";
import {
  buildAiRunLogInsights,
  buildAiRunLogInsightsReviewHref,
  formatAiRunLogInsightsCsv,
  formatAiRunLogInsightsMarkdown,
} from "./aiRunInsights";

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
    feature: "review",
    status: "completed",
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-01T09:10:00.000Z",
    confirmedAt: null,
    undoneAt: null,
    inputText: "复盘",
    summary: "复盘完成",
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

describe("aiRunInsights", () => {
  it("builds run log quality metrics and top breakdowns", () => {
    const insights = buildAiRunLogInsights(
      [
        createRun({
          id: "run_completed",
          status: "completed",
          feature: "review",
        }),
        createRun({
          id: "run_applied",
          status: "applied",
          feature: "planning",
        }),
        createRun({
          id: "run_failed",
          status: "failed",
          feature: "planning",
          error: "模型返回为空",
        }),
        createRun({
          id: "run_preview_stale",
          status: "preview_ready",
          feature: "workflow",
          warnings: ["请确认写入范围"],
          updatedAt: "2026-05-01T00:00:00.000Z",
        }),
      ],
      { now: "2026-05-02T12:00:00.000Z" }
    );

    expect(insights.totalCount).toBe(4);
    expect(insights.completedCount).toBe(1);
    expect(insights.appliedCount).toBe(1);
    expect(insights.failedCount).toBe(1);
    expect(insights.previewReadyCount).toBe(1);
    expect(insights.stalePreviewCount).toBe(1);
    expect(insights.successRate).toBe(0.5);
    expect(insights.topFeatures[0]).toMatchObject({
      label: "AI 规划",
      count: 2,
    });
    expect(insights.topFailureRuns.map(run => run.id)).toEqual([
      "run_failed",
      "run_preview_stale",
    ]);
  });

  it("formats insights and builds an approval-first AI review href", () => {
    const runs = [
      createRun({
        id: "run_failed",
        status: "failed",
        error: "供应商超时",
      }),
    ];
    const markdown = formatAiRunLogInsightsMarkdown({
      runs,
      scopeLabel: "失败记录",
      generatedAt: "2026-05-02T12:00:00.000Z",
      now: "2026-05-02T12:00:00.000Z",
    });
    const csv = formatAiRunLogInsightsCsv({
      runs,
      scopeLabel: "失败记录",
      now: "2026-05-02T12:00:00.000Z",
    });
    const href = new URL(
      buildAiRunLogInsightsReviewHref({
        runs,
        scopeLabel: "失败记录",
        now: "2026-05-02T12:00:00.000Z",
      }),
      "https://example.test"
    );

    expect(markdown).toContain("# YurriTime AI 运行洞察");
    expect(markdown).toContain("失败记录");
    expect(markdown).toContain("run_failed");
    expect(csv.split("\n")[0]).toBe("metric,value");
    expect(csv).toContain("failedCount,1");
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("autoRun")).toBe("1");
    expect(href.searchParams.get("draftText")).toContain("供应商");
  });
});
