import * as React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AutomationJobRecord } from "@shared/automation";
import type { AiRunRecord } from "@shared/ai";
import type { AiDraftInboxItem } from "@/lib/aiWorkspace";
import { AiWorkbenchPanel } from "./AiWorkbenchPanel";

function createRun(overrides: Partial<AiRunRecord>): AiRunRecord {
  return {
    id: "run_default",
    feature: "review",
    status: "completed",
    createdAt: "2026-04-12T09:00:00.000Z",
    updatedAt: "2026-04-12T09:00:00.000Z",
    confirmedAt: null,
    undoneAt: null,
    inputText: "",
    summary: "",
    warnings: [],
    followUpQuestions: [],
    artifacts: [],
    operations: [],
    appliedOperations: [],
    responseText: null,
    error: null,
    provider: {
      providerType: "openai-responses",
      providerLabel: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      model: "gpt-4o-mini",
      configFingerprint: "test",
    },
    ...overrides,
  };
}

function createJob(
  overrides: Partial<AutomationJobRecord>
): AutomationJobRecord {
  return {
    id: "job_default",
    ruleId: "rule_daily",
    label: "每日提醒",
    feature: "alerts",
    triggerSource: "schedule",
    triggerKey: "daily:2026-04-12",
    scheduledFor: "2026-04-12T21:00:00.000Z",
    status: "pending",
    createdAt: "2026-04-12T21:00:00.000Z",
    updatedAt: "2026-04-12T21:00:00.000Z",
    startedAt: null,
    completedAt: null,
    error: null,
    runId: null,
    resultSummary: "",
    ...overrides,
  };
}

function renderWorkbench(input?: {
  runs?: AiRunRecord[];
  jobs?: AutomationJobRecord[];
  draftInboxItems?: AiDraftInboxItem[];
}) {
  const callbacks = {
    onOpenRun: vi.fn(),
    onSelectFile: vi.fn(),
    onApplyDraftInboxItem: vi.fn(),
    onPreviewDraftInboxItem: vi.fn(),
    onDeleteDraftInboxItem: vi.fn(),
    onRetryAutomationRule: vi.fn(),
    onJumpToFiles: vi.fn(),
    onJumpToAutomation: vi.fn(),
  };

  render(
    <AiWorkbenchPanel
      runs={input?.runs ?? []}
      jobs={input?.jobs ?? []}
      files={[
        {
          id: 7,
          filename: "meeting-note.pdf",
          createdAt: "2026-04-12T22:00:00.000Z",
        },
      ]}
      draftInboxItems={input?.draftInboxItems ?? []}
      isPreviewingDraftInboxItem={false}
      isRetryingAutomationRule={false}
      {...callbacks}
    />
  );

  return callbacks;
}

describe("AiWorkbenchPanel", () => {
  it("renders next actions and routes failed jobs to retry", () => {
    const callbacks = renderWorkbench({
      runs: [
        createRun({
          id: "run_preview",
          status: "preview_ready",
          summary: "AI 草稿已生成",
          updatedAt: "2026-04-12T22:10:00.000Z",
        }),
      ],
      jobs: [
        createJob({
          id: "job_failed",
          ruleId: "rule_failed",
          status: "failed",
          error: "供应商超时",
          updatedAt: "2026-04-12T22:20:00.000Z",
        }),
      ],
    });

    const nextActions = screen.getByTestId("ai-workbench-next-actions");
    expect(nextActions.textContent).toContain("建议先处理");
    expect(nextActions.textContent).toContain("每日提醒");
    expect(nextActions.textContent).toContain("供应商超时");
    expect(nextActions.textContent).toContain("AI 草稿已生成");

    fireEvent.click(
      within(nextActions).getByRole("button", { name: "重试任务" })
    );

    expect(callbacks.onRetryAutomationRule).toHaveBeenCalledWith("rule_failed");
  });

  it("routes draft and file next actions to their direct handlers", () => {
    const callbacks = renderWorkbench({
      draftInboxItems: [
        {
          id: "draft_1",
          title: "复盘草稿",
          content: "本周需要补睡眠记录",
          createdAt: "2026-04-12T23:00:00.000Z",
        },
      ],
    });

    const nextActions = screen.getByTestId("ai-workbench-next-actions");
    fireEvent.click(
      within(nextActions).getByRole("button", { name: "预览草稿" })
    );
    fireEvent.click(
      within(nextActions).getByRole("button", { name: "选中文件" })
    );

    expect(callbacks.onPreviewDraftInboxItem).toHaveBeenCalledWith(
      expect.objectContaining({ id: "draft_1" })
    );
    expect(callbacks.onSelectFile).toHaveBeenCalledWith("7");
  });
});
