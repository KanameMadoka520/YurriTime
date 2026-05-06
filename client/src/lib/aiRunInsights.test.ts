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
    expect(insights.issueClusters.map(cluster => cluster.label)).toEqual([
      "空响应",
      "审批警告",
    ]);
  });

  it("clusters repeated AI run errors and warnings into actionable groups", () => {
    const insights = buildAiRunLogInsights([
      createRun({
        id: "run_timeout_1",
        status: "failed",
        error: "供应商超时，请稍后重试",
        updatedAt: "2026-05-01T12:00:00.000Z",
      }),
      createRun({
        id: "run_timeout_2",
        status: "failed",
        feature: "planning",
        error: "Request timeout after 30s",
        updatedAt: "2026-05-01T12:10:00.000Z",
      }),
      createRun({
        id: "run_json",
        status: "failed",
        error: "模型 JSON 解析失败",
        updatedAt: "2026-05-01T12:20:00.000Z",
      }),
      createRun({
        id: "run_warning",
        status: "preview_ready",
        warnings: ["请确认写入范围"],
        updatedAt: "2026-05-01T12:30:00.000Z",
      }),
    ]);

    expect(insights.issueClusters[0]).toMatchObject({
      key: "provider-timeout",
      label: "供应商超时",
      primaryAction: "open-run",
      primaryActionLabel: "打开运行",
      primaryRunId: "run_timeout_2",
      count: 2,
      failedCount: 2,
      warningCount: 0,
      sampleRunIds: ["run_timeout_2", "run_timeout_1"],
    });
    expect(insights.issueClusters.map(cluster => cluster.label)).toEqual([
      "供应商超时",
      "JSON 解析失败",
      "审批警告",
    ]);
    expect(insights.issueClusters[0]?.features).toEqual(["AI 规划", "AI 复盘"]);
    expect(insights.issueClusters[2]).toMatchObject({
      key: "approval-warning",
      primaryAction: "open-preview",
      primaryActionLabel: "打开预览",
      primaryRunId: "run_warning",
    });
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
    expect(markdown).toContain("## 问题簇");
    expect(markdown).toContain("供应商超时 1 次");
    expect(markdown).toContain("run_failed");
    expect(csv.split("\n")[0]).toBe("metric,value");
    expect(csv).toContain("failedCount,1");
    expect(csv).toContain("issueClusterCount,1");
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("autoRun")).toBe("1");
    expect(href.searchParams.get("draftText")).toContain("供应商");
    expect(href.searchParams.get("draftText")).toContain("问题簇");
  });
});
