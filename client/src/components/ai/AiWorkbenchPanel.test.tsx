import * as React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AutomationJobRecord } from "@shared/automation";
import type { AiRunRecord } from "@shared/ai";
import type { AiRunLogPreset } from "@/lib/aiRunLogPresets";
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
    onSaveRunLogPreset: vi.fn(),
    onDismissRunLogPresetRecommendation: vi.fn(),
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
      runLogPresets={[]}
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

    const taskHref = new URL(
      within(nextActions)
        .getByRole("link", { name: "查看任务" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(taskHref.searchParams.get("section")).toBe("ai-automation-jobs");
    expect(taskHref.searchParams.get("automationRuleId")).toBe("rule_failed");
    expect(taskHref.searchParams.get("automationJobId")).toBe("job_failed");
    expect(taskHref.searchParams.get("automationJobStatus")).toBe("failed");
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
      within(nextActions).getByRole("button", { name: "选中查看" })
    );

    expect(callbacks.onPreviewDraftInboxItem).toHaveBeenCalledWith(
      expect.objectContaining({ id: "draft_1" })
    );
    expect(callbacks.onSelectFile).toHaveBeenCalledWith("7");

    const analysisHref = new URL(
      within(nextActions)
        .getByRole("link", { name: "分析文件" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    const queryHref = new URL(
      within(nextActions)
        .getByRole("link", { name: "问文件" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(analysisHref.searchParams.get("action")).toBe("file-analysis");
    expect(analysisHref.searchParams.get("fileId")).toBe("7");
    expect(queryHref.searchParams.get("action")).toBe("file-query");
    expect(queryHref.searchParams.get("fileQuestion")).toContain(
      "meeting-note.pdf"
    );
  });

  it("links unprocessed files to direct AI file actions", () => {
    renderWorkbench();

    const recentFiles = screen.getByText("最近待处理文件").closest("div");
    expect(recentFiles).not.toBeNull();

    const analysisHref = new URL(
      screen.getAllByRole("link", { name: "分析文件" })[0]?.getAttribute("href") ??
        "/ai",
      "https://example.test"
    );
    const recordHref = new URL(
      screen.getByRole("link", { name: "生成记录草稿" }).getAttribute("href") ??
        "/ai",
      "https://example.test"
    );
    const workflowHref = new URL(
      screen.getByRole("link", { name: "跑文件工作流" }).getAttribute("href") ??
        "/ai",
      "https://example.test"
    );
    const queryHref = new URL(
      screen.getAllByRole("link", { name: "问文件" })[0]?.getAttribute("href") ??
        "/ai",
      "https://example.test"
    );

    expect(analysisHref.searchParams.get("action")).toBe("file-analysis");
    expect(recordHref.searchParams.get("action")).toBe("file-record-preview");
    expect(workflowHref.searchParams.get("action")).toBe("file-workflow");
    expect(queryHref.searchParams.get("action")).toBe("file-query");
    expect(analysisHref.searchParams.get("fileId")).toBe("7");
    expect(recordHref.searchParams.get("autoRun")).toBe("1");
    expect(workflowHref.searchParams.get("section")).toBe("ai-memory-file");
  });

  it("adds direct automation job links in the automation workbench section", () => {
    renderWorkbench({
      jobs: [
        createJob({
          id: "job_pending",
          ruleId: "rule_pending",
          status: "pending",
          updatedAt: "2026-04-12T22:20:00.000Z",
        }),
      ],
    });

    const links = screen.getAllByRole("link", { name: "查看任务" });
    const href = new URL(
      links.at(-1)?.getAttribute("href") ?? "/ai",
      "https://example.test"
    );

    expect(href.searchParams.get("section")).toBe("ai-automation-jobs");
    expect(href.searchParams.get("automationRuleId")).toBe("rule_pending");
    expect(href.searchParams.get("automationJobId")).toBe("job_pending");
    expect(href.searchParams.get("automationJobStatus")).toBe("pending");
  });

  it("routes issue cluster next actions to the linked run", () => {
    const callbacks = renderWorkbench({
      runs: [
        createRun({
          id: "run_timeout_recent",
          status: "failed",
          error: "供应商超时，请稍后重试",
          updatedAt: "2026-04-12T22:20:00.000Z",
        }),
        createRun({
          id: "run_preview_warning",
          status: "preview_ready",
          warnings: ["请确认写入范围"],
          updatedAt: "2026-04-12T22:30:00.000Z",
        }),
      ],
    });

    const nextActions = screen.getByTestId("ai-workbench-next-actions");
    expect(nextActions.textContent).toContain("审批警告");
    expect(nextActions.textContent).toContain("供应商超时");

    fireEvent.click(
      within(nextActions).getByRole("button", { name: "打开预览" })
    );
    fireEvent.click(
      within(nextActions).getByRole("button", { name: "打开运行" })
    );

    expect(callbacks.onOpenRun).toHaveBeenCalledWith("run_preview_warning");
    expect(callbacks.onOpenRun).toHaveBeenCalledWith("run_timeout_recent");
  });

  it("renders an issue cluster overview card", () => {
    renderWorkbench({
      runs: [
        createRun({
          id: "run_timeout_recent",
          status: "failed",
          error: "供应商超时，请稍后重试",
          updatedAt: "2026-04-12T22:20:00.000Z",
        }),
      ],
    });

    const card = screen.getByTestId("ai-workbench-issue-clusters");
    expect(card.textContent).toContain("问题簇速览");
    expect(card.textContent).toContain("供应商超时");
    expect(card.textContent).toContain("1 次命中");

    const href = new URL(
      within(card)
        .getByRole("link", { name: "查看供应商超时日志" })
        .getAttribute("href") ??
        "/ai",
      "https://example.test"
    );
    expect(href.searchParams.get("section")).toBe("ai-run-log");
    expect(href.searchParams.get("runLogSearch")).toContain("timeout");
    expect(href.searchParams.get("runLogProviderType")).toBe(
      "openai-responses"
    );
    expect(href.searchParams.get("runLogFeature")).toBe("review");
  });

  it("shows recent run-log presets for quick reopening", () => {
    const onDismissRunLogPresetRecommendation = vi.fn();
    render(
      <AiWorkbenchPanel
        runs={[
          createRun({
            id: "run_timeout_recent",
            status: "failed",
            error: "供应商超时，请稍后重试",
            updatedAt: "2026-04-12T22:20:00.000Z",
          }),
        ]}
        jobs={[]}
        files={[
          {
            id: 7,
            filename: "meeting-note.pdf",
            createdAt: "2026-04-12T22:00:00.000Z",
          },
        ]}
        draftInboxItems={[]}
        isPreviewingDraftInboxItem={false}
        isRetryingAutomationRule={false}
        runLogPresets={[
          {
            id: "preset-plan-failed",
            label: "规划失败",
            sourceLabel: "计划生成",
            sourceType: "route-scope",
            pinned: true,
            usageCount: 3,
            lastOpenedAt: "2026-04-12T23:10:00.000Z",
            searchText: "timeout",
            feature: "planning",
            status: "failed",
            providerType: "openai-responses",
            routeScope: "planning",
            scope: "has-error",
            createdAt: "2026-04-12T23:00:00.000Z",
            updatedAt: "2026-04-12T23:00:00.000Z",
          },
        ]}
        onOpenRun={vi.fn()}
        onSelectFile={vi.fn()}
        onApplyDraftInboxItem={vi.fn()}
        onPreviewDraftInboxItem={vi.fn()}
        onDeleteDraftInboxItem={vi.fn()}
        onRetryAutomationRule={vi.fn()}
        onJumpToFiles={vi.fn()}
        onJumpToAutomation={vi.fn()}
        onDismissRunLogPresetRecommendation={onDismissRunLogPresetRecommendation}
      />
    );

    const presetPanel = screen.getByTestId("ai-workbench-run-log-presets");
    expect(presetPanel.textContent).toContain("最近日志预设");
    expect(presetPanel.textContent).toContain("固定 · 规划失败");
    expect(presetPanel.textContent).toContain("推荐打开的预设");
    expect(presetPanel.textContent).toContain("最近问题簇");

    const href = new URL(
      within(presetPanel)
        .getByRole("link", { name: "固定 · 规划失败" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(href.searchParams.get("runLogFeature")).toBe("planning");
    expect(href.searchParams.get("runLogStatus")).toBe("failed");
    expect(href.searchParams.get("runLogProviderType")).toBe(
      "openai-responses"
    );
    expect(
      within(presetPanel).getByRole("link", { name: "打开 规划失败" })
    ).toBeTruthy();
    fireEvent.click(
      within(presetPanel).getByRole("button", {
        name: "关闭推荐预设 规划失败",
      })
    );
    expect(onDismissRunLogPresetRecommendation).toHaveBeenCalledWith(
      "issue-cluster:provider-timeout:preset-plan-failed"
    );
  });

  it("can save an issue cluster as a run-log preset", () => {
    const callbacks = renderWorkbench({
      runs: [
        createRun({
          id: "run_timeout_recent",
          status: "failed",
          error: "供应商超时，请稍后重试",
          updatedAt: "2026-04-12T22:20:00.000Z",
        }),
      ],
    });

    fireEvent.click(
      screen.getByRole("button", { name: "保存供应商超时日志预设" })
    );

    expect(callbacks.onSaveRunLogPreset).toHaveBeenCalledWith({
      label: "问题簇 · 供应商超时",
      presetId: null,
      sourceLabel: "供应商超时",
      sourceType: "issue-cluster",
      state: expect.objectContaining({
        searchText: "timeout|超时",
        feature: "review",
        providerType: "openai-responses",
        routeScope: "all",
        scope: "has-error",
        status: "all",
      }),
    });
  });

  it("updates an existing issue-cluster run-log preset when one already matches", () => {
    const callbacks = {
      onOpenRun: vi.fn(),
      onSelectFile: vi.fn(),
      onApplyDraftInboxItem: vi.fn(),
      onPreviewDraftInboxItem: vi.fn(),
      onDeleteDraftInboxItem: vi.fn(),
      onRetryAutomationRule: vi.fn(),
      onJumpToFiles: vi.fn(),
      onJumpToAutomation: vi.fn(),
      onSaveRunLogPreset: vi.fn(),
    };

    render(
      <AiWorkbenchPanel
        runs={[
          createRun({
            id: "run_timeout_recent",
            status: "failed",
            error: "供应商超时，请稍后重试",
            updatedAt: "2026-04-12T22:20:00.000Z",
          }),
        ]}
        jobs={[]}
        files={[
          {
            id: 7,
            filename: "meeting-note.pdf",
            createdAt: "2026-04-12T22:00:00.000Z",
          },
        ]}
        draftInboxItems={[]}
        isPreviewingDraftInboxItem={false}
        isRetryingAutomationRule={false}
        runLogPresets={[
          {
            id: "preset-timeout",
            label: "问题簇 · 供应商超时",
            sourceLabel: "供应商超时",
            sourceType: "issue-cluster",
            pinned: false,
            usageCount: 1,
            lastOpenedAt: "2026-04-12T23:10:00.000Z",
            searchText: "timeout|超时",
            feature: "review",
            status: "all",
            providerType: "openai-responses",
            routeScope: "all",
            scope: "has-error",
            createdAt: "2026-04-12T23:00:00.000Z",
            updatedAt: "2026-04-12T23:00:00.000Z",
          } satisfies AiRunLogPreset,
        ]}
        onOpenRun={callbacks.onOpenRun}
        onSelectFile={callbacks.onSelectFile}
        onApplyDraftInboxItem={callbacks.onApplyDraftInboxItem}
        onPreviewDraftInboxItem={callbacks.onPreviewDraftInboxItem}
        onDeleteDraftInboxItem={callbacks.onDeleteDraftInboxItem}
        onRetryAutomationRule={callbacks.onRetryAutomationRule}
        onJumpToFiles={callbacks.onJumpToFiles}
        onJumpToAutomation={callbacks.onJumpToAutomation}
        onSaveRunLogPreset={callbacks.onSaveRunLogPreset}
      />
    );

    expect(screen.getByText("已存预设")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "更新供应商超时日志预设" })
    );

    expect(callbacks.onSaveRunLogPreset).toHaveBeenCalledWith({
      label: "问题簇 · 供应商超时",
      presetId: "preset-timeout",
      sourceLabel: "供应商超时",
      sourceType: "issue-cluster",
      state: expect.objectContaining({
        searchText: "timeout|超时",
        feature: "review",
        providerType: "openai-responses",
        routeScope: "all",
        scope: "has-error",
        status: "all",
      }),
    });
  });
});
