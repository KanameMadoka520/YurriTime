import * as React from "react";
import type { ChangeEvent, ReactNode } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AI_PLAYBOOK_FAVORITES_KEY } from "@/lib/aiPlaybookFavorites";
import { AI_PLAYBOOK_ROUTINES_KEY } from "@/lib/aiPlaybookRoutines";
import {
  AI_RUN_LOG_PRESETS_KEY,
  serializeAiRunLogPresets,
} from "@/lib/aiRunLogPresets";
import { buildStructuredCustomRecordNotes } from "@/lib/customRecordTemplates";
import GlobalCommandPalette from "./GlobalCommandPalette";

const mocks = vi.hoisted(() => ({
  setLocation: vi.fn(),
  onOpenChange: vi.fn(),
  notificationItems: [] as unknown[],
  runs: [] as unknown[],
  customRecords: [] as unknown[],
  files: [] as unknown[],
  problems: [] as unknown[],
  contests: [] as unknown[],
  pomodoros: [] as unknown[],
  sleepRecords: [] as unknown[],
  scheduleBlocks: [] as unknown[],
  settingsValuesByKey: {} as Record<string, string | null>,
  settingsSetData: vi.fn(),
  settingsSetMutate: vi.fn(),
}));

type ChildrenProps = {
  children?: ReactNode;
  className?: string;
};

vi.mock("wouter", () => ({
  useLocation: () => ["/", mocks.setLocation] as const,
}));

vi.mock("@/hooks/useNotificationCenter", () => ({
  useNotificationCenter: () => ({
    items: mocks.notificationItems,
    unreadCount: 0,
    isLoading: false,
    isSaving: false,
    markRead: vi.fn(),
    markAllRead: vi.fn(),
    markManyRead: vi.fn(),
  }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      settings: {
        get: {
          setData: mocks.settingsSetData,
        },
      },
    }),
    ai: {
      listRuns: {
        useQuery: () => ({ data: mocks.runs }),
      },
    },
    customRecord: {
      list: {
        useQuery: () => ({ data: mocks.customRecords }),
      },
    },
    file: {
      list: {
        useQuery: () => ({ data: mocks.files }),
      },
    },
    problem: {
      list: {
        useQuery: () => ({ data: mocks.problems }),
      },
    },
    contest: {
      list: {
        useQuery: () => ({ data: mocks.contests }),
      },
    },
    pomodoro: {
      list: {
        useQuery: () => ({ data: mocks.pomodoros }),
      },
    },
    sleep: {
      list: {
        useQuery: () => ({ data: mocks.sleepRecords }),
      },
    },
    schedule: {
      list: {
        useQuery: () => ({ data: mocks.scheduleBlocks }),
      },
    },
    settings: {
      get: {
        useQuery: (input?: { key?: string }) => ({
          data: input?.key
            ? (mocks.settingsValuesByKey[input.key] ?? null)
            : null,
        }),
      },
      set: {
        useMutation: () => ({
          mutate: mocks.settingsSetMutate,
        }),
      },
    },
  },
}));

vi.mock("@/components/ui/command", async () => {
  const ReactModule = await import("react");

  return {
    CommandDialog: ({
      open,
      title,
      children,
    }: ChildrenProps & { open?: boolean; title?: string }) =>
      open
        ? ReactModule.createElement(
            "section",
            { "aria-label": title ?? "命令面板" },
            children
          )
        : null,
    CommandInput: ({
      value,
      onValueChange,
      placeholder,
    }: {
      value?: string;
      onValueChange?: (value: string) => void;
      placeholder?: string;
    }) =>
      ReactModule.createElement("input", {
        value: value ?? "",
        placeholder,
        onChange: (event: ChangeEvent<HTMLInputElement>) =>
          onValueChange?.(event.currentTarget.value),
      }),
    CommandList: ({ children }: ChildrenProps) =>
      ReactModule.createElement("div", null, children),
    CommandEmpty: ({ children }: ChildrenProps) =>
      ReactModule.createElement("div", null, children),
    CommandGroup: ({
      heading,
      children,
    }: ChildrenProps & { heading?: string }) =>
      ReactModule.createElement(
        "section",
        { "aria-label": heading ?? "命令组" },
        children
      ),
    CommandItem: ({
      children,
      onSelect,
      value,
    }: ChildrenProps & {
      onSelect?: (value: string) => void;
      value?: string;
    }) =>
      ReactModule.createElement(
        "button",
        {
          type: "button",
          "data-value": value ?? "",
          onClick: () => onSelect?.(value ?? ""),
        },
        children
      ),
    CommandSeparator: () => ReactModule.createElement("hr"),
    CommandShortcut: ({ children }: ChildrenProps) =>
      ReactModule.createElement("span", null, children),
  };
});

function renderPalette() {
  return render(
    <GlobalCommandPalette open={true} onOpenChange={mocks.onOpenChange} />
  );
}

function getLastNavigatedHref() {
  return String(mocks.setLocation.mock.calls.at(-1)?.[0] ?? "");
}

function getLastNavigatedUrl() {
  return new URL(getLastNavigatedHref(), "https://example.test");
}

function clickQuickAction(name: RegExp) {
  renderPalette();
  fireEvent.click(screen.getByRole("button", { name }));
  return getLastNavigatedUrl();
}

function expectAiRouteParams(
  href: URL,
  expectedParams: Record<string, string>,
  expectedKeys = Object.keys(expectedParams)
) {
  expect(href.pathname).toBe("/ai");
  expect(Array.from(href.searchParams.keys()).sort()).toEqual(
    [...expectedKeys].sort()
  );
  for (const [key, value] of Object.entries(expectedParams)) {
    expect(href.searchParams.get(key)).toBe(value);
  }
}

function expectClosedBeforeNavigation() {
  expect(mocks.onOpenChange).toHaveBeenCalledWith(false);
  const closeOrder = mocks.onOpenChange.mock.invocationCallOrder.at(-1) ?? 0;
  const navigationOrder =
    mocks.setLocation.mock.invocationCallOrder.at(-1) ?? 0;
  expect(closeOrder).toBeGreaterThan(0);
  expect(navigationOrder).toBeGreaterThan(0);
  expect(closeOrder).toBeLessThan(navigationOrder);
}

describe("GlobalCommandPalette AI route flows", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.notificationItems = [];
    mocks.runs = [];
    mocks.customRecords = [];
    mocks.files = [];
    mocks.problems = [];
    mocks.contests = [];
    mocks.pomodoros = [];
    mocks.sleepRecords = [];
    mocks.scheduleBlocks = [];
    mocks.settingsValuesByKey = {};
  });

  it("renders saved AI favorites in a dedicated command group and routes through the shared action href", () => {
    mocks.settingsValuesByKey[AI_PLAYBOOK_FAVORITES_KEY] = JSON.stringify([
      "quick-ai-memory",
      "quick-ai-review",
    ]);

    renderPalette();

    const favoritesGroup = screen.getByLabelText("收藏的 AI 动作");
    const memoryFavorite = within(favoritesGroup).getByRole("button", {
      name: /AI 趋势问答/,
    });
    const reviewFavorite = within(favoritesGroup).getByRole("button", {
      name: /生成 AI 复盘/,
    });
    expect(memoryFavorite).toBeTruthy();
    expect(reviewFavorite).toBeTruthy();
    expect(memoryFavorite.getAttribute("data-value")).toContain("记忆");
    expect(reviewFavorite.getAttribute("data-value")).toContain("周报");

    fireEvent.click(memoryFavorite);

    const href = getLastNavigatedUrl();
    expectAiRouteParams(href, {
      section: "ai-memory-file",
      memoryQuestion: "我最近两周最值得复盘的变化是什么？",
      action: "memory-query",
      autoRun: "1",
    });
    expectClosedBeforeNavigation();
  });

  it("keeps favorited AI actions out of the generic quick action group", () => {
    mocks.settingsValuesByKey[AI_PLAYBOOK_FAVORITES_KEY] = JSON.stringify([
      "quick-ai-memory",
    ]);

    renderPalette();

    const quickGroup = screen.getByLabelText("快速动作");
    expect(
      within(quickGroup).queryByRole("button", { name: /AI 趋势问答/ })
    ).toBeNull();
    expect(
      within(screen.getByLabelText("收藏的 AI 动作")).getByRole("button", {
        name: /AI 趋势问答/,
      })
    ).toBeTruthy();
  });

  it("surfaces enabled AI routine steps without batch execution", () => {
    mocks.settingsValuesByKey[AI_PLAYBOOK_ROUTINES_KEY] = JSON.stringify([
      {
        id: "routine-morning",
        label: "晨间启动",
        description: "先趋势再规划",
        actionIds: ["quick-ai-memory", "quick-project-plan"],
        enabled: true,
        createdAt: "2026-04-30T10:00:00.000Z",
        updatedAt: "2026-04-30T10:00:00.000Z",
      },
      {
        id: "routine-disabled",
        label: "停用例程",
        description: "",
        actionIds: ["quick-ai-review"],
        enabled: false,
        createdAt: "2026-04-30T10:00:00.000Z",
        updatedAt: "2026-04-30T10:00:00.000Z",
      },
    ]);

    renderPalette();

    const routineGroup = screen.getByLabelText("AI 例程");
    expect(
      within(routineGroup).getByRole("button", {
        name: /晨间启动 · AI 趋势问答/,
      })
    ).toBeTruthy();
    expect(routineGroup.textContent).not.toContain("停用例程");

    fireEvent.click(
      within(routineGroup).getByRole("button", {
        name: /晨间启动 · 项目 AI 规划/,
      })
    );

    const href = getLastNavigatedUrl();
    expectAiRouteParams(
      href,
      {
        section: "ai-review-planning",
        planHorizon: "week",
        action: "planning",
        autoRun: "1",
      },
      ["section", "planHorizon", "planGoal", "action", "autoRun"]
    );
    expectClosedBeforeNavigation();
  });

  it("ignores invalid saved AI favorite ids and keeps normal AI shortcuts available", () => {
    mocks.settingsValuesByKey[AI_PLAYBOOK_FAVORITES_KEY] = JSON.stringify([
      "missing-action",
    ]);

    renderPalette();

    expect(screen.queryByLabelText("收藏的 AI 动作")).toBeNull();
    expect(
      within(screen.getByLabelText("快速动作")).getByRole("button", {
        name: /AI 趋势问答/,
      })
    ).toBeTruthy();
  });

  it("routes a favorite latest-file AI action with current file context", () => {
    mocks.settingsValuesByKey[AI_PLAYBOOK_FAVORITES_KEY] = JSON.stringify([
      "quick-file-question",
    ]);
    mocks.files = [
      {
        id: 3,
        filename: "old.md",
        createdAt: "2026-04-20T08:00:00.000Z",
      },
      {
        id: 8,
        filename: "latest.pdf",
        createdAt: "2026-04-22T08:00:00.000Z",
      },
      {
        id: 0,
        filename: "invalid-newer.pdf",
        createdAt: "2026-04-23T08:00:00.000Z",
      },
    ];

    renderPalette();

    fireEvent.click(
      within(screen.getByLabelText("收藏的 AI 动作")).getByRole("button", {
        name: /询问最新文件/,
      })
    );

    const href = getLastNavigatedUrl();
    expectAiRouteParams(
      href,
      {
        section: "ai-memory-file",
        fileId: "8",
        action: "file-query",
        autoRun: "1",
      },
      ["section", "fileId", "fileQuestion", "action", "autoRun"]
    );
    expect(href.searchParams.get("fileQuestion")?.trim()).toBeTruthy();
    expectClosedBeforeNavigation();
  });

  it("routes the pending approval shortcut to the first preview-ready run", () => {
    mocks.runs = [
      {
        id: "run_completed",
        feature: "review",
        status: "completed",
        summary: "completed run",
        responseText: "",
        inputText: "",
        createdAt: "2026-04-20T08:00:00.000Z",
        provider: {
          providerLabel: "Mock",
          model: "mock-model",
        },
      },
      {
        id: "run_preview_1",
        feature: "planning",
        status: "preview_ready",
        summary: "first pending run",
        responseText: "",
        inputText: "",
        createdAt: "2026-04-21T08:00:00.000Z",
        provider: {
          providerLabel: "Mock",
          model: "mock-model",
        },
      },
      {
        id: "run_preview_2",
        feature: "alerts",
        status: "preview_ready",
        summary: "second pending run",
        responseText: "",
        inputText: "",
        createdAt: "2026-04-22T08:00:00.000Z",
        provider: {
          providerLabel: "Mock",
          model: "mock-model",
        },
      },
    ];

    renderPalette();

    fireEvent.click(screen.getByRole("button", { name: /打开待审批/ }));

    expect(getLastNavigatedHref()).toBe("/ai?runId=run_preview_1");
    expectClosedBeforeNavigation();
  });

  it("routes the pending approval shortcut to the oldest preview-ready run when runs are unsorted", () => {
    mocks.runs = [
      {
        id: "run_preview_newer",
        feature: "alerts",
        status: "preview_ready",
        summary: "newer pending run",
        responseText: "",
        inputText: "",
        createdAt: "2026-04-22T08:00:00.000Z",
        provider: {
          providerLabel: "Mock",
          model: "mock-model",
        },
      },
      {
        id: "run_preview_older",
        feature: "planning",
        status: "preview_ready",
        summary: "older pending run",
        responseText: "",
        inputText: "",
        createdAt: "2026-04-21T08:00:00.000Z",
        provider: {
          providerLabel: "Mock",
          model: "mock-model",
        },
      },
    ];

    renderPalette();

    fireEvent.click(screen.getByRole("button", { name: /打开待审批/ }));

    expect(getLastNavigatedHref()).toBe("/ai?runId=run_preview_older");
    expectClosedBeforeNavigation();
  });

  it("routes the pending approval shortcut to the inbox when no preview is waiting", () => {
    mocks.runs = [
      {
        id: "run_completed",
        feature: "review",
        status: "completed",
        summary: "completed run",
        responseText: "",
        inputText: "",
        createdAt: "2026-04-20T08:00:00.000Z",
        provider: {
          providerLabel: "Mock",
          model: "mock-model",
        },
      },
    ];

    renderPalette();

    fireEvent.click(screen.getByRole("button", { name: /打开待审批/ }));

    expect(getLastNavigatedHref()).toBe("/ai?section=ai-approval-inbox");
    expectClosedBeforeNavigation();
  });

  it("routes the AI review shortcut to weekly review auto-run", () => {
    const href = clickQuickAction(/生成 AI 复盘/);

    expectAiRouteParams(href, {
      section: "ai-review-planning",
      reviewPeriod: "week",
      action: "review",
      autoRun: "1",
    });
    expectClosedBeforeNavigation();
  });

  it("routes AI governance shortcut to run insights", () => {
    const href = clickQuickAction(/打开 AI 运行洞察/);
    expectAiRouteParams(
      href,
      {
        section: "ai-run-log",
      },
      ["section"]
    );
    expectClosedBeforeNavigation();
  });

  it("shows saved AI run-log presets as quick actions", () => {
    mocks.settingsValuesByKey[AI_RUN_LOG_PRESETS_KEY] = serializeAiRunLogPresets([
      {
        id: "preset-plan-failed",
        label: "规划失败",
        sourceLabel: "计划生成",
        sourceType: "route-scope",
        pinned: true,
        usageCount: 3,
        lastOpenedAt: "2026-05-09T10:00:00.000Z",
        searchText: "timeout",
        feature: "planning",
        status: "failed",
        providerType: "openai-responses",
        routeScope: "planning",
        scope: "has-error",
        createdAt: "2026-05-09T00:00:00.000Z",
        updatedAt: "2026-05-09T00:00:00.000Z",
      },
    ]);

    renderPalette();
    expect(
      screen.getByRole("button", {
        name: /运行日志预设 · 规划失败.*能力域 · 计划生成/,
      })
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: /运行日志预设 · 规划失败/ })
    );
    const href = getLastNavigatedUrl();
    expectAiRouteParams(href, {
      section: "ai-run-log",
      runLogSearch: "timeout",
      runLogFeature: "planning",
      runLogStatus: "failed",
      runLogProviderType: "openai-responses",
      runLogRouteScope: "planning",
      runLogScope: "has-error",
    });
    expect(mocks.settingsSetData).toHaveBeenCalled();
    expect(mocks.settingsSetMutate).toHaveBeenCalledWith({
      key: AI_RUN_LOG_PRESETS_KEY,
      value: expect.stringContaining("\"usageCount\":4"),
    });
    expectClosedBeforeNavigation();
  });

  it("routes AI governance overview shortcut to the dashboard anchor", () => {
    const href = clickQuickAction(/打开 AI 治理概览/);

    expect(href.pathname).toBe("/");
    expect(href.hash).toBe("#dashboard-ai-governance");
    expectClosedBeforeNavigation();
  });

  it("routes AI governance shortcut to workspace inventory", () => {
    const href = clickQuickAction(/打开 AI 资产体检/);
    expectAiRouteParams(
      href,
      {
        section: "ai-workspace-assets",
      },
      ["section"]
    );
    expectClosedBeforeNavigation();
  });

  it("routes AI governance record template shortcuts to custom records", () => {
    renderPalette();

    const quickGroup = screen.getByLabelText("快速动作");
    const snapshotAction = within(quickGroup).getByRole("button", {
      name: /新建 AI 治理快照/,
    });
    const actionPlanAction = within(quickGroup).getByRole("button", {
      name: /新建 AI 治理处置计划/,
    });
    const providerHealthAction = within(quickGroup).getByRole("button", {
      name: /新建 Provider 健康报告/,
    });

    expect(snapshotAction.textContent).toContain("记录模板");
    expect(actionPlanAction.textContent).toContain("记录模板");
    expect(providerHealthAction.textContent).toContain("记录模板");

    fireEvent.click(providerHealthAction);

    const href = getLastNavigatedUrl();
    expect(href.pathname).toBe("/records");
    expect(href.searchParams.get("templateId")).toBe(
      "starter_ai_provider_health_report"
    );
    expectClosedBeforeNavigation();
  });

  it("routes the project planning shortcut to weekly planning auto-run", () => {
    const href = clickQuickAction(/项目 AI 规划/);

    expectAiRouteParams(
      href,
      {
        section: "ai-review-planning",
        planHorizon: "week",
        action: "planning",
        autoRun: "1",
      },
      ["section", "planHorizon", "planGoal", "action", "autoRun"]
    );
    expect(href.searchParams.get("planGoal")?.trim()).toBeTruthy();
    expectClosedBeforeNavigation();
  });

  it("labels the plan evidence shortcut as a record template and routes to records", () => {
    renderPalette();

    const quickGroup = screen.getByLabelText("快速动作");
    const evidenceAction = within(quickGroup).getByRole("button", {
      name: /补记计划证据/,
    });

    expect(evidenceAction.textContent).toContain("记录模板");
    expect(evidenceAction.textContent).toContain("不会自动调用 AI");
    expect(evidenceAction.getAttribute("data-value")).toContain("记录模板");

    fireEvent.click(evidenceAction);

    const href = getLastNavigatedUrl();
    expect(href.pathname).toBe("/records");
    expect(href.searchParams.get("templateId")).toBe(
      "starter_ai_plan_evidence"
    );
    expect(href.searchParams.get("field.evidence_status")).toBe("partial");
    expectClosedBeforeNavigation();
  });

  it("routes the evidence gap shortcut to a prefilled search center query", () => {
    renderPalette();

    const quickGroup = screen.getByLabelText("快速动作");
    const gapAction = within(quickGroup).getByRole("button", {
      name: /查找证据缺口/,
    });

    expect(gapAction.textContent).toContain("搜索");
    expect(gapAction.textContent).toContain("搜索中心");

    fireEvent.click(gapAction);

    const href = getLastNavigatedUrl();
    expect(href.pathname).toBe("/search");
    expect(href.searchParams.get("q")).toBe("证据缺口");
    expectClosedBeforeNavigation();
  });

  it("routes the next evidence gap shortcut to the highest-priority fill template", () => {
    mocks.customRecords = [
      {
        id: 71,
        date: "2026-04-20",
        createdAt: "2026-04-20T08:00:00.000Z",
        title: "AI 执行证据：只缺产物",
        recordType: "ai-plan-evidence",
        value: 70,
        unit: "%",
        tags: ["ai", "plan-evidence"],
        notes: buildStructuredCustomRecordNotes(
          {
            id: "starter_ai_plan_evidence",
            name: "AI 计划执行证据",
            description: "",
            recordType: "ai-plan-evidence",
            defaultTitle: "AI 执行证据",
            defaultUnit: "%",
            defaultTags: ["ai", "plan-evidence"],
            fields: [],
          },
          {
            verification_method: "人工验收",
            artifact_ref: "",
          },
          ""
        ),
      },
      {
        id: 72,
        date: "2026-04-21",
        createdAt: "2026-04-21T08:00:00.000Z",
        title: "AI 执行证据：双缺口",
        recordType: "ai-plan-evidence",
        value: null,
        unit: "%",
        tags: ["ai", "plan-evidence"],
        notes: buildStructuredCustomRecordNotes(
          {
            id: "starter_ai_plan_evidence",
            name: "AI 计划执行证据",
            description: "",
            recordType: "ai-plan-evidence",
            defaultTitle: "AI 执行证据",
            defaultUnit: "%",
            defaultTags: ["ai", "plan-evidence"],
            fields: [],
          },
          {
            verification_method: "",
            artifact_ref: "",
          },
          ""
        ),
      },
    ];
    renderPalette();

    const quickGroup = screen.getByLabelText("快速动作");
    const nextGapAction = within(quickGroup).getByRole("button", {
      name: /处理证据缺口/,
    });

    expect(nextGapAction.textContent).toContain("AI 执行证据：双缺口");
    expect(nextGapAction.textContent).toContain("最高优先级");
    expect(nextGapAction.textContent).toContain("极高风险");
    expect(nextGapAction.textContent).toContain("长期积压");
    expect(nextGapAction.textContent).toContain("缺少验证方式和证据产物");
    expect(nextGapAction.getAttribute("data-value")).toContain("缺产物");

    const triageAction = within(quickGroup).getByRole("button", {
      name: /生成证据缺口补齐计划/,
    });
    expect(triageAction.textContent).toContain("证据债务");
    expect(triageAction.textContent).toContain("汇总 2 条证据缺口");
    expect(triageAction.textContent).toContain("AI 补证据");

    const dailyWorklistAction = within(quickGroup).getByRole("button", {
      name: /生成今日补证据清单/,
    });
    expect(dailyWorklistAction.textContent).toContain("今日清单");
    expect(dailyWorklistAction.getAttribute("data-value")).toContain("SLA");
    expect(dailyWorklistAction.getAttribute("data-value")).toContain("超期");

    const sprintAction = within(quickGroup).getByRole("button", {
      name: /生成15分钟冲刺/,
    });
    expect(sprintAction.textContent).toContain("15 分钟冲刺");
    expect(sprintAction.getAttribute("data-value")).toContain("sprint");
    expect(sprintAction.getAttribute("data-value")).toContain("冲刺");

    const highRiskTriageAction = within(quickGroup).getByRole("button", {
      name: /生成高风险证据计划/,
    });
    expect(highRiskTriageAction.textContent).toContain("高风险");
    expect(highRiskTriageAction.getAttribute("data-value")).toContain(
      "极高风险"
    );

    const staleTriageAction = within(quickGroup).getByRole("button", {
      name: /生成长期积压清理计划/,
    });
    expect(staleTriageAction.textContent).toContain("长期积压");
    expect(staleTriageAction.getAttribute("data-value")).toContain("最久");

    const needsConfirmationAction = within(quickGroup).getByRole("button", {
      name: /查看待确认证据/,
    });
    expect(needsConfirmationAction.textContent).toContain("待确认 2 条");
    expect(needsConfirmationAction.textContent).toContain("必须确认 1 条");
    expect(needsConfirmationAction.getAttribute("data-value")).toContain(
      "需要确认"
    );

    const confirmationQuestionsAction = within(quickGroup).getByRole("button", {
      name: /生成待确认问题包/,
    });
    expect(confirmationQuestionsAction.textContent).toContain("问题包");
    expect(confirmationQuestionsAction.getAttribute("data-value")).toContain(
      "确认问题"
    );

    const oldestGapAction = within(quickGroup).getByRole("button", {
      name: /处理最久积压证据/,
    });
    expect(oldestGapAction.textContent).toContain("AI 执行证据：只缺产物");
    expect(oldestGapAction.textContent).toContain("长期积压");

    const oldestAiHelpAction = within(quickGroup).getByRole("button", {
      name: /AI 帮补最久积压证据/,
    });
    expect(oldestAiHelpAction.textContent).toContain("AI 执行证据：只缺产物");
    expect(oldestAiHelpAction.textContent).toContain("AI 补证据");

    fireEvent.click(triageAction);

    const triageHref = getLastNavigatedUrl();
    expect(triageHref.pathname).toBe("/ai");
    expect(triageHref.searchParams.get("action")).toBe("inbox-preview");
    expect(triageHref.searchParams.get("autoRun")).toBe("1");
    expect(triageHref.searchParams.get("draftText")).toContain(
      "队列范围：全部 2 条"
    );
    expect(triageHref.searchParams.get("draftText")).toContain(
      "AI 执行证据：双缺口"
    );
    expectClosedBeforeNavigation();

    mocks.setLocation.mockClear();
    mocks.onOpenChange.mockClear();

    fireEvent.click(dailyWorklistAction);

    const dailyHref = getLastNavigatedUrl();
    expect(dailyHref.pathname).toBe("/ai");
    expect(dailyHref.searchParams.get("draftText")).toContain(
      "今日清单：优先 2/2 条"
    );
    expect(dailyHref.searchParams.get("draftText")).toContain("今日执行清单");
    expectClosedBeforeNavigation();

    mocks.setLocation.mockClear();
    mocks.onOpenChange.mockClear();

    fireEvent.click(sprintAction);

    const sprintHref = getLastNavigatedUrl();
    expect(sprintHref.pathname).toBe("/ai");
    expect(sprintHref.searchParams.get("draftText")).toContain(
      "15 分钟内可完成的冲刺计划"
    );
    expect(sprintHref.searchParams.get("draftText")).toContain(
      "预计总计 15 分钟"
    );
    expectClosedBeforeNavigation();

    mocks.setLocation.mockClear();
    mocks.onOpenChange.mockClear();

    fireEvent.click(highRiskTriageAction);

    const highRiskHref = getLastNavigatedUrl();
    expect(highRiskHref.pathname).toBe("/ai");
    expect(highRiskHref.searchParams.get("draftText")).toContain(
      "高风险优先补证据计划"
    );
    expect(highRiskHref.searchParams.get("draftText")).toContain(
      "队列范围：高风险 2/2 条"
    );
    expectClosedBeforeNavigation();

    mocks.setLocation.mockClear();
    mocks.onOpenChange.mockClear();

    fireEvent.click(staleTriageAction);

    const staleHref = getLastNavigatedUrl();
    expect(staleHref.pathname).toBe("/ai");
    expect(staleHref.searchParams.get("draftText")).toContain(
      "长期积压清理计划"
    );
    expect(staleHref.searchParams.get("draftText")).toContain(
      "队列范围：长期积压 2/2 条"
    );
    expectClosedBeforeNavigation();

    mocks.setLocation.mockClear();
    mocks.onOpenChange.mockClear();

    fireEvent.click(needsConfirmationAction);

    const needsConfirmationHref = getLastNavigatedUrl();
    expect(needsConfirmationHref.pathname).toBe("/search");
    expect(needsConfirmationHref.searchParams.get("q")).toBe("待确认");
    expect(needsConfirmationHref.searchParams.get("section")).toBe(
      "evidence-gaps"
    );
    expectClosedBeforeNavigation();

    mocks.setLocation.mockClear();
    mocks.onOpenChange.mockClear();

    fireEvent.click(confirmationQuestionsAction);

    const confirmationQuestionsHref = getLastNavigatedUrl();
    expect(confirmationQuestionsHref.pathname).toBe("/ai");
    expect(confirmationQuestionsHref.searchParams.get("draftText")).toContain(
      "待确认问题包"
    );
    expectClosedBeforeNavigation();

    mocks.setLocation.mockClear();
    mocks.onOpenChange.mockClear();

    fireEvent.click(oldestGapAction);

    const oldestHref = getLastNavigatedUrl();
    expect(oldestHref.pathname).toBe("/records");
    expect(oldestHref.searchParams.get("templateId")).toBe(
      "starter_ai_plan_evidence"
    );
    expect(oldestHref.searchParams.get("field.evidence_result")).toContain(
      "AI 执行证据：只缺产物"
    );
    expectClosedBeforeNavigation();

    mocks.setLocation.mockClear();
    mocks.onOpenChange.mockClear();

    fireEvent.click(oldestAiHelpAction);

    const oldestAiHelpHref = getLastNavigatedUrl();
    expect(oldestAiHelpHref.pathname).toBe("/ai");
    expect(oldestAiHelpHref.searchParams.get("action")).toBe("inbox-preview");
    expect(oldestAiHelpHref.searchParams.get("autoRun")).toBe("1");
    expect(oldestAiHelpHref.searchParams.get("draftText")).toContain(
      "AI 执行证据：只缺产物"
    );
    expectClosedBeforeNavigation();

    mocks.setLocation.mockClear();
    mocks.onOpenChange.mockClear();

    fireEvent.click(nextGapAction);

    const href = getLastNavigatedUrl();
    expect(href.pathname).toBe("/records");
    expect(href.searchParams.get("templateId")).toBe(
      "starter_ai_plan_evidence"
    );
    expect(href.searchParams.get("field.next_gap")).toContain(
      "缺少验证方式和证据产物"
    );
    expect(href.searchParams.get("field.evidence_result")).toContain(
      "AI 执行证据：双缺口"
    );
    expectClosedBeforeNavigation();
  });

  it("carries the current command query into the full search center", () => {
    renderPalette();

    fireEvent.change(
      screen.getByPlaceholderText(/搜索页面、记录、文件、AI run/),
      {
        target: { value: "缺产物" },
      }
    );
    const searchAction = within(screen.getByLabelText("快速动作"))
      .getAllByRole("button")
      .find(button =>
        button.getAttribute("data-value")?.startsWith("打开搜索中心 ")
      );
    expect(searchAction).toBeTruthy();
    fireEvent.click(searchAction!);

    const href = getLastNavigatedUrl();
    expect(href.pathname).toBe("/search");
    expect(href.searchParams.get("q")).toBe("缺产物");
    expectClosedBeforeNavigation();
  });

  it("surfaces record templates in the command palette and opens the selected template entry", () => {
    renderPalette();

    fireEvent.change(
      screen.getByPlaceholderText(/搜索页面、记录、文件、AI run/),
      {
        target: { value: "学习 摘录" },
      }
    );

    const templatesGroup = screen.getByLabelText("记录模板");
    const readingTemplate = within(templatesGroup).getByRole("button", {
      name: /阅读笔记/,
    });
    fireEvent.click(readingTemplate);

    const href = getLastNavigatedUrl();
    expect(href.pathname).toBe("/records");
    expect(href.searchParams.get("templateId")).toBe("starter_reading_note");
    expectClosedBeforeNavigation();
  });

  it("surfaces secondary search-result actions such as template AI drafts", () => {
    renderPalette();

    fireEvent.change(
      screen.getByPlaceholderText(/搜索页面、记录、文件、AI run/),
      {
        target: { value: "学习 摘录" },
      }
    );

    const actionGroup = screen.getByLabelText("搜索结果动作");
    const aiDraftAction = within(actionGroup).getByRole("button", {
      name: /AI 生成草稿：阅读笔记/,
    });

    expect(aiDraftAction.textContent).toContain("模板");
    fireEvent.click(aiDraftAction);

    const href = getLastNavigatedUrl();
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("autoRun")).toBe("1");
    expect(href.searchParams.get("draftText")).toContain("阅读笔记");
    expectClosedBeforeNavigation();
  });

  it("routes the memory shortcut to the expected memory-query auto-run", () => {
    const href = clickQuickAction(/AI 趋势问答/);

    expectAiRouteParams(href, {
      section: "ai-memory-file",
      memoryQuestion: "我最近两周最值得复盘的变化是什么？",
      action: "memory-query",
      autoRun: "1",
    });
    expectClosedBeforeNavigation();
  });

  it("routes the alerts shortcut to alerts auto-run", () => {
    const href = clickQuickAction(/生成 AI Alerts/);

    expectAiRouteParams(href, {
      section: "ai-alerts-workflow",
      action: "alerts",
      autoRun: "1",
    });
    expectClosedBeforeNavigation();
  });

  it("routes the recovery workflow shortcut to workflow auto-run", () => {
    const href = clickQuickAction(/恢复型工作流/);

    expectAiRouteParams(
      href,
      {
        section: "ai-alerts-workflow",
        workflowPeriod: "week",
        workflowHorizon: "week",
        action: "workflow",
        autoRun: "1",
      },
      [
        "section",
        "workflowPeriod",
        "workflowHorizon",
        "workflowObjective",
        "action",
        "autoRun",
      ]
    );
    expect(href.searchParams.get("workflowObjective")?.trim()).toBeTruthy();
    expectClosedBeforeNavigation();
  });

  it("routes latest-file intelligence to ai file analysis auto-run", () => {
    mocks.files = [
      {
        id: 7,
        filename: "older-note.md",
        createdAt: "2026-04-20T08:00:00.000Z",
      },
      {
        id: 12,
        filename: "latest-brief.pdf",
        createdAt: "2026-04-21T09:30:00.000Z",
      },
      {
        id: 9,
        filename: "middle-plan.txt",
        createdAt: "2026-04-20T18:00:00.000Z",
      },
    ];

    renderPalette();

    fireEvent.click(screen.getByRole("button", { name: /打开文件智能/ }));

    const href = getLastNavigatedUrl();
    expectAiRouteParams(
      href,
      {
        section: "ai-memory-file",
        fileId: "12",
        action: "file-analysis",
        autoRun: "1",
      },
      ["section", "fileId", "filePrompt", "action", "autoRun"]
    );
    expect(href.searchParams.get("filePrompt")?.trim()).toBeTruthy();
    expectClosedBeforeNavigation();
  });

  it("routes file intelligence to upload fallback when there are no files", () => {
    mocks.files = [];

    renderPalette();

    fireEvent.click(screen.getByRole("button", { name: /打开文件智能/ }));

    expect(getLastNavigatedHref()).toBe("/files?upload=1");
    expectClosedBeforeNavigation();
  });

  it("routes the file-to-project shortcut to latest-file record preview auto-run", () => {
    mocks.files = [
      {
        id: 7,
        filename: "older-note.md",
        createdAt: "2026-04-20T08:00:00.000Z",
      },
      {
        id: 12,
        filename: "latest-project-brief.pdf",
        createdAt: "2026-04-21T09:30:00.000Z",
      },
    ];

    const href = clickQuickAction(/文件转项目草稿/);

    expectAiRouteParams(
      href,
      {
        section: "ai-memory-file",
        fileId: "12",
        action: "file-record-preview",
        autoRun: "1",
      },
      ["section", "fileId", "filePrompt", "action", "autoRun"]
    );
    const filePrompt = href.searchParams.get("filePrompt") ?? "";
    expect(filePrompt).toContain("recordType=project");
    expect(filePrompt.trim()).toBeTruthy();
    expectClosedBeforeNavigation();
  });

  it("routes file-to-project drafts to upload fallback when there are no files", () => {
    mocks.files = [];

    renderPalette();

    fireEvent.click(screen.getByRole("button", { name: /文件转项目草稿/ }));

    expect(getLastNavigatedHref()).toBe("/files?upload=1");
    expectClosedBeforeNavigation();
  });

  it("routes latest-file question shortcut to file-query auto-run", () => {
    mocks.files = [
      {
        id: 12,
        filename: "latest-brief.pdf",
        createdAt: "2026-04-21T09:30:00.000Z",
      },
    ];

    const href = clickQuickAction(/询问最新文件/);

    expectAiRouteParams(
      href,
      {
        section: "ai-memory-file",
        fileId: "12",
        action: "file-query",
        autoRun: "1",
      },
      ["section", "fileId", "fileQuestion", "action", "autoRun"]
    );
    expect(href.searchParams.get("fileQuestion")?.trim()).toBeTruthy();
    expectClosedBeforeNavigation();
  });

  it("routes latest-file workflow shortcut to file-workflow auto-run", () => {
    mocks.files = [
      {
        id: 12,
        filename: "latest-brief.pdf",
        createdAt: "2026-04-21T09:30:00.000Z",
      },
    ];

    const href = clickQuickAction(/文件生成工作流/);

    expectAiRouteParams(
      href,
      {
        section: "ai-memory-file",
        fileId: "12",
        action: "file-workflow",
        autoRun: "1",
      },
      ["section", "fileId", "filePrompt", "action", "autoRun"]
    );
    expect(href.searchParams.get("filePrompt")?.trim()).toBeTruthy();
    expectClosedBeforeNavigation();
  });

  it("routes quick-win evidence gaps to an AI quick-win plan", () => {
    const today = new Date().toISOString().slice(0, 10);
    mocks.customRecords = [
      {
        id: 91,
        date: today,
        createdAt: `${today}T08:00:00.000Z`,
        title: "AI 执行证据：命令面板快赢",
        recordType: "ai-plan-evidence",
        value: 80,
        unit: "%",
        tags: ["ai", "plan-evidence"],
        notes: buildStructuredCustomRecordNotes(
          {
            id: "starter_ai_plan_evidence",
            name: "AI 计划执行证据",
            description: "",
            recordType: "ai-plan-evidence",
            defaultTitle: "AI 执行证据",
            defaultUnit: "%",
            defaultTags: ["ai", "plan-evidence"],
            fields: [],
          },
          {
            verification_method: "",
            artifact_ref: "commit quickwin",
          },
          ""
        ),
      },
    ];
    renderPalette();

    const quickGroup = screen.getByLabelText("快速动作");
    const quickWinAction = within(quickGroup).getByRole("button", {
      name: /生成快赢补证据清单/,
    });
    expect(quickWinAction.textContent).toContain("快赢 1 条");
    expect(quickWinAction.getAttribute("data-value")).toContain("5分钟快补");

    fireEvent.click(quickWinAction);

    const href = getLastNavigatedUrl();
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("draftText")).toContain(
      "低风险快赢补证据清单"
    );
    expect(href.searchParams.get("draftText")).toContain(
      "AI 执行证据：命令面板快赢"
    );
    expectClosedBeforeNavigation();
  });
});
