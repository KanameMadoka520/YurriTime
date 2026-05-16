import * as React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AiRunRecord, LearningCenterState } from "@shared/ai";
import { AiApprovalCenterCard } from "./AiApprovalCenterCard";

const provider: AiRunRecord["provider"] = {
  providerType: "openai-responses",
  providerLabel: "OpenAI",
  baseUrl: "https://api.openai.com/v1",
  model: "gpt-4.1-mini",
  configFingerprint: "test",
};

const mocks = vi.hoisted(() => ({
  learningCenterState: null as LearningCenterState | null,
}));

vi.mock("wouter", () => ({
  Link: ({
    href,
    children,
  }: {
    href: string;
    children: React.ReactNode;
  }) => <a href={href}>{children}</a>,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    ai: {
      getLearningCenter: {
        useQuery: () => ({
          data: mocks.learningCenterState,
          isPending: false,
          isFetching: false,
          isSuccess: true,
        }),
      },
    },
  },
}));

function createRun(overrides: Partial<AiRunRecord>): AiRunRecord {
  return {
    id: "run_preview_1",
    feature: "planning",
    status: "preview_ready",
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-01T09:01:00.000Z",
    confirmedAt: null,
    undoneAt: null,
    inputText: "生成计划",
    summary: "待审批草稿",
    warnings: [],
    followUpQuestions: [],
    artifacts: [],
    operations: [
      {
        kind: "addCustomRecord",
        data: {
          date: "2026-05-01",
          recordType: "project",
          title: "审批记录",
          value: null,
          unit: "",
          tags: [],
          notes: "",
        },
      },
    ],
    appliedOperations: [],
    responseText: null,
    error: null,
    provider,
    ...overrides,
  };
}

function createLearningState(): LearningCenterState {
  return {
    version: 1,
    activePlanId: null,
    latestDraftId: "draft_1",
    drafts: [],
    plans: [],
    risks: [],
    memoryAssets: [],
    automationRecommendations: [],
    governanceActions: [
      {
        id: "gov_1",
        type: "review-risk",
        status: "pending",
        resourceType: "risk",
        resourceId: "risk_1",
        draftId: "draft_1",
        planId: null,
        title: "高风险复核",
        summary: "请确认缓解措施是否充分。",
        requiresApproval: false,
        createdAt: "2026-05-01T09:00:00.000Z",
        updatedAt: "2026-05-01T09:00:00.000Z",
        approvedAt: null,
        executedAt: null,
        undoneAt: null,
      },
    ],
    agentEnvelopes: [],
    auditLog: [],
    receipts: [],
  };
}

describe("AiApprovalCenterCard", () => {
  it("shows learning governance actions on the dashboard approval card", () => {
    mocks.learningCenterState = createLearningState();

    render(
      <AiApprovalCenterCard
        runs={[]}
        notificationPermission="granted"
        onRequestNotifications={vi.fn()}
      />
    );

    expect(screen.getByText("学习治理动作")).toBeTruthy();
    expect(screen.getByText("1")).toBeTruthy();
    expect(screen.getByText("高风险复核")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: /打开治理/ }).getAttribute("href")
    ).toBe("/ai?section=ai-approval-inbox");
  });

  it("still links to the newest pending preview when previews exist", () => {
    mocks.learningCenterState = createLearningState();

    render(
      <AiApprovalCenterCard
        runs={[
          createRun({
            id: "run_latest",
            feature: "workflow",
            summary: "最新待审批草稿",
          }),
        ]}
        notificationPermission="granted"
        onRequestNotifications={vi.fn()}
      />
    );

    expect(screen.getByText("最新待审批草稿")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: /前往 AI 工作台/ }).getAttribute("href")
    ).toBe("/ai?runId=run_latest");
  });
});
