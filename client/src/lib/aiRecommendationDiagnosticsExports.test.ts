import { describe, expect, it } from "vitest";
import {
  buildAiPlaybookRecommendationDiagnosticsAiHref,
  formatAiPlaybookRecommendationDiagnosticsCsv,
  formatAiPlaybookRecommendationDiagnosticsMarkdown,
} from "./aiRecommendationDiagnosticsExports";

const rows = [
  {
    actionId: "quick-ai-file",
    label: "打开文件智能",
    href: "/ai?action=file-analysis&autoRun=1",
    reason: "最近文件可先做摘要。",
    details: ["文件：latest-brief.pdf", "适合先提炼行动项。"],
    status: "visible" as const,
    statusLabel: "展示中",
    baseScore: 90,
    scoreBreakdown: [
      {
        label: "最新文件摘要",
        score: 90,
        signalType: "context" as const,
        weightLabel: "主信号 100%",
        sourceId: "latest-file",
        sourceLabel: "最新文件",
      },
    ],
    feedbackPenalty: 12,
    finalScore: 78,
    rank: 2,
    visibleRank: 1,
    selectionNote: "总推荐第 2 位，当前展示第 1 位。",
    feedbackLabel: "太频繁",
    feedbackCount: 1,
  },
  {
    actionId: "quick-ai-approvals",
    label: "打开待审批",
    href: "/ai?section=ai-approval-inbox",
    reason: "有待审批 AI 草稿。",
    details: [],
    status: "hidden" as const,
    statusLabel: "已隐藏",
    baseScore: 110,
    scoreBreakdown: [
      {
        label: "待审批草稿",
        score: 110,
        signalType: "context" as const,
        weightLabel: "主信号 100%",
        sourceId: "pending-approval",
        sourceLabel: "待审批草稿",
      },
    ],
    feedbackPenalty: 0,
    finalScore: 110,
    rank: 1,
    visibleRank: null,
    selectionNote: "总推荐第 1 位，但已临时隐藏到 2026-04-22T10:00:00.000Z。",
    dismissedUntil: "2026-04-22T10:00:00.000Z",
  },
] as const;

describe("aiRecommendationDiagnosticsExports", () => {
  it("formats recommendation diagnostics as markdown and csv", () => {
    const markdown = formatAiPlaybookRecommendationDiagnosticsMarkdown({
      rows,
      scopeLabel: "推荐调试 / 全部分组",
      generatedAt: "2026-05-11T09:00:00.000Z",
    });
    const csv = formatAiPlaybookRecommendationDiagnosticsCsv({
      rows,
      scopeLabel: "推荐调试 / 全部分组",
    });

    expect(markdown).toContain("# YurriTime AI 推荐诊断");
    expect(markdown).toContain("范围：推荐调试 / 全部分组");
    expect(markdown).toContain("打开文件智能");
    expect(markdown).toContain("分数组成：最新文件摘要 +90（最新文件/latest-file；主信号 100%）");
    expect(markdown).toContain("来源：最新文件（latest-file）");
    expect(markdown).toContain("反馈：太频繁 x1");
    expect(csv.split("\n")[0]).toContain(
      "action_id,label,status,status_label,rank,visible_rank,base_score,feedback_penalty,final_score"
    );
    expect(csv).toContain("latest-file");
    expect(csv).toContain("待审批草稿");
  });

  it("builds an AI analysis href with diagnostic context", () => {
    const href = new URL(
      buildAiPlaybookRecommendationDiagnosticsAiHref({
        rows,
        scopeLabel: "推荐调试 / 全部分组",
      }),
      "https://example.test"
    );

    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("autoRun")).toBe("1");
    expect(href.searchParams.get("draftText")).toContain("AI 推荐诊断");
    expect(href.searchParams.get("draftText")).toContain("打开待审批");
    expect(href.searchParams.get("draftText")).toContain("来源：最新文件");
    expect(href.searchParams.get("draftText")).toContain("分数组成：最新文件摘要 +90");
  });
});
