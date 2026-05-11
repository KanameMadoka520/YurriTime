import * as React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  buildAiPlaybookActions,
  listRecommendedAiPlaybookActions,
  type AiPlaybookRecommendation,
} from "@/lib/aiActionRegistry";
import { AiRecommendationActionCard } from "./AiRecommendationActionCard";

const latestFile = {
  id: 12,
  filename: "latest-brief.pdf",
  createdAt: "2026-04-21T09:30:00.000Z",
};

const firstPendingRun = {
  id: "run_preview_1",
  status: "preview_ready",
  createdAt: "2026-04-21T08:00:00.000Z",
};

function getRecommendation(actionId: string) {
  const actions = buildAiPlaybookActions({
    latestFile,
    firstPendingRun,
  });
  const recommendation = listRecommendedAiPlaybookActions(actions, {
    latestFile,
    firstPendingRun,
    now: "2026-04-21T10:00:00.000Z",
    limit: 10,
  }).find(item => item.action.id === actionId);

  if (!recommendation) {
    throw new Error(`Missing test recommendation: ${actionId}`);
  }

  return recommendation;
}

function getFallbackFileRecommendation(): AiPlaybookRecommendation {
  const fallbackFileAction = buildAiPlaybookActions().find(
    action => action.id === "quick-ai-file"
  );

  if (!fallbackFileAction) {
    throw new Error("Missing fallback file action");
  }

  return {
    action: fallbackFileAction,
    reason: "当前还没有可分析文件，先上传附件。",
    details: [],
    score: 1,
    scoreBreakdown: [{ label: "测试推荐", score: 1 }],
  };
}

function getPlanEvidenceRecommendation(): AiPlaybookRecommendation {
  const action = buildAiPlaybookActions().find(
    item => item.id === "quick-ai-plan-evidence"
  );

  if (!action) {
    throw new Error("Missing plan evidence action");
  }

  return {
    action,
    reason: "最近计划缺少执行证据，需要先补记。",
    details: ["打开预填记录模板，补齐实际完成、剩余缺口和计划信号。"],
    score: 88,
    scoreBreakdown: [{ label: "计划执行证据", score: 88 }],
  };
}

describe("AiRecommendationActionCard", () => {
  it("keeps AIAssistant button-mode launch, details, and favorite semantics", () => {
    const recommendation = getRecommendation("quick-ai-approvals");
    const onOpenAction = vi.fn();
    const onToggleFavorite = vi.fn();
    const onSnooze = vi.fn();
    const onFeedback = vi.fn();

    render(
      <AiRecommendationActionCard
        recommendation={recommendation}
        testIdPrefix="unit-ai-recommendation"
        launchMode={{ type: "button", onOpenAction }}
        favoriteControl={{
          isFavorite: true,
          onToggleFavorite,
        }}
        snoozeControl={{ onSnooze }}
        feedbackControl={{ onFeedback }}
      />
    );

    const card = screen.getByTestId(
      "unit-ai-recommendation-quick-ai-approvals"
    );
    expect(card.textContent).toContain("推荐理由：");
    expect(card.textContent).toContain("推荐分 110");
    expect(card.textContent).toContain("来源：待审批草稿");
    expect(card.textContent).toContain("为什么推荐");
    expect(card.textContent).toContain("run_preview_1");
    expect(card.textContent).toContain("手动确认");
    expect(card.textContent).toContain("常用");
    expect(
      screen.getByTestId("unit-ai-recommendation-details-quick-ai-approvals")
    ).toBeTruthy();

    fireEvent.click(
      within(card).getByRole("button", { name: /打开 打开待审批/ })
    );
    expect(onOpenAction).toHaveBeenCalledWith(recommendation.action.href);

    fireEvent.click(
      within(card).getByRole("button", { name: /取消收藏 打开待审批/ })
    );
    expect(onToggleFavorite).toHaveBeenCalledWith("quick-ai-approvals");

    expect(
      within(card).getByRole("button", { name: /稍后 1 天 打开待审批/ })
    ).toBeTruthy();
    expect(
      within(card).getByRole("button", { name: /隐藏 7 天 打开待审批/ })
    ).toBeTruthy();
    expect(
      within(card).getByRole("button", { name: /不再推荐 打开待审批/ })
    ).toBeTruthy();

    fireEvent.click(
      within(card).getByRole("button", { name: /稍后 1 天 打开待审批/ })
    );
    expect(onSnooze).toHaveBeenCalledWith("quick-ai-approvals", "day");

    fireEvent.click(
      within(card).getByRole("button", { name: /不相关 打开待审批/ })
    );
    expect(onFeedback).toHaveBeenCalledWith(
      "quick-ai-approvals",
      "not_relevant"
    );
  });

  it("keeps Dashboard link-mode launch text and href contracts", () => {
    const recommendation = getRecommendation("quick-project-plan");

    render(
      <AiRecommendationActionCard
        recommendation={recommendation}
        testIdPrefix="unit-dashboard-recommendation"
        launchMode={{ type: "link" }}
        buttonLabelMode="verb-action"
        cardClassName="rounded-xl border border-border/60 bg-background/40 p-4"
        iconClassName="text-cyan-500"
        manualBadgeLabel="手动打开"
        routineLabels={["晨间启动", "周复盘收束"]}
      />
    );

    const card = screen.getByTestId(
      "unit-dashboard-recommendation-quick-project-plan"
    );
    const link = within(card).getByRole("link", {
      name: /运行 项目 AI 规划/,
    });

    expect(link.getAttribute("href")).toBe(recommendation.action.href);
    expect(card.textContent).toContain("推荐理由：");
    expect(card.textContent).toContain("为什么推荐");
    expect(card.textContent).toContain("推荐分");
    expect(card.textContent).toContain("来源：");
    expect(card.textContent).toContain("自动运行");
    expect(card.textContent).toContain("生成草稿");
    expect(card.textContent).toContain("所属例程：晨间启动、周复盘收束");
    expect(
      screen.getByTestId(
        "unit-dashboard-recommendation-details-quick-project-plan"
      )
    ).toBeTruthy();
  });

  it("renders file fallback recommendations without details and routes to upload", () => {
    const recommendation = getFallbackFileRecommendation();
    const onOpenAction = vi.fn();

    render(
      <AiRecommendationActionCard
        recommendation={recommendation}
        testIdPrefix="unit-ai-recommendation"
        launchMode={{ type: "button", onOpenAction }}
      />
    );

    const card = screen.getByTestId("unit-ai-recommendation-quick-ai-file");
    expect(card.textContent).toContain("去上传");
    expect(card.textContent).toContain("需要文件");
    expect(card.textContent).not.toContain("为什么推荐");
    expect(
      screen.queryByTestId("unit-ai-recommendation-details-quick-ai-file")
    ).toBeNull();

    fireEvent.click(
      within(card).getByRole("button", { name: /去上传 打开文件智能/ })
    );
    expect(onOpenAction).toHaveBeenCalledWith("/files?upload=1");
  });

  it("labels plan evidence recommendations as record templates without autorun", () => {
    const recommendation = getPlanEvidenceRecommendation();
    const onOpenAction = vi.fn();

    render(
      <AiRecommendationActionCard
        recommendation={recommendation}
        testIdPrefix="unit-ai-recommendation"
        launchMode={{ type: "button", onOpenAction }}
      />
    );

    const card = screen.getByTestId(
      "unit-ai-recommendation-quick-ai-plan-evidence"
    );
    expect(card.textContent).toContain("记录模板");
    expect(card.textContent).toContain("不会自动调用 AI");
    expect(card.textContent).not.toContain("自动运行");
    expect(card.textContent).not.toContain("手动确认");

    fireEvent.click(
      within(card).getByRole("button", { name: /打开 补记计划证据/ })
    );
    expect(onOpenAction).toHaveBeenCalledWith(recommendation.action.href);

    const href = new URL(recommendation.action.href, "https://example.test");
    expect(href.pathname).toBe("/records");
    expect(href.searchParams.get("templateId")).toBe(
      "starter_ai_plan_evidence"
    );
  });
});
