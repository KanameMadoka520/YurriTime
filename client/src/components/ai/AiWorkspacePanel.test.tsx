import * as React from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AiWorkspacePanel } from "./AiWorkspacePanel";
import {
  getDefaultAiWorkspaceAssets,
  type AiWorkspaceAssets,
} from "@/lib/aiWorkspace";

const mocks = vi.hoisted(() => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock("sonner", () => ({
  toast: mocks.toast,
}));

function createWorkspaceAssetsWithPromptPreset(): AiWorkspaceAssets {
  const assets = getDefaultAiWorkspaceAssets();
  return {
    ...assets,
    promptPresets: [
      {
        id: "prompt_1",
        title: "当前提示词",
        target: "memory-question",
        content: "当前内容",
        createdAt: "2026-04-14T08:00:00.000Z",
        sourceFeature: "memory-query",
      },
    ],
  };
}

function createImportFile(name: string, payload: unknown) {
  return new File([JSON.stringify(payload)], name, {
    type: "application/json",
  });
}

function createDeferredText() {
  let resolve!: (value: string) => void;
  const promise = new Promise<string>(innerResolve => {
    resolve = innerResolve;
  });

  return { promise, resolve };
}

function createRunRecipe() {
  return {
    id: "run_recipe_1",
    title: "每周复盘配方",
    feature: "workflow" as const,
    inputText: "week:week:整理本周工作流",
    createdAt: "2026-04-15T08:00:00.000Z",
  };
}

function createBaseProps(
  overrides?: Partial<ComponentProps<typeof AiWorkspacePanel>>
): ComponentProps<typeof AiWorkspacePanel> {
  const workspaceAssets = createWorkspaceAssetsWithPromptPreset();

  return {
    runRecipes: workspaceAssets.runRecipes,
    promptPresets: workspaceAssets.promptPresets,
    previewTemplates: workspaceAssets.previewTemplates,
    memoryCards: workspaceAssets.memoryCards,
    memorySuggestions: [],
    memoryManagementSuggestions: [],
    memoryReviewSuggestions: [],
    memoryFollowUpSuggestions: [],
    memoryTimelineItems: [],
    workspaceAssets,
    automationRules: [],
    runs: [],
    isRunningRecipe: false,
    isCreatingAutomationRule: false,
    isSavingWorkspaceAssets: false,
    canApplyTemplate: false,
    isApplyingTemplate: false,
    onApplyRunRecipe: vi.fn(),
    onRunRecipe: vi.fn(),
    onCreateAutomationRule: vi.fn(),
    onOpenAutomationRuleEditor: vi.fn(),
    onDeleteRunRecipe: vi.fn(),
    onApplyPromptPreset: vi.fn(),
    onDeletePromptPreset: vi.fn(),
    onApplyPreviewTemplate: vi.fn(),
    onDeletePreviewTemplate: vi.fn(),
    onApplyMemoryCard: vi.fn(),
    onOpenRun: vi.fn(),
    onToggleMemoryCardPinned: vi.fn(),
    onToggleMemoryCardArchived: vi.fn(),
    onDeleteMemoryCard: vi.fn(),
    onUpdateMemoryCardTags: vi.fn(),
    onApplyMemoryBulkAction: vi.fn(),
    onReviewMemoryCard: vi.fn(),
    onMarkMemoryCardReviewed: vi.fn(),
    onApplyMemoryToPlanning: vi.fn(),
    onApplyMemoryToWorkflow: vi.fn(),
    onApplyMemoryToRecordPreview: vi.fn(),
    onCreateMemoryAutomationRule: vi.fn(),
    onOpenMemoryAutomationRuleEditor: vi.fn(),
    onApplyMemoryManagementSuggestion: vi.fn(),
    onApplyAllMemoryManagementSuggestions: vi.fn(),
    onSaveMemorySuggestion: vi.fn(),
    workspaceImportProfiles: [],
    workspaceImportHistory: [],
    onImportWorkspaceAssets: vi.fn(),
    onSaveWorkspaceImportProfile: vi.fn(),
    onDeleteWorkspaceImportProfile: vi.fn(),
    onTrimWorkspaceImportHistory: vi.fn(),
    onClearWorkspaceImportHistory: vi.fn(),
    ...overrides,
  };
}

describe("AiWorkspacePanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders workspace inventory export actions and routes AI cleanup through preview", () => {
    render(React.createElement(AiWorkspacePanel, createBaseProps()));

    const inventory = screen.getByTestId("ai-workspace-inventory");
    expect(inventory.textContent).toContain("AI 资产体检");
    expect(inventory.textContent).toContain("当前资产总数 1 项");
    expect(
      within(inventory).getByRole("button", { name: /复制体检摘要/ })
    ).toBeTruthy();
    expect(
      within(inventory).getByRole("button", { name: /下载 Markdown/ })
    ).toBeTruthy();
    expect(
      within(inventory).getByRole("button", { name: /导出 CSV/ })
    ).toBeTruthy();

    const href = new URL(
      String(
        within(inventory)
          .getByRole("link", { name: /AI 整理资产/ })
          .getAttribute("href") ?? ""
      ),
      "https://example.test"
    );
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("autoRun")).toBe("1");
    expect(href.searchParams.get("draftText")).toContain("AI 工作区资产");
    expect(href.searchParams.get("draftText")).toContain("提示词 1/24");
  });

  it("ignores stale workspace import reads after a newer file is selected", async () => {
    const slowPayload = JSON.stringify({
      promptPresets: [
        {
          id: "prompt_slow",
          title: "旧导入提示词",
          target: "memory-question",
          content: "旧文件内容",
          createdAt: "2026-04-15T08:00:00.000Z",
          sourceFeature: "memory-query",
        },
      ],
    });
    const fastPayload = JSON.stringify({
      promptPresets: [
        {
          id: "prompt_fast",
          title: "新导入提示词",
          target: "memory-question",
          content: "新文件内容",
          createdAt: "2026-04-15T08:05:00.000Z",
          sourceFeature: "memory-query",
        },
      ],
    });
    const slowRead = createDeferredText();
    const fastRead = createDeferredText();
    const slowFile = new File([""], "slow-workspace.json", {
      type: "application/json",
    });
    const fastFile = new File([""], "fast-workspace.json", {
      type: "application/json",
    });
    Object.defineProperty(slowFile, "text", {
      configurable: true,
      value: vi.fn(() => slowRead.promise),
    });
    Object.defineProperty(fastFile, "text", {
      configurable: true,
      value: vi.fn(() => fastRead.promise),
    });

    const { container } = render(
      React.createElement(AiWorkspacePanel, createBaseProps())
    );
    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement | null;

    expect(fileInput).not.toBeNull();

    fireEvent.change(fileInput!, {
      target: { files: [slowFile] },
    });
    fireEvent.change(fileInput!, {
      target: { files: [fastFile] },
    });

    fastRead.resolve(fastPayload);

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("fast-workspace.json")).toBeTruthy();
    expect(dialog.textContent).toContain("提示词 1");

    slowRead.resolve(slowPayload);
    await slowRead.promise;
    await Promise.resolve();
    await Promise.resolve();

    expect(within(dialog).getByText("fast-workspace.json")).toBeTruthy();
    expect(screen.queryByText("slow-workspace.json")).toBeNull();
    expect(mocks.toast.error).not.toHaveBeenCalled();
  });

  it("allows replace import to clear a declared empty asset kind", async () => {
    const user = userEvent.setup();
    const onImportWorkspaceAssets = vi.fn().mockResolvedValue(undefined);
    const props = createBaseProps({
      onImportWorkspaceAssets,
    });
    const { container } = render(React.createElement(AiWorkspacePanel, props));
    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement | null;

    expect(fileInput).not.toBeNull();

    const importFile = createImportFile("empty-prompts.json", {
      promptPresets: [],
    });
    fireEvent.change(fileInput!, {
      target: { files: [importFile] },
    });

    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: "替换 AI 工作区" })
    );

    const promptPresetCard = within(dialog)
      .getByText("提示词")
      .closest("button");
    expect(promptPresetCard).not.toBeNull();
    expect(within(dialog).getByText(/可用于清空当前同类资产/)).toBeTruthy();

    await user.click(promptPresetCard!);
    await user.click(within(dialog).getByRole("button", { name: "开始导入" }));

    await waitFor(() => {
      expect(onImportWorkspaceAssets).toHaveBeenCalledWith({
        assets: {
          ...getDefaultAiWorkspaceAssets(),
          promptPresets: [],
        },
        mode: "replace",
        selectedKinds: ["promptPresets"],
        fileName: "empty-prompts.json",
        source: "workspace-assets",
      });
    });
  });

  it("filters unavailable kinds when applying a saved import profile", async () => {
    const user = userEvent.setup();
    const onImportWorkspaceAssets = vi.fn().mockResolvedValue(undefined);
    const props = createBaseProps({
      workspaceImportProfiles: [
        {
          id: "profile_replace_prompt_and_recipe",
          title: "替换提示词和配方",
          selectedKinds: ["promptPresets", "runRecipes"],
          mode: "replace",
          createdAt: "2026-04-15T08:00:00.000Z",
          updatedAt: "2026-04-15T08:00:00.000Z",
        },
      ],
      onImportWorkspaceAssets,
    });
    const { container } = render(React.createElement(AiWorkspacePanel, props));
    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement | null;

    expect(fileInput).not.toBeNull();

    const importFile = createImportFile("profile-empty-prompts.json", {
      promptPresets: [],
    });
    fireEvent.change(fileInput!, {
      target: { files: [importFile] },
    });

    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "应用" }));
    expect(mocks.toast.info).toHaveBeenCalledWith(
      "已忽略当前导入文件中不存在的 AI 资产类型"
    );

    await user.click(within(dialog).getByRole("button", { name: "开始导入" }));

    await waitFor(() => {
      expect(onImportWorkspaceAssets).toHaveBeenCalledWith({
        assets: {
          ...getDefaultAiWorkspaceAssets(),
          promptPresets: [],
        },
        mode: "replace",
        selectedKinds: ["promptPresets"],
        fileName: "profile-empty-prompts.json",
        source: "workspace-assets",
      });
    });
  });

  it("blocks merge import when the selected declared kinds have no importable content", async () => {
    const user = userEvent.setup();
    const onImportWorkspaceAssets = vi.fn().mockResolvedValue(undefined);
    const props = createBaseProps({
      onImportWorkspaceAssets,
    });
    const { container } = render(React.createElement(AiWorkspacePanel, props));
    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement | null;

    expect(fileInput).not.toBeNull();

    const importFile = createImportFile("merge-empty-prompts.json", {
      promptPresets: [],
    });
    fireEvent.change(fileInput!, {
      target: { files: [importFile] },
    });

    const dialog = await screen.findByRole("dialog");
    const promptPresetCard = within(dialog)
      .getByText("提示词")
      .closest("button");

    expect(promptPresetCard).not.toBeNull();
    await user.click(promptPresetCard!);
    await user.click(within(dialog).getByRole("button", { name: "开始导入" }));

    expect(onImportWorkspaceAssets).not.toHaveBeenCalled();
    expect(mocks.toast.error).toHaveBeenCalledWith(
      "当前选择没有可合并的 AI 资产内容"
    );
  });

  it("replays recent import history with normalized kinds and preserved mode", async () => {
    const user = userEvent.setup();
    const onImportWorkspaceAssets = vi.fn().mockResolvedValue(undefined);
    const props = createBaseProps({
      workspaceImportHistory: [
        {
          id: "history_replace_prompt_and_recipe",
          fileName: "previous-workspace.json",
          source: "workspace-bundle",
          mode: "replace",
          selectedKinds: ["promptPresets", "runRecipes"],
          importedTotal: 2,
          resultTotal: 4,
          createdAt: "2026-04-15T08:00:00.000Z",
        },
      ],
      onImportWorkspaceAssets,
    });
    const { container } = render(React.createElement(AiWorkspacePanel, props));
    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement | null;

    expect(fileInput).not.toBeNull();

    const importFile = createImportFile("history-empty-prompts.json", {
      promptPresets: [],
    });
    fireEvent.change(fileInput!, {
      target: { files: [importFile] },
    });

    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: "回填最近一次" })
    );

    expect(mocks.toast.info).toHaveBeenCalledWith(
      "已忽略当前导入文件中不存在的 AI 资产类型"
    );

    await user.click(within(dialog).getByRole("button", { name: "开始导入" }));

    await waitFor(() => {
      expect(onImportWorkspaceAssets).toHaveBeenCalledWith({
        assets: {
          ...getDefaultAiWorkspaceAssets(),
          promptPresets: [],
        },
        mode: "replace",
        selectedKinds: ["promptPresets"],
        fileName: "history-empty-prompts.json",
        source: "workspace-assets",
      });
    });
  });

  it("focuses the newest import history item after an import completes", async () => {
    const user = userEvent.setup();
    const onImportWorkspaceAssets = vi.fn().mockResolvedValue(undefined);
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: scrollIntoView,
    });
    const props = createBaseProps({
      onImportWorkspaceAssets,
    });
    const { container, rerender } = render(
      React.createElement(AiWorkspacePanel, props)
    );
    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement | null;

    expect(fileInput).not.toBeNull();

    const runRecipe = createRunRecipe();
    const importFile = createImportFile("latest-history.json", {
      runRecipes: [runRecipe],
    });
    fireEvent.change(fileInput!, {
      target: { files: [importFile] },
    });

    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "开始导入" }));

    await waitFor(() => {
      expect(onImportWorkspaceAssets).toHaveBeenCalledWith({
        assets: {
          ...getDefaultAiWorkspaceAssets(),
          runRecipes: [runRecipe],
        },
        mode: "merge",
        selectedKinds: ["runRecipes"],
        fileName: "latest-history.json",
        source: "workspace-assets",
      });
    });

    rerender(
      React.createElement(
        AiWorkspacePanel,
        createBaseProps({
          workspaceImportHistory: [
            {
              id: "history_new",
              fileName: "latest-history.json",
              source: "workspace-assets",
              mode: "merge",
              selectedKinds: ["runRecipes"],
              importedTotal: 1,
              resultTotal: 2,
              createdAt: "2026-04-15T09:30:00.000Z",
            },
          ],
          onImportWorkspaceAssets,
        })
      )
    );

    await waitFor(() => {
      expect(scrollIntoView).toHaveBeenCalledWith({
        behavior: "smooth",
        block: "center",
      });
    });
  });

  it("keeps declared empty kinds when a merge profile also selects non-empty kinds", async () => {
    const user = userEvent.setup();
    const onImportWorkspaceAssets = vi.fn().mockResolvedValue(undefined);
    const props = createBaseProps({
      workspaceImportProfiles: [
        {
          id: "profile_merge_prompt_and_recipe",
          title: "合并提示词和配方",
          selectedKinds: ["promptPresets", "runRecipes"],
          mode: "merge",
          createdAt: "2026-04-15T08:00:00.000Z",
          updatedAt: "2026-04-15T08:00:00.000Z",
        },
      ],
      onImportWorkspaceAssets,
    });
    const { container } = render(React.createElement(AiWorkspacePanel, props));
    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement | null;

    expect(fileInput).not.toBeNull();

    const runRecipe = createRunRecipe();
    const importFile = createImportFile("merge-prompts-and-recipes.json", {
      promptPresets: [],
      runRecipes: [runRecipe],
    });
    fireEvent.change(fileInput!, {
      target: { files: [importFile] },
    });

    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "应用" }));
    await user.click(within(dialog).getByRole("button", { name: "开始导入" }));

    await waitFor(() => {
      expect(onImportWorkspaceAssets).toHaveBeenCalledWith({
        assets: {
          ...getDefaultAiWorkspaceAssets(),
          promptPresets: [],
          runRecipes: [runRecipe],
        },
        mode: "merge",
        selectedKinds: ["promptPresets", "runRecipes"],
        fileName: "merge-prompts-and-recipes.json",
        source: "workspace-assets",
      });
    });
    expect(mocks.toast.info).not.toHaveBeenCalledWith(
      "已忽略当前导入文件中不存在的 AI 资产类型"
    );
  });

  it("shows an error when recent import history has no matching kinds in the current file", async () => {
    const user = userEvent.setup();
    const props = createBaseProps({
      workspaceImportHistory: [
        {
          id: "history_memory_only",
          fileName: "memory-only-history.json",
          source: "workspace-bundle",
          mode: "merge",
          selectedKinds: ["memoryCards"],
          importedTotal: 1,
          resultTotal: 2,
          createdAt: "2026-04-15T08:00:00.000Z",
        },
      ],
    });
    const { container } = render(React.createElement(AiWorkspacePanel, props));
    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement | null;

    expect(fileInput).not.toBeNull();

    const importFile = createImportFile("prompt-only.json", {
      promptPresets: [],
    });
    fireEvent.change(fileInput!, {
      target: { files: [importFile] },
    });

    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: "回填最近一次" })
    );

    expect(mocks.toast.error).toHaveBeenCalledWith(
      "当前导入文件中没有匹配这条历史记录的 AI 资产类型"
    );
  });

  it("saves a new profile and edits an existing profile by rehydrating its mode and kinds", async () => {
    const user = userEvent.setup();
    const onSaveWorkspaceImportProfile = vi.fn().mockResolvedValue(undefined);
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: scrollIntoView,
    });
    const props = createBaseProps({
      workspaceImportProfiles: [
        {
          id: "profile_existing",
          title: "旧方案",
          selectedKinds: ["promptPresets"],
          mode: "replace",
          createdAt: "2026-04-15T08:00:00.000Z",
          updatedAt: "2026-04-15T08:00:00.000Z",
        },
      ],
      onSaveWorkspaceImportProfile,
    });
    const { container, rerender } = render(
      React.createElement(AiWorkspacePanel, props)
    );
    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement | null;

    expect(fileInput).not.toBeNull();

    const importFile = createImportFile("save-profile.json", {
      promptPresets: [],
      runRecipes: [createRunRecipe()],
    });
    fireEvent.change(fileInput!, {
      target: { files: [importFile] },
    });

    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: "保存当前方案" })
    );

    await waitFor(() => {
      expect(onSaveWorkspaceImportProfile).toHaveBeenCalledWith({
        title: "合并 · 运行配方",
        selectedKinds: ["runRecipes"],
        mode: "merge",
        profileId: undefined,
      });
    });
    rerender(
      React.createElement(
        AiWorkspacePanel,
        createBaseProps({
          workspaceImportProfiles: [
            {
              id: "profile_new",
              title: "合并 · 运行配方",
              selectedKinds: ["runRecipes"],
              mode: "merge",
              createdAt: "2026-04-15T08:10:00.000Z",
              updatedAt: "2026-04-15T08:10:00.000Z",
            },
            {
              id: "profile_existing",
              title: "旧方案",
              selectedKinds: ["promptPresets"],
              mode: "replace",
              createdAt: "2026-04-15T08:00:00.000Z",
              updatedAt: "2026-04-15T08:00:00.000Z",
            },
          ],
          onSaveWorkspaceImportProfile,
        })
      )
    );
    await waitFor(() => {
      expect(scrollIntoView).toHaveBeenCalledWith({
        behavior: "smooth",
        block: "center",
      });
    });

    const existingProfileRow = within(dialog)
      .getByText("旧方案")
      .closest('[data-workspace-import-profile-id="profile_existing"]');
    expect(existingProfileRow).not.toBeNull();
    await user.click(
      within(existingProfileRow as HTMLElement).getByRole("button", {
        name: "编辑",
      })
    );
    const titleInput = within(dialog).getByLabelText("导入方案标题");
    await user.clear(titleInput);
    await user.type(titleInput, "更新后的方案");
    await user.click(
      within(dialog).getByRole("button", { name: "更新当前方案" })
    );

    await waitFor(() => {
      expect(onSaveWorkspaceImportProfile).toHaveBeenLastCalledWith({
        title: "更新后的方案",
        selectedKinds: ["promptPresets"],
        mode: "replace",
        profileId: "profile_existing",
      });
    });
  });

  it("replays a per-row history selection using the row action", async () => {
    const user = userEvent.setup();
    const onImportWorkspaceAssets = vi.fn().mockResolvedValue(undefined);
    const props = createBaseProps({
      workspaceImportHistory: [
        {
          id: "history_merge_run_recipe",
          fileName: "first-history.json",
          source: "workspace-bundle",
          mode: "merge",
          selectedKinds: ["runRecipes"],
          importedTotal: 1,
          resultTotal: 1,
          createdAt: "2026-04-15T08:00:00.000Z",
        },
        {
          id: "history_replace_prompt_and_recipe",
          fileName: "second-history.json",
          source: "workspace-bundle",
          mode: "replace",
          selectedKinds: ["promptPresets", "runRecipes"],
          importedTotal: 2,
          resultTotal: 2,
          createdAt: "2026-04-15T09:00:00.000Z",
        },
      ],
      onImportWorkspaceAssets,
    });
    const { container } = render(React.createElement(AiWorkspacePanel, props));
    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement | null;

    expect(fileInput).not.toBeNull();

    const runRecipe = createRunRecipe();
    const importFile = createImportFile("row-history.json", {
      promptPresets: [],
      runRecipes: [runRecipe],
    });
    fireEvent.change(fileInput!, {
      target: { files: [importFile] },
    });

    const dialog = await screen.findByRole("dialog");
    const historyRow = within(dialog)
      .getByText("second-history.json")
      .closest("div.rounded-xl");

    expect(historyRow).not.toBeNull();
    await user.click(
      within(historyRow as HTMLElement).getByRole("button", {
        name: "回填选择",
      })
    );

    expect(mocks.toast.info).not.toHaveBeenCalledWith(
      "已忽略当前导入文件中不存在的 AI 资产类型"
    );

    await user.click(within(dialog).getByRole("button", { name: "开始导入" }));

    await waitFor(() => {
      expect(onImportWorkspaceAssets).toHaveBeenCalledWith({
        assets: {
          ...getDefaultAiWorkspaceAssets(),
          promptPresets: [],
          runRecipes: [runRecipe],
        },
        mode: "replace",
        selectedKinds: ["promptPresets", "runRecipes"],
        fileName: "row-history.json",
        source: "workspace-assets",
      });
    });
  });

  it("deletes profiles and triggers import history governance actions", async () => {
    const user = userEvent.setup();
    const onDeleteWorkspaceImportProfile = vi.fn().mockResolvedValue(undefined);
    const onTrimWorkspaceImportHistory = vi.fn().mockResolvedValue(undefined);
    const onClearWorkspaceImportHistory = vi.fn().mockResolvedValue(undefined);
    const props = createBaseProps({
      workspaceImportProfiles: [
        {
          id: "profile_existing",
          title: "旧方案",
          selectedKinds: ["runRecipes"],
          mode: "merge",
          createdAt: "2026-04-15T08:00:00.000Z",
          updatedAt: "2026-04-15T08:00:00.000Z",
        },
      ],
      workspaceImportHistory: [
        {
          id: "history_1",
          fileName: "workspace.json",
          source: "workspace-bundle",
          mode: "merge",
          selectedKinds: ["runRecipes"],
          importedTotal: 1,
          resultTotal: 1,
          createdAt: "2026-04-15T08:00:00.000Z",
        },
      ],
      onDeleteWorkspaceImportProfile,
      onTrimWorkspaceImportHistory,
      onClearWorkspaceImportHistory,
    });
    const { container } = render(React.createElement(AiWorkspacePanel, props));
    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement | null;

    expect(fileInput).not.toBeNull();

    const importFile = createImportFile("history-controls.json", {
      runRecipes: [createRunRecipe()],
    });
    fireEvent.change(fileInput!, {
      target: { files: [importFile] },
    });

    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "删除" }));
    await user.click(
      within(dialog).getByRole("button", { name: "仅保留最近 5 条" })
    );
    await user.click(within(dialog).getByRole("button", { name: "清空历史" }));

    expect(onDeleteWorkspaceImportProfile).toHaveBeenCalledWith(
      "profile_existing"
    );
    expect(onTrimWorkspaceImportHistory).toHaveBeenCalledWith(5);
    expect(onClearWorkspaceImportHistory).toHaveBeenCalledTimes(1);
  });
});
