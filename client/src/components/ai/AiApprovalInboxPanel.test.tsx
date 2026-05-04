import * as React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AiRunRecord } from "@shared/ai";
import { AiApprovalInboxPanel } from "./AiApprovalInboxPanel";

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
    updatedAt: "2026-05-01T09:01:00.000Z",
    confirmedAt: null,
    undoneAt: null,
    inputText: "规划今天",
    summary: "生成待确认草稿。",
    warnings: [],
    followUpQuestions: [],
    artifacts: [],
    operations: [
      {
        kind: "addCustomRecord",
        data: {
          date: "2026-05-01",
          recordType: "project",
          title: "执行证据",
          value: null,
          unit: "",
          tags: ["project"],
          notes: "先审批再写入。",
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

function renderPanel(runs: AiRunRecord[]) {
  return render(
    <AiApprovalInboxPanel
      runs={runs}
      activeRunId={null}
      isBatchConfirming={false}
      isBatchSavingRecords={false}
      isBatchSavingRecipes={false}
      onOpenRun={vi.fn()}
      onConfirmRuns={vi.fn()}
      onSaveRunsAsRecords={vi.fn()}
      onSaveRunsAsRecipes={vi.fn()}
    />
  );
}

describe("AiApprovalInboxPanel", () => {
  it("exports pending approvals and keeps completed runs out of the AI checklist", () => {
    renderPanel([
      createRun({
        id: "run_latest_preview",
        feature: "planning",
        updatedAt: "2026-05-01T11:00:00.000Z",
        summary: "最新规划草稿",
      }),
      createRun({
        id: "run_workflow_preview",
        feature: "workflow",
        updatedAt: "2026-05-01T10:00:00.000Z",
        summary: "工作流草稿",
      }),
      createRun({
        id: "run_completed",
        status: "completed",
        updatedAt: "2026-05-01T12:00:00.000Z",
        summary: "已完成记录",
      }),
    ]);

    const exportPanel = screen.getByTestId("ai-approval-queue-export");
    expect(exportPanel.textContent).toContain("审批队列导出与复盘");
    expect(exportPanel.textContent).toContain("当前队列");
    expect(
      within(exportPanel).getByRole("button", { name: /复制审批队列/ })
    ).toBeTruthy();
    expect(
      within(exportPanel).getByRole("button", { name: /下载 Markdown/ })
    ).toBeTruthy();
    expect(
      within(exportPanel).getByRole("button", { name: /导出 CSV/ })
    ).toBeTruthy();

    const checklistLink = within(exportPanel).getByRole("link", {
      name: /AI 生成审批清单/,
    });
    const href = new URL(
      String(checklistLink.getAttribute("href") ?? ""),
      "https://example.test"
    );

    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("autoRun")).toBe("1");
    expect(href.searchParams.get("draftText")).toContain("run_latest_preview");
    expect(href.searchParams.get("draftText")).toContain(
      "run_workflow_preview"
    );
    expect(href.searchParams.get("draftText")).not.toContain("run_completed");
    expect(screen.getByRole("button", { name: "确认所选 (0)" })).toBeTruthy();
  });

  it("builds a selected approval review link for only checked drafts", () => {
    renderPanel([
      createRun({
        id: "run_selected_preview",
        feature: "planning",
        updatedAt: "2026-05-01T11:00:00.000Z",
        summary: "所选规划草稿",
      }),
      createRun({
        id: "run_other_preview",
        feature: "workflow",
        updatedAt: "2026-05-01T10:00:00.000Z",
        summary: "另一个草稿",
      }),
    ]);

    expect(screen.queryByRole("link", { name: /AI 复盘所选/ })).toBeNull();

    fireEvent.click(screen.getAllByRole("checkbox")[0]);

    const selectedLink = screen.getByRole("link", { name: /AI 复盘所选/ });
    const href = new URL(
      String(selectedLink.getAttribute("href") ?? ""),
      "https://example.test"
    );

    expect(screen.getByText("已选 1 份草稿")).toBeTruthy();
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("autoRun")).toBe("1");
    expect(href.searchParams.get("draftText")).toContain(
      "run_selected_preview"
    );
    expect(href.searchParams.get("draftText")).not.toContain(
      "run_other_preview"
    );
  });

  it("shows risk triage for complex approval drafts", () => {
    renderPanel([
      createRun({
        id: "run_high_risk_preview",
        feature: "workflow",
        updatedAt: "2026-05-04T09:00:00.000Z",
        warnings: ["会批量新增记录", "请确认日期范围"],
        followUpQuestions: ["是否覆盖已有计划？"],
        operations: [
          {
            kind: "addCustomRecord",
            data: {
              date: "2026-05-04",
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
              date: "2026-05-04",
              targetProblems: 3,
            },
          },
        ],
      }),
    ]);

    expect(screen.getByText(/高风险/)).toBeTruthy();
    expect(screen.getByText(/风险原因/).textContent).toContain("AI 警告");
    expect(screen.getByText(/风险原因/).textContent).toContain("敏感词");
    expect(screen.getByText(/风险分布：高 1/)).toBeTruthy();
  });
});
