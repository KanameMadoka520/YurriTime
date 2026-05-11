import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AiRecommendationAnalysisPanel } from "./AiRecommendationAnalysisPanel";

describe("AiRecommendationAnalysisPanel", () => {
  it("renders section metadata, buttons, and links", () => {
    const onCopy = vi.fn();

    render(
      <AiRecommendationAnalysisPanel
        testId="unit-recommendation-analysis"
        title="推荐分析"
        description="统一展示推荐摘要和推荐诊断导出。"
        sections={[
          {
            testId: "unit-recommendation-summary",
            title: "推荐摘要",
            description: "导出当前推荐。",
            actions: [
              {
                kind: "button",
                label: "复制推荐摘要",
                variant: "outline",
                onClick: onCopy,
              },
              {
                kind: "link",
                label: "AI 生成执行清单",
                href: "/ai?action=inbox-preview&autoRun=1",
              },
            ],
          },
          {
            testId: "unit-recommendation-diagnostics",
            title: "推荐诊断",
            description: "",
            meta: "当前范围：全部分组 · 3 条诊断",
            actions: [
              {
                kind: "button",
                label: "导出诊断 CSV",
                variant: "outline",
                onClick: vi.fn(),
              },
            ],
          },
        ]}
      />
    );

    const panel = screen.getByTestId("unit-recommendation-analysis");
    expect(panel.textContent).toContain("推荐分析");
    expect(panel.textContent).toContain("统一展示推荐摘要和推荐诊断导出");

    const summarySection = within(panel).getByTestId("unit-recommendation-summary");
    expect(summarySection.textContent).toContain("推荐摘要");
    expect(summarySection.textContent).toContain("导出当前推荐");
    const link = within(summarySection).getByRole("link", {
      name: "AI 生成执行清单",
    });
    expect(link.getAttribute("href")).toBe("/ai?action=inbox-preview&autoRun=1");

    fireEvent.click(
      within(summarySection).getByRole("button", { name: "复制推荐摘要" })
    );
    expect(onCopy).toHaveBeenCalledTimes(1);

    const diagnosticsSection = within(panel).getByTestId(
      "unit-recommendation-diagnostics"
    );
    expect(diagnosticsSection.textContent).toContain("推荐诊断");
    expect(diagnosticsSection.textContent).toContain(
      "当前范围：全部分组 · 3 条诊断"
    );
  });
});
