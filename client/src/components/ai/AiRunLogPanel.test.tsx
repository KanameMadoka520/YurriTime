import * as React from "react";
import {
  beforeEach,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AiRunRecord } from "@shared/ai";
import { AiRunLogPanel } from "./AiRunLogPanel";
import type { AiRunLogPreset } from "@/lib/aiRunLogPresets";

const provider: AiRunRecord["provider"] = {
  providerType: "openai-responses",
  providerLabel: "OpenAI",
  baseUrl: "https://api.openai.com/v1",
  model: "gpt-4.1-mini",
  configFingerprint: "test",
};

const scrollState = {
  scrollIntoView: vi.fn(),
  scrolledElementIds: [] as string[],
};

beforeEach(() => {
  scrollState.scrollIntoView.mockReset();
  scrollState.scrolledElementIds = [];
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value: function scrollIntoView(this: HTMLElement) {
      scrollState.scrolledElementIds.push(
        this.getAttribute("data-testid") ?? this.id ?? this.tagName
      );
      scrollState.scrollIntoView();
    },
  });
});

function createRun(overrides: Partial<AiRunRecord>): AiRunRecord {
  return {
    id: "run_default",
    feature: "review",
    status: "completed",
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-01T09:01:00.000Z",
    confirmedAt: null,
    undoneAt: null,
    inputText: "复盘本周项目",
    summary: "项目推进稳定。",
    warnings: [],
    followUpQuestions: [],
    artifacts: [],
    operations: [],
    appliedOperations: [],
    responseText: "复盘输出",
    error: null,
    provider,
    ...overrides,
  };
}

function renderPanel(
  runs: AiRunRecord[],
  overrides: Partial<React.ComponentProps<typeof AiRunLogPanel>> = {}
) {
  return render(
    <AiRunLogPanel
      runs={runs}
      activeRunId={null}
      isUndoPending={false}
      isSavingArtifact={false}
      isSavingArtifactFile={false}
      isSavingWorkspaceAsset={false}
      isSavingStructuredRecord={false}
      isRerunningRun={false}
      capturedStructuredRunIds={new Set()}
      onViewPreview={vi.fn()}
      onOpenRun={vi.fn()}
      onReuseRunInput={vi.fn()}
      onRerunRun={vi.fn()}
      onUndoRun={vi.fn()}
      onSaveRunRecipe={vi.fn()}
      onSaveMemoryCard={vi.fn()}
      onSaveStructuredRecord={vi.fn()}
      onSaveArtifact={vi.fn()}
      onSaveArtifactFile={vi.fn()}
      runLogPresets={[]}
      onSaveRunLogPreset={vi.fn()}
      onOpenRunLogPreset={vi.fn()}
      onToggleRunLogPresetPinned={vi.fn()}
      onDeleteRunLogPreset={vi.fn()}
      onCleanupStaleRunLogPresets={vi.fn()}
      onMergeDuplicateRunLogPresets={vi.fn()}
      {...overrides}
    />
  );
}

function getRunLogReviewHref() {
  return new URL(
    String(
      screen
        .getByRole("link", {
          name: /AI 复盘日志/,
        })
        .getAttribute("href") ?? ""
    ),
    "https://example.test"
  );
}

describe("AiRunLogPanel", () => {
  it("copies a shareable view link for the current filters", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn(async () => undefined) },
      configurable: true,
    });

    renderPanel([
      createRun({
        id: "run_failed_plan",
        feature: "planning",
        status: "failed",
        error: "供应商超时",
      }),
    ]);

    fireEvent.click(screen.getByRole("button", { name: "复制当前视图链接" }));
    await Promise.resolve();

    const copied = (navigator.clipboard.writeText as any).mock.calls.at(-1)?.[0] ?? "";
    expect(copied).toContain("/ai?section=ai-run-log");
    expect(copied).not.toContain("runLogFeature=all");
    expect(copied).not.toContain("runLogStatus=all");
    expect(copied).not.toContain("runLogProviderType=all");
    expect(copied).not.toContain("runLogScope=all");
  });

  it("exports the filtered run log and sends review through the preview route", async () => {
    renderPanel([
      createRun({
        id: "run_failed_review",
        feature: "review",
        status: "failed",
        summary: "",
        responseText: null,
        error: "模型 JSON 解析失败",
      }),
      createRun({
        id: "run_success_plan",
        feature: "planning",
        status: "completed",
        summary: "规划成功",
      }),
    ]);

    fireEvent.change(
      screen.getByPlaceholderText(
        "搜 feature、provider、模型、总结、输入、错误"
      ),
      {
        target: { value: "解析失败" },
      }
    );

    await waitFor(() => {
      expect(screen.getByText("当前显示 1 / 2 条运行记录")).toBeTruthy();
    });

    const insightsPanel = screen.getByTestId("ai-run-log-insights");
    expect(insightsPanel.textContent).toContain("运行质量概览");
    expect(insightsPanel.textContent).toContain("失败 1 条");
    expect(insightsPanel.textContent).toContain("待确认 0 条");

    const exportPanel = screen.getByTestId("ai-run-log-export");
    expect(exportPanel.textContent).toContain("运行日志导出与复盘");
    expect(exportPanel.textContent).toContain("搜索：解析失败");
    expect(exportPanel.textContent).toContain("1 条记录");
    expect(
      within(exportPanel).getByRole("button", { name: /复制日志摘要/ })
    ).toBeTruthy();
    expect(
      within(exportPanel).getByRole("button", { name: /下载日志 Markdown/ })
    ).toBeTruthy();
    expect(
      within(exportPanel).getByRole("button", { name: /导出日志 CSV/ })
    ).toBeTruthy();
    expect(
      within(insightsPanel).getByRole("link", { name: /AI 复盘洞察/ })
    ).toBeTruthy();

    const aiLink = within(exportPanel).getByRole("link", {
      name: /AI 复盘日志/,
    });
    const href = new URL(
      String(aiLink.getAttribute("href") ?? ""),
      "https://example.test"
    );
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("autoRun")).toBe("1");
    expect(href.searchParams.get("draftText")).toContain("run_failed_review");
    expect(href.searchParams.get("draftText")).not.toContain(
      "run_success_plan"
    );
  });

  it("applies initial run log filters from deep-link state", async () => {
    renderPanel(
      [
        createRun({
          id: "run_failed_plan",
          feature: "planning",
          status: "failed",
          error: "供应商超时",
        }),
        createRun({
          id: "run_completed_review",
          feature: "review",
          status: "completed",
          summary: "正常完成",
        }),
      ],
      {
        initialFilters: {
          searchText: "超时",
          feature: "planning",
          status: "failed",
          providerType: "openai-responses",
        },
      }
    );

    await waitFor(() => {
      expect(screen.getByText("当前显示 1 / 2 条运行记录")).toBeTruthy();
    });
    const href = getRunLogReviewHref();
    expect(href.searchParams.get("draftText")).toContain("run_failed_plan");
    expect(href.searchParams.get("draftText")).not.toContain(
      "run_completed_review"
    );
  });

  it("applies route scope filters from deep-link state and shares them back out", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn(async () => undefined) },
      configurable: true,
    });

    renderPanel(
      [
        createRun({
          id: "run_failed_plan",
          feature: "planning",
          status: "failed",
          error: "供应商超时",
        }),
        createRun({
          id: "run_completed_review",
          feature: "review",
          status: "completed",
          summary: "正常完成",
        }),
      ],
      {
        initialFilters: {
          routeScope: "planning",
          scope: "has-error",
        },
      }
    );

    await waitFor(() => {
      expect(screen.getByText("当前显示 1 / 2 条运行记录")).toBeTruthy();
    });
    const href = getRunLogReviewHref();
    expect(href.searchParams.get("draftText")).toContain("run_failed_plan");
    expect(href.searchParams.get("draftText")).not.toContain(
      "run_completed_review"
    );

    fireEvent.click(screen.getByRole("button", { name: "复制当前视图链接" }));
    await Promise.resolve();

    const copied = (navigator.clipboard.writeText as any).mock.calls.at(-1)?.[0] ?? "";
    expect(copied).toContain("runLogRouteScope=planning");
    expect(copied).toContain("runLogScope=has-error");
  });

  it("applies, saves and deletes run-log presets", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn(async () => undefined) },
      configurable: true,
    });

    const onSaveRunLogPreset = vi.fn(async () => undefined);
    const onOpenRunLogPreset = vi.fn(async () => undefined);
    const onToggleRunLogPresetPinned = vi.fn(async () => undefined);
    const onDeleteRunLogPreset = vi.fn(async () => undefined);
    const runLogPresets: AiRunLogPreset[] = [
      {
        id: "preset-plan-failed",
        label: "规划失败",
        sourceLabel: "计划生成",
        sourceType: "route-scope",
        pinned: false,
        usageCount: 2,
        lastOpenedAt: "2026-05-09T10:10:00.000Z",
        searchText: "timeout",
        feature: "planning",
        status: "failed",
        providerType: "openai-responses",
        routeScope: "planning",
        scope: "has-error",
        createdAt: "2026-05-09T00:00:00.000Z",
        updatedAt: "2026-05-09T00:00:00.000Z",
      },
    ];

    renderPanel(
      [
        createRun({
          id: "run_failed_plan",
          feature: "planning",
          status: "failed",
          error: "供应商超时",
        }),
      ],
      {
        runLogPresets,
        onSaveRunLogPreset,
        onOpenRunLogPreset,
        onToggleRunLogPresetPinned,
        onDeleteRunLogPreset,
      }
    );

    fireEvent.click(screen.getByRole("button", { name: "规划失败" }));
    await waitFor(() => {
      expect(onOpenRunLogPreset).toHaveBeenCalledWith("preset-plan-failed");
    });
    expect(screen.getByText(/已开 2 次/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "复制当前视图链接" }));
    await Promise.resolve();

    const copied = (navigator.clipboard.writeText as any).mock.calls.at(-1)?.[0] ?? "";
    expect(copied).toContain("runLogFeature=planning");
    expect(copied).toContain("runLogStatus=failed");
    expect(copied).toContain("runLogRouteScope=planning");

    fireEvent.change(screen.getByLabelText("预设名称"), {
      target: { value: "我的规划失败" },
    });
    fireEvent.click(screen.getByRole("button", { name: "保存当前视图" }));

    await waitFor(() => {
      expect(onSaveRunLogPreset).toHaveBeenCalledWith({
        label: "我的规划失败",
        presetId: "preset-plan-failed",
        sourceLabel: "计划生成",
        sourceType: "route-scope",
        state: expect.objectContaining({
          searchText: "timeout",
          feature: "planning",
          status: "failed",
          providerType: "openai-responses",
          routeScope: "planning",
          scope: "has-error",
        }),
      });
      expect(scrollState.scrolledElementIds).toContain("ai-run-log-presets");
    });
    const presetPanel = screen.getByTestId("ai-run-log-presets");
    expect(presetPanel.getAttribute("data-focus-target")).toBe("true");
    expect(presetPanel.textContent).toContain("已定位到日志视图预设");

    fireEvent.click(
      screen.getByRole("button", { name: "固定日志预设 规划失败" })
    );
    await waitFor(() => {
      expect(onToggleRunLogPresetPinned).toHaveBeenCalledWith(
        "preset-plan-failed"
      );
    });

    fireEvent.click(
      screen.getByRole("button", { name: "删除日志预设 规划失败" })
    );

    await waitFor(() => {
      expect(onDeleteRunLogPreset).toHaveBeenCalledWith("preset-plan-failed");
    });
  });

  it("shows maintenance reminders for stale and duplicate run-log presets", () => {
    renderPanel(
      [
        createRun({
          id: "run_failed_plan",
          feature: "planning",
          status: "failed",
          error: "供应商超时",
        }),
      ],
      {
        runLogPresets: [
          {
            id: "preset-stale",
            label: "旧规划失败",
            sourceLabel: "计划生成",
            sourceType: "route-scope",
            pinned: false,
            usageCount: 1,
            lastOpenedAt: "2026-04-01T00:00:00.000Z",
            searchText: "timeout",
            feature: "planning",
            status: "failed",
            providerType: "openai-responses",
            routeScope: "planning",
            scope: "has-error",
            createdAt: "2026-04-01T00:00:00.000Z",
            updatedAt: "2026-04-01T00:00:00.000Z",
          },
          {
            id: "preset-provider",
            label: "Provider 失败 · OpenAI",
            sourceLabel: "OpenAI",
            sourceType: "provider-health",
            pinned: true,
            usageCount: 4,
            lastOpenedAt: "2026-05-08T00:00:00.000Z",
            searchText: "供应商超时",
            feature: "all",
            status: "failed",
            providerType: "openai-responses",
            routeScope: "all",
            scope: "all",
            createdAt: "2026-05-01T00:00:00.000Z",
            updatedAt: "2026-05-01T00:00:00.000Z",
          },
          {
            id: "preset-provider-copy",
            label: "OpenAI 失败副本",
            sourceLabel: null,
            sourceType: "manual",
            pinned: false,
            usageCount: 0,
            lastOpenedAt: null,
            searchText: "供应商超时",
            feature: "all",
            status: "failed",
            providerType: "openai-responses",
            routeScope: "all",
            scope: "all",
            createdAt: "2026-05-02T00:00:00.000Z",
            updatedAt: "2026-05-02T00:00:00.000Z",
          },
        ],
      }
    );

    const maintenance = screen.getByTestId("ai-run-log-preset-maintenance");
    expect(maintenance.textContent).toContain("预设维护提醒");
    expect(maintenance.textContent).toContain("2 项");
    expect(maintenance.textContent).toContain("长期未打开");
    expect(maintenance.textContent).toContain("旧规划失败");
    expect(maintenance.textContent).toContain("重复筛选");
    expect(maintenance.textContent).toContain(
      "Provider 失败 · OpenAI / OpenAI 失败副本"
    );
    expect(maintenance.textContent).toContain("执行预览");
    expect(maintenance.textContent).toContain("将移除：旧规划失败");
    expect(maintenance.textContent).toContain("将保留：Provider 失败 · OpenAI");
    expect(maintenance.textContent).toContain("合并后已开 4 次");
  });

  it("can trigger stale cleanup and duplicate merge actions", async () => {
    const onCleanupStaleRunLogPresets = vi.fn();
    const onMergeDuplicateRunLogPresets = vi.fn();
    const onOpenRunLogPreset = vi.fn();

    renderPanel(
      [createRun({ id: "run_failed_plan", feature: "planning", status: "failed" })],
      {
        onCleanupStaleRunLogPresets,
        onMergeDuplicateRunLogPresets,
        onOpenRunLogPreset,
        runLogPresets: [
          {
            id: "preset-stale",
            label: "旧规划失败",
            sourceLabel: "计划生成",
            sourceType: "route-scope",
            pinned: false,
            usageCount: 1,
            lastOpenedAt: "2026-04-01T00:00:00.000Z",
            searchText: "timeout",
            feature: "planning",
            status: "failed",
            providerType: "openai-responses",
            routeScope: "planning",
            scope: "has-error",
            createdAt: "2026-04-01T00:00:00.000Z",
            updatedAt: "2026-04-01T00:00:00.000Z",
          },
          {
            id: "preset-provider",
            label: "Provider 失败 · OpenAI",
            sourceLabel: "OpenAI",
            sourceType: "provider-health",
            pinned: true,
            usageCount: 4,
            lastOpenedAt: "2026-05-08T00:00:00.000Z",
            searchText: "供应商超时",
            feature: "all",
            status: "failed",
            providerType: "openai-responses",
            routeScope: "all",
            scope: "all",
            createdAt: "2026-05-01T00:00:00.000Z",
            updatedAt: "2026-05-01T00:00:00.000Z",
          },
          {
            id: "preset-provider-copy",
            label: "OpenAI 失败副本",
            sourceLabel: null,
            sourceType: "manual",
            pinned: false,
            usageCount: 0,
            lastOpenedAt: null,
            searchText: "供应商超时",
            feature: "all",
            status: "failed",
            providerType: "openai-responses",
            routeScope: "all",
            scope: "all",
            createdAt: "2026-05-02T00:00:00.000Z",
            updatedAt: "2026-05-02T00:00:00.000Z",
          },
        ],
      }
    );

    fireEvent.click(screen.getByRole("button", { name: "清理长期未用预设" }));
    expect(onCleanupStaleRunLogPresets).toHaveBeenCalledTimes(1);

    await waitFor(() => {
      expect(
        screen.getByTestId("ai-run-log-preset-maintenance-result")
      ).toBeTruthy();
    });
    const cleanupResult = screen.getByTestId(
      "ai-run-log-preset-maintenance-result"
    );
    expect(cleanupResult.textContent).toContain("维护结果");
    expect(cleanupResult.textContent).toContain("已移除 1 个长期未用预设");
    expect(cleanupResult.textContent).toContain("旧规划失败");
    expect(scrollState.scrolledElementIds).toContain(
      "ai-run-log-preset-maintenance-result"
    );

    fireEvent.click(screen.getByRole("button", { name: "合并重复筛选" }));
    expect(onMergeDuplicateRunLogPresets).toHaveBeenCalledTimes(1);

    await waitFor(() => {
      expect(
        screen.getByTestId("ai-run-log-preset-maintenance-result")
      ).toBeTruthy();
    });
    const mergeResult = screen.getByTestId(
      "ai-run-log-preset-maintenance-result"
    );
    expect(mergeResult.textContent).toContain("已合并 1 个重复预设副本");
    expect(mergeResult.textContent).toContain("Provider 失败 · OpenAI");
    expect(mergeResult.textContent).toContain("合并后累计已开 4 次");

    fireEvent.click(screen.getByRole("button", { name: "打开保留预设" }));
    expect(onOpenRunLogPreset).toHaveBeenCalledWith("preset-provider");
  });

  it("reacts to updated initial filters after the panel is mounted", async () => {
    const view = renderPanel(
      [
        createRun({
          id: "run_failed_plan",
          feature: "planning",
          status: "failed",
          error: "供应商超时",
        }),
        createRun({
          id: "run_completed_review",
          feature: "review",
          status: "completed",
          summary: "正常完成",
        }),
      ],
      {
        initialFilters: {
          searchText: "",
          feature: "all",
          status: "all",
          providerType: "all",
        },
      }
    );

    await waitFor(() => {
      expect(screen.getByText("当前显示 2 / 2 条运行记录")).toBeTruthy();
    });

    view.rerender(
      <AiRunLogPanel
        runs={[
          createRun({
            id: "run_failed_plan",
            feature: "planning",
            status: "failed",
            error: "供应商超时",
          }),
          createRun({
            id: "run_completed_review",
            feature: "review",
            status: "completed",
            summary: "正常完成",
          }),
        ]}
        activeRunId={null}
        isUndoPending={false}
        isSavingArtifact={false}
        isSavingArtifactFile={false}
        isSavingWorkspaceAsset={false}
        isSavingStructuredRecord={false}
        isRerunningRun={false}
        capturedStructuredRunIds={new Set()}
        onViewPreview={vi.fn()}
        onOpenRun={vi.fn()}
        onReuseRunInput={vi.fn()}
        onRerunRun={vi.fn()}
        onUndoRun={vi.fn()}
        onSaveRunRecipe={vi.fn()}
        onSaveMemoryCard={vi.fn()}
        onSaveStructuredRecord={vi.fn()}
        onSaveArtifact={vi.fn()}
        onSaveArtifactFile={vi.fn()}
        initialFilters={{
          searchText: "超时",
          feature: "planning",
          status: "failed",
          providerType: "openai-responses",
        }}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("当前显示 1 / 2 条运行记录")).toBeTruthy();
    });
  });

  it("adds a per-run AI review entry that carries the run id and failure context", () => {
    renderPanel([
      createRun({
        id: "run_single_failure",
        status: "failed",
        summary: "",
        responseText: null,
        error: "供应商超时",
        operations: [
          {
            kind: "addCustomRecord",
            data: {
              date: "2026-05-01",
              recordType: "debug",
              title: "AI 供应商超时",
              value: null,
              unit: "",
              tags: ["ai", "timeout"],
              notes: "记录超时上下文。",
            },
          },
        ],
      }),
    ]);

    const runReviewLink = screen.getByRole("link", {
      name: /AI 复盘本次运行/,
    });
    const href = new URL(
      String(runReviewLink.getAttribute("href") ?? ""),
      "https://example.test"
    );

    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("autoRun")).toBe("1");
    expect(href.searchParams.get("draftText")).toContain("run_single_failure");
    expect(href.searchParams.get("draftText")).toContain("供应商超时");
    expect(href.searchParams.get("draftText")).toContain("自定义记录");
  });

  it("links file-based runs back to their source file", () => {
    renderPanel(
      [
        createRun({
          id: "run_file_source",
          feature: "file-workflow",
          inputText: "file-workflow:42:根据文件生成推进工作流",
        }),
      ],
      {
        sourceFiles: [
          {
            id: 42,
            filename: "meeting-note.md",
          },
        ],
      }
    );

    expect(screen.getByText(/来源文件 #42 · meeting-note.md/)).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "打开文件" }).getAttribute("href")
    ).toBe("/files?fileId=42");
  });

  it("marks missing source files explicitly instead of showing a normal open action", () => {
    renderPanel([
      createRun({
        id: "run_missing_file_source",
        feature: "file-workflow",
        inputText: "file-workflow:404:根据旧附件生成推进工作流",
      }),
    ]);

    expect(
      screen.getByText(/来源文件 #404 · 当前附件不可用或文件名未加载/)
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "尝试打开" }).getAttribute("href")
    ).toBe("/files?fileId=404");
    expect(screen.queryByRole("link", { name: "打开文件" })).toBeNull();
  });

  it("searches file-based runs by the displayed source filename", async () => {
    renderPanel(
      [
        createRun({
          id: "run_file_source",
          feature: "file-query",
          inputText: "file-query:7:请总结",
        }),
        createRun({
          id: "run_regular",
          feature: "review",
          inputText: "week:普通复盘",
        }),
      ],
      {
        sourceFiles: [
          {
            id: 7,
            filename: "research-notes.txt",
          },
        ],
      }
    );

    fireEvent.change(
      screen.getByPlaceholderText(
        "搜 feature、provider、模型、总结、输入、错误"
      ),
      {
        target: { value: "research-notes" },
      }
    );

    await waitFor(() => {
      expect(screen.getByText("当前显示 1 / 2 条运行记录")).toBeTruthy();
    });
    expect(screen.getByText(/来源文件 #7 · research-notes.txt/)).toBeTruthy();
    expect(screen.queryByText("本周复盘总结")).toBeNull();

    const aiReviewLink = screen.getByRole("link", { name: /AI 复盘日志/ });
    const href = new URL(
      String(aiReviewLink.getAttribute("href") ?? ""),
      "https://example.test"
    );
    expect(href.searchParams.get("draftText")).toContain(
      "文件 #7 research-notes.txt"
    );
  });

  it("saves individual artifacts as file attachments from the run log", () => {
    const onSaveArtifactFile = vi.fn();
    renderPanel(
      [
        createRun({
          id: "run_artifact_file",
          feature: "workflow",
          artifacts: [
            {
              title: "执行摘要",
              content: "第一步完成，第二步待确认。",
            },
          ],
        }),
      ],
      { onSaveArtifactFile }
    );

    fireEvent.click(screen.getByRole("button", { name: "保存为文件" }));

    expect(onSaveArtifactFile).toHaveBeenCalledWith(
      expect.objectContaining({ id: "run_artifact_file" }),
      "执行摘要",
      "第一步完成，第二步待确认。"
    );
  });

  it("saves individual artifacts as records with the run context", () => {
    const onSaveArtifact = vi.fn();
    renderPanel(
      [
        createRun({
          id: "run_artifact_record",
          feature: "workflow",
          artifacts: [
            {
              title: "执行摘要",
              content: "第一步完成，第二步待确认。",
            },
          ],
        }),
      ],
      { onSaveArtifact }
    );

    fireEvent.click(screen.getByRole("button", { name: "保存该步骤" }));

    expect(onSaveArtifact).toHaveBeenCalledWith(
      expect.objectContaining({ id: "run_artifact_record" }),
      "执行摘要",
      "第一步完成，第二步待确认。"
    );
  });

  it("surfaces issue clusters and uses them as a search shortcut", async () => {
    renderPanel([
      createRun({
        id: "run_timeout_1",
        status: "failed",
        error: "供应商超时，请稍后重试",
        updatedAt: "2026-05-01T09:10:00.000Z",
      }),
      createRun({
        id: "run_timeout_2",
        feature: "planning",
        status: "failed",
        error: "Request timeout after 30s",
        updatedAt: "2026-05-01T09:20:00.000Z",
      }),
      createRun({
        id: "run_json_failed",
        status: "failed",
        error: "模型 JSON 解析失败",
        updatedAt: "2026-05-01T09:30:00.000Z",
      }),
    ]);

    const insightsPanel = screen.getByTestId("ai-run-log-insights");
    expect(insightsPanel.textContent).toContain("Top 问题簇");
    expect(insightsPanel.textContent).toContain("供应商超时");
    expect(insightsPanel.textContent).toContain("2 次");
    expect(insightsPanel.textContent).toContain("run_timeout_2");
    expect(insightsPanel.textContent).toContain("run_timeout_1");

    fireEvent.click(
      within(insightsPanel).getByRole("button", { name: "筛选 供应商超时" })
    );

    await waitFor(() => {
      expect(screen.getByText("当前显示 2 / 3 条运行记录")).toBeTruthy();
    });
  });

  it("opens the latest run or preview directly from issue cluster actions", () => {
    const onOpenRun = vi.fn();
    const onViewPreview = vi.fn();
    renderPanel(
      [
        createRun({
          id: "run_timeout_recent",
          status: "failed",
          error: "供应商超时，请稍后重试",
          updatedAt: "2026-05-01T09:20:00.000Z",
        }),
        createRun({
          id: "run_timeout_old",
          status: "failed",
          error: "Request timeout after 30s",
          updatedAt: "2026-05-01T09:10:00.000Z",
        }),
        createRun({
          id: "run_preview_warning",
          status: "preview_ready",
          warnings: ["请确认写入范围"],
          updatedAt: "2026-05-01T09:30:00.000Z",
        }),
      ],
      {
        onOpenRun,
        onViewPreview,
      }
    );

    const insightsPanel = screen.getByTestId("ai-run-log-insights");

    fireEvent.click(
      within(insightsPanel).getByRole("button", {
        name: "打开运行 供应商超时",
      })
    );
    expect(onOpenRun).toHaveBeenCalledWith("run_timeout_recent");

    fireEvent.click(
      within(insightsPanel).getByRole("button", {
        name: "打开预览 审批警告",
      })
    );
    expect(onViewPreview).toHaveBeenCalledWith("run_preview_warning");
  });

  it("focuses issue clusters by provider and feature", async () => {
    renderPanel([
      createRun({
        id: "run_timeout_1",
        feature: "planning",
        status: "failed",
        error: "供应商超时，请稍后重试",
        updatedAt: "2026-05-01T09:10:00.000Z",
      }),
      createRun({
        id: "run_timeout_2",
        feature: "planning",
        status: "failed",
        error: "Request timeout after 30s",
        updatedAt: "2026-05-01T09:20:00.000Z",
      }),
      createRun({
        id: "run_other",
        feature: "review",
        status: "completed",
        summary: "正常完成",
      }),
    ]);

    const insightsPanel = screen.getByTestId("ai-run-log-insights");

    fireEvent.click(
      within(insightsPanel).getByRole("button", {
        name: "聚焦 Feature 供应商超时",
      })
    );
    await waitFor(() => {
      expect(screen.getByText("当前显示 2 / 3 条运行记录")).toBeTruthy();
    });

    fireEvent.click(
      within(insightsPanel).getByRole("button", {
        name: "聚焦 Provider 供应商超时",
      })
    );
    await waitFor(() => {
      expect(screen.getByText("当前显示 2 / 3 条运行记录")).toBeTruthy();
    });
  });
});
