import * as React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AiRecommendationDiagnosticsPanel } from "./AiRecommendationDiagnosticsPanel";

const DIAGNOSTIC_ROWS = [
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
    feedbackPenalty: 48,
    finalScore: 42,
    rank: 2,
    visibleRank: 1,
    selectionNote: "总推荐第 2 位，当前展示第 1 位。",
    feedbackLabel: "太频繁",
    feedbackCount: 2,
  },
  {
    actionId: "quick-ai-approvals",
    label: "打开待审批",
    href: "/ai?section=ai-approval-inbox",
    reason: "有待审批 AI 草稿。",
    details: ["待审批草稿：run_preview_1"],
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
  {
    actionId: "quick-ai-workflow",
    label: "恢复型工作流",
    href: "/ai?action=workflow&autoRun=1",
    reason: "未入选：当前提醒或工作流信号弱于已展示的推荐。",
    details: [],
    status: "not_selected" as const,
    statusLabel: "未入选",
    baseScore: 0,
    scoreBreakdown: [],
    feedbackPenalty: 0,
    finalScore: 0,
    rank: null,
    visibleRank: null,
    selectionNote: "未入选：当前提醒或工作流信号弱于已展示的推荐。",
  },
];

describe("AiRecommendationDiagnosticsPanel", () => {
  it("renders recommendation scores, feedback, and hidden state without launch controls", () => {
    render(<AiRecommendationDiagnosticsPanel rows={DIAGNOSTIC_ROWS} />);

    const panel = screen.getByTestId("ai-recommendation-diagnostics");
    expect(panel.textContent).toContain("推荐调试");
    expect(
      within(panel).getByTestId("ai-recommendation-diagnostics-status-summary")
        .textContent
    ).toContain("展示中 1 / 已隐藏 1 / 未入选 1");
    expect(
      within(panel).getByTestId("ai-recommendation-diagnostics-filter-summary")
        .textContent
    ).toContain("当前显示 3 / 共 3");
    expect(
      within(panel).getByTestId(
        "ai-recommendation-diagnostics-diagnostic-summary"
      ).textContent
    ).toContain("有 1 个推荐被临时隐藏");
    expect(
      within(panel).getByTestId(
        "ai-recommendation-diagnostics-diagnostic-summary"
      ).textContent
    ).toContain("展示均分");
    const visibleSection = within(panel).getByTestId(
      "ai-recommendation-diagnostics-section-visible"
    );
    const hiddenSection = within(panel).getByTestId(
      "ai-recommendation-diagnostics-section-hidden"
    );
    const notSelectedSection = within(panel).getByTestId(
      "ai-recommendation-diagnostics-section-not_selected"
    );
    expect(visibleSection.tagName).toBe("DETAILS");
    expect(hiddenSection.tagName).toBe("DETAILS");
    expect(notSelectedSection.tagName).toBe("DETAILS");
    expect(visibleSection.hasAttribute("open")).toBe(true);
    expect(hiddenSection.hasAttribute("open")).toBe(true);
    expect(notSelectedSection.hasAttribute("open")).toBe(true);
    expect(visibleSection.textContent).toContain("展示中");
    expect(hiddenSection.textContent).toContain("已隐藏");
    expect(notSelectedSection.textContent).toContain("未入选");

    const fileRow = within(panel).getByTestId(
      "ai-recommendation-diagnostics-quick-ai-file"
    );
    expect(fileRow.textContent).toContain("基础分：90");
    expect(fileRow.textContent).toContain(
      "入选解释：总推荐第 2 位，当前展示第 1 位。"
    );
    expect(fileRow.textContent).toContain("分数组成：最新文件摘要 +90");
    expect(fileRow.textContent).toContain(
      "信号权重：最新文件摘要：上下文 / 主信号 100%"
    );
    expect(fileRow.textContent).toContain("候选来源：最新文件摘要：最新文件");
    expect(fileRow.textContent).toContain("反馈降权：-48");
    expect(fileRow.textContent).toContain("最终分：42");
    expect(fileRow.textContent).toContain("反馈：太频繁 x2");
    expect(fileRow.textContent).toContain("文件：latest-brief.pdf");
    expect(fileRow.textContent).toContain("适合先提炼行动项");

    const hiddenRow = within(panel).getByTestId(
      "ai-recommendation-diagnostics-quick-ai-approvals"
    );
    expect(hiddenRow.textContent).toContain("已隐藏");
    expect(hiddenRow.textContent).toContain("隐藏到：2026-04-22T10:00:00.000Z");

    const notSelectedRow = within(panel).getByTestId(
      "ai-recommendation-diagnostics-quick-ai-workflow"
    );
    expect(notSelectedRow.textContent).toContain("未入选");
    expect(notSelectedRow.textContent).toContain("分数组成：无入选信号");
    expect(notSelectedRow.textContent).toContain(
      "当前提醒或工作流信号弱于已展示的推荐"
    );
    expect(within(panel).queryByRole("link")).toBeNull();
    expect(within(panel).queryByRole("button")).toBeNull();
  });

  it("filters diagnostic rows by candidate source metadata", () => {
    render(<AiRecommendationDiagnosticsPanel rows={DIAGNOSTIC_ROWS} />);

    const panel = screen.getByTestId("ai-recommendation-diagnostics");
    fireEvent.change(within(panel).getByLabelText("筛选推荐调试"), {
      target: { value: "待审批草稿" },
    });

    expect(
      within(panel).getByTestId("ai-recommendation-diagnostics-filter-summary")
        .textContent
    ).toContain("当前显示 1 / 共 3");
    expect(
      within(panel).getByTestId(
        "ai-recommendation-diagnostics-quick-ai-approvals"
      ).textContent
    ).toContain("候选来源：待审批草稿：待审批草稿");
    expect(
      within(panel).queryByTestId("ai-recommendation-diagnostics-quick-ai-file")
    ).toBeNull();
  });

  it("filters diagnostic rows by query and status without changing summary counts", () => {
    render(<AiRecommendationDiagnosticsPanel rows={DIAGNOSTIC_ROWS} />);

    const panel = screen.getByTestId("ai-recommendation-diagnostics");
    fireEvent.change(within(panel).getByLabelText("筛选推荐调试"), {
      target: { value: "workflow" },
    });

    expect(
      within(panel).getByTestId("ai-recommendation-diagnostics-filter-summary")
        .textContent
    ).toContain("当前显示 1 / 共 3");
    expect(
      within(panel).queryByTestId("ai-recommendation-diagnostics-quick-ai-file")
    ).toBeNull();
    expect(
      within(panel).queryByTestId(
        "ai-recommendation-diagnostics-quick-ai-approvals"
      )
    ).toBeNull();
    expect(
      within(panel).getByTestId(
        "ai-recommendation-diagnostics-quick-ai-workflow"
      ).textContent
    ).toContain("恢复型工作流");
    expect(
      within(panel).getByTestId("ai-recommendation-diagnostics-status-summary")
        .textContent
    ).toContain("展示中 1 / 已隐藏 1 / 未入选 1");

    fireEvent.change(within(panel).getByLabelText("推荐状态筛选"), {
      target: { value: "hidden" },
    });

    expect(
      within(panel).getByTestId("ai-recommendation-diagnostics-filter-summary")
        .textContent
    ).toContain("当前显示 0 / 共 3");
    expect(
      within(panel).getByTestId("ai-recommendation-diagnostics-empty-filter")
        .textContent
    ).toContain("没有匹配的推荐调试行");

    fireEvent.change(within(panel).getByLabelText("筛选推荐调试"), {
      target: { value: "" },
    });

    expect(
      within(panel).getByTestId("ai-recommendation-diagnostics-filter-summary")
        .textContent
    ).toContain("当前显示 1 / 共 3");
    expect(
      within(panel).getByTestId(
        "ai-recommendation-diagnostics-quick-ai-approvals"
      ).textContent
    ).toContain("已隐藏");
    expect(
      within(panel).queryByTestId(
        "ai-recommendation-diagnostics-section-visible"
      )
    ).toBeNull();
    expect(within(panel).queryByRole("link")).toBeNull();
    expect(within(panel).queryByRole("button")).toBeNull();
  });
});
