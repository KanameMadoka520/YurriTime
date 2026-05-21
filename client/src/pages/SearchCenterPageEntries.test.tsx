import * as React from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AI_PLAYBOOK_ROUTINES_KEY } from "@/lib/aiPlaybookRoutines";
import { buildStructuredCustomRecordNotes } from "@/lib/customRecordTemplates";
import SearchCenter from "./SearchCenter";

const mocks = vi.hoisted(() => ({
  setLocation: vi.fn(),
  scrollIntoView: vi.fn(),
  clipboardWriteText: vi.fn(async (_value: string) => undefined),
  settingsSetData: vi.fn(),
  mutate: vi.fn(),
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
}));

const EMPTY_QUERY_RUNS_SECTION = "recent-runs";
const EMPTY_QUERY_RUNS_TITLE = "最近 AI Runs";

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: 1, username: "yurri" }, loading: false }),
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

vi.mock("wouter", () => ({
  useLocation: () => ["/search", mocks.setLocation] as const,
  useSearch: () => window.location.search,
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
          mutate: mocks.mutate,
          mutateAsync: vi.fn(async () => null),
        }),
      },
    },
  },
}));

async function searchAndClickPage(query: string, title: string) {
  const input = screen.getByPlaceholderText(/搜索页面、记录标题/);

  fireEvent.change(input, {
    target: { value: query },
  });

  await waitFor(() => {
    expect(screen.getByText(title)).toBeTruthy();
  });

  const trigger = screen.getByText(title).closest("button");
  expect(trigger).toBeTruthy();
  fireEvent.click(trigger!);
}

describe("SearchCenter primary page entries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-04-30T12:00:00.000Z"));
    window.history.replaceState({}, "", "/search");
    mocks.notificationItems = [];
    mocks.settingsSetData.mockReset();
    mocks.mutate.mockReset();
    mocks.runs = [];
    mocks.customRecords = [];
    mocks.files = [];
    mocks.problems = [];
    mocks.contests = [];
    mocks.pomodoros = [];
    mocks.sleepRecords = [];
    mocks.scheduleBlocks = [];
    mocks.settingsValuesByKey = {};
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: mocks.scrollIntoView,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  beforeEach(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: mocks.clipboardWriteText },
      configurable: true,
    });
  });

  it.each([
    ["项目", "项目目标", "/projects"],
    ["operations", "运行健康", "/operations"],
    ["backup", "数据安全", "/data"],
    ["日程", "日程管理", "/schedule"],
    ["focus", "番茄钟", "/pomodoro"],
    ["sleep", "睡眠健康", "/sleep"],
  ])(
    "routes the %s page search result to %s",
    async (query, title, expectedHref) => {
      render(<SearchCenter />);

      await searchAndClickPage(query, title);

      expect(mocks.setLocation).toHaveBeenLastCalledWith(expectedHref);
    }
  );

  it("turns the empty search state into direct next actions", async () => {
    render(<SearchCenter />);

    fireEvent.change(screen.getByPlaceholderText(/搜索页面、记录标题/), {
      target: { value: "definitely-no-match" },
    });

    const emptyState = await screen.findByTestId("search-empty-state");
    expect(emptyState.textContent).toContain("没有匹配结果");

    fireEvent.click(within(emptyState).getByRole("button", { name: "新建记录" }));
    expect(mocks.setLocation).toHaveBeenLastCalledWith("/records?new=1");

    fireEvent.click(within(emptyState).getByRole("button", { name: "上传文件" }));
    expect(mocks.setLocation).toHaveBeenLastCalledWith("/files?upload=1");

    fireEvent.click(
      within(emptyState).getByRole("button", { name: "打开 AI 工作台" })
    );
    expect(mocks.setLocation).toHaveBeenLastCalledWith("/ai");
  });

  it("routes AI routine search results to the clicked routine step only", async () => {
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
    ]);
    render(<SearchCenter />);

    await searchAndClickPage("晨间", "晨间启动 · 项目 AI 规划");

    expect(mocks.setLocation).toHaveBeenLastCalledWith(
      expect.stringContaining("action=planning")
    );
    expect(mocks.setLocation.mock.calls.length).toBeGreaterThanOrEqual(1);
  });

  it("routes AI playbook record-template search results to the prefilled record form", async () => {
    render(<SearchCenter />);

    await searchAndClickPage("补记 证据", "补记计划证据");

    const href = new URL(
      String(mocks.setLocation.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(href.pathname).toBe("/records");
    expect(href.searchParams.get("templateId")).toBe(
      "starter_ai_plan_evidence"
    );
    expect(href.searchParams.get("field.evidence_status")).toBe("partial");
    expect(screen.getAllByText("记录模板").length).toBeGreaterThan(0);
    expect(screen.getByText(/不会自动调用 AI/)).toBeTruthy();
  });

  it("routes record template search results into template entry", async () => {
    render(<SearchCenter />);

    await searchAndClickPage("学习 摘录", "阅读笔记");

    expect(mocks.setLocation).toHaveBeenLastCalledWith(
      "/records?templateId=starter_reading_note"
    );
  });

  it("prefills the search box from route query params", async () => {
    window.history.replaceState({}, "", "/search?q=backup");
    render(<SearchCenter />);

    expect(screen.getByDisplayValue("backup")).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByText("数据安全")).toBeTruthy();
    });
  });

  it("syncs the search input back into the route and preserves section", async () => {
    window.history.replaceState({}, "", "/search?section=runs");
    render(<SearchCenter />);

    fireEvent.change(screen.getByPlaceholderText(/搜索页面、记录标题/), {
      target: { value: "backup" },
    });

    expect(mocks.setLocation).toHaveBeenLastCalledWith(
      "/search?q=backup&section=runs",
      { replace: true }
    );
  });

  it("writes section filters back into the route from the search summary", async () => {
    mocks.runs = [
      {
        id: "run_filter_target",
        feature: "review",
        status: "completed",
        createdAt: "2026-04-12T12:00:00.000Z",
        updatedAt: "2026-04-12T12:00:00.000Z",
        confirmedAt: null,
        undoneAt: null,
        inputText: "week:搜索定位",
        summary: "搜索定位运行",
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
      },
    ];
    render(<SearchCenter />);

    fireEvent.click(
      screen.getByRole("button", { name: `${EMPTY_QUERY_RUNS_TITLE} · 1` })
    );
    expect(mocks.setLocation).toHaveBeenLastCalledWith(
      `/search?section=${EMPTY_QUERY_RUNS_SECTION}`,
      { replace: true }
    );

    fireEvent.click(screen.getByRole("button", { name: "AI 汇总结果" }));
    const aiSummaryHref = String(mocks.setLocation.mock.calls.at(-1)?.[0] ?? "");
    expect(aiSummaryHref).toContain("/ai?");
  });

  it("copies the current search link with query and section", async () => {
    window.history.replaceState({}, "", "/search?q=backup&section=runs");
    render(<SearchCenter />);

    fireEvent.click(screen.getByRole("button", { name: "复制搜索链接" }));
    await Promise.resolve();

    const copied = mocks.clipboardWriteText.mock.calls.at(-1)?.[0] ?? "";
    expect(copied).toContain("/search?q=backup&section=runs");
  });

  it("treats section-only views as stable shareable views", async () => {
    mocks.runs = [
      {
        id: "run_section_only",
        feature: "review",
        status: "completed",
        createdAt: "2026-04-12T12:00:00.000Z",
        updatedAt: "2026-04-12T12:00:00.000Z",
        confirmedAt: null,
        undoneAt: null,
        inputText: "week:section-only",
        summary: "固定分组视图",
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
      },
    ];
    window.history.replaceState(
      {},
      "",
      `/search?section=${EMPTY_QUERY_RUNS_SECTION}`
    );
    render(<SearchCenter />);

    expect(
      screen.getByText(new RegExp(`当前共 1 条结果，当前分组：${EMPTY_QUERY_RUNS_TITLE}`))
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "复制搜索链接" }));
    await Promise.resolve();
    const copied = mocks.clipboardWriteText.mock.calls.at(-1)?.[0] ?? "";
    expect(copied).toContain(`/search?section=${EMPTY_QUERY_RUNS_SECTION}`);

    fireEvent.click(screen.getByRole("button", { name: "复制摘要" }));
    await Promise.resolve();
    const summaryCopied = mocks.clipboardWriteText.mock.calls.at(-1)?.[0] ?? "";
    expect(summaryCopied).toContain(`当前分组：${EMPTY_QUERY_RUNS_TITLE}`);
  });

  it("copies a section-scoped summary that includes the active group", async () => {
    mocks.runs = [
      {
        id: "run_section_summary",
        feature: "review",
        status: "completed",
        createdAt: "2026-04-12T12:00:00.000Z",
        updatedAt: "2026-04-12T12:00:00.000Z",
        confirmedAt: null,
        undoneAt: null,
        inputText: "week:section-summary",
        summary: "分组摘要测试",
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
      },
    ];
    window.history.replaceState(
      {},
      "",
      `/search?section=${EMPTY_QUERY_RUNS_SECTION}`
    );
    render(<SearchCenter />);

    fireEvent.click(screen.getByRole("button", { name: "复制摘要" }));
    await Promise.resolve();
    const copied = mocks.clipboardWriteText.mock.calls.at(-1)?.[0] ?? "";
    expect(copied).toContain(`当前分组：${EMPTY_QUERY_RUNS_TITLE}`);
  });

  it("highlights and scrolls to a route-targeted result section", async () => {
    vi.useRealTimers();
    mocks.runs = [
      {
        id: "run_search_target",
        feature: "review",
        status: "completed",
        createdAt: "2026-04-12T12:00:00.000Z",
        updatedAt: "2026-04-12T12:00:00.000Z",
        confirmedAt: null,
        undoneAt: null,
        inputText: "week:搜索定位",
        summary: "搜索定位运行",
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
      },
    ];
    window.history.replaceState(
      {},
      "",
      "/search?q=%E6%90%9C%E7%B4%A2%E5%AE%9A%E4%BD%8D&section=runs"
    );

    render(<SearchCenter />);

    const runsSection = await screen.findByTestId("search-section-runs");
    expect(runsSection.getAttribute("data-route-target")).toBe("true");
    expect(within(runsSection).getByText("AI Runs")).toBeTruthy();
    expect(within(runsSection).getByText("路由定位")).toBeTruthy();

    await waitFor(() => {
      expect(mocks.scrollIntoView).toHaveBeenCalledWith({
        behavior: "smooth",
        block: "start",
      });
    });
  });

  it("does not scroll when the route section is invalid", async () => {
    vi.useRealTimers();
    mocks.runs = [
      {
        id: "run_invalid_section",
        feature: "review",
        status: "completed",
        createdAt: "2026-04-12T12:00:00.000Z",
        updatedAt: "2026-04-12T12:00:00.000Z",
        confirmedAt: null,
        undoneAt: null,
        inputText: "week:invalid-section",
        summary: "无效 section 测试",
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
      },
    ];
    window.history.replaceState({}, "", "/search?q=invalid-section&section=unsafe");

    render(<SearchCenter />);

    await screen.findByText("AI Runs");
    await new Promise(resolve => window.setTimeout(resolve, 180));
    expect(mocks.scrollIntoView).not.toHaveBeenCalled();
  });

  it("highlights and scrolls to the evidence gap queue section", async () => {
    vi.useRealTimers();
    mocks.customRecords = [
      {
        id: 42,
        date: "2026-04-20",
        createdAt: "2026-04-20T09:00:00.000Z",
        title: "执行证据待补",
        recordType: "ai-plan-evidence",
        value: null,
        unit: "",
        tags: ["ai", "evidence"],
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
          "缺验证方式"
        ),
      },
    ];
    window.history.replaceState({}, "", "/search?section=evidence-gaps");

    render(<SearchCenter />);

    const queue = await screen.findByTestId(
      "search-ai-plan-evidence-gap-queue"
    );
    expect(queue.getAttribute("data-route-target")).toBe("true");
    expect(within(queue).getByText("路由定位")).toBeTruthy();

    await waitFor(() => {
      expect(mocks.scrollIntoView).toHaveBeenCalledWith({
        behavior: "smooth",
        block: "start",
      });
    });
  });

  it("keeps AI evidence search primary navigation separate from the fill-gap action", async () => {
    mocks.customRecords = [
      {
        id: 42,
        date: "2026-04-12",
        createdAt: "2026-04-12T08:00:00.000Z",
        title: "AI 执行证据：产品复盘",
        recordType: "ai-plan-evidence",
        value: 60,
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
            verification_method: "复盘页趋势已检查",
            artifact_ref: "",
          },
          "普通备注不写缺口关键词。"
        ),
      },
    ];
    render(<SearchCenter />);

    const input = screen.getByPlaceholderText(/搜索页面、记录标题/);
    fireEvent.change(input, {
      target: { value: "缺产物" },
    });

    await screen.findByText("自定义记录");
    const gapQueue = screen.getByTestId("search-ai-plan-evidence-gap-queue");
    const recordsCard = screen
      .getAllByText("AI 执行证据：产品复盘")
      .map(element => element.closest('[data-slot="card"]'))
      .find(card => card && !gapQueue.contains(card));
    expect(recordsCard).toBeTruthy();

    const titleTrigger = within(recordsCard as HTMLElement)
      .getByText("AI 执行证据：产品复盘")
      .closest("button");
    expect(titleTrigger).toBeTruthy();
    fireEvent.click(titleTrigger!);
    expect(mocks.setLocation).toHaveBeenLastCalledWith("/records?recordId=42");

    fireEvent.click(
      within(recordsCard as HTMLElement).getByRole("button", {
        name: "补齐证据",
      })
    );
    const href = new URL(
      String(mocks.setLocation.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );

    expect(href.pathname).toBe("/records");
    expect(href.searchParams.get("templateId")).toBe(
      "starter_ai_plan_evidence"
    );
    expect(href.searchParams.get("field.next_gap")).toContain("缺少证据产物");
    expect(href.searchParams.get("field.verification_method")).toBe(
      "复盘页趋势已检查"
    );
    expect(href.searchParams.get("field.artifact_ref")).toContain(
      "请填写能回溯的产物引用"
    );
  });

  it("surfaces an actionable AI evidence gap queue with filters", async () => {
    mocks.customRecords = [
      {
        id: 51,
        date: "2026-04-13",
        createdAt: "2026-04-13T08:00:00.000Z",
        title: "AI 执行证据：缺产物",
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
            verification_method: "人工复盘完成",
            artifact_ref: "",
          },
          ""
        ),
      },
      {
        id: 52,
        date: "2026-04-14",
        createdAt: "2026-04-14T08:00:00.000Z",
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
    render(<SearchCenter />);

    const queue = screen.getByTestId("search-ai-plan-evidence-gap-queue");
    expect(queue.textContent).toContain("待补 2 条");
    expect(queue.textContent).toContain("严重证据债务 90/100");
    expect(queue.textContent).toContain("缺验证 1 条");
    expect(queue.textContent).toContain("缺产物 2 条");
    expect(queue.textContent).toContain("待确认 2 条");
    expect(queue.textContent).toContain("已超期 2 条");
    expect(queue.textContent).toContain("严重超期 2 条");
    expect(queue.textContent).toContain("高风险 2 条");
    expect(queue.textContent).toContain("长期积压 2 条");
    expect(queue.textContent).toContain("最久：积压 17 天");
    expect(queue.textContent).toContain("下一条：AI 执行证据：双缺口");
    expect(queue.textContent).toContain(
      "因为最高优先级：缺少验证方式和证据产物"
    );
    expect(queue.textContent).toContain("最高优先级");
    expect(queue.textContent).toContain("极高风险 50");
    expect(queue.textContent).toContain("排序原因：最高优先级");
    expect(queue.textContent).toContain("积压 16 天");
    expect(queue.textContent).toContain("优先补产物");
    expect(queue.textContent).toContain("高风险 40");
    expect(queue.textContent).toContain("AI 执行证据：双缺口");
    expect(queue.textContent).toContain("AI 执行证据：缺产物");
    expect(queue.textContent).toContain("最久积压");
    expect(queue.textContent).toContain("证据债务严重");
    expect(queue.textContent).toContain("存在严重超期证据");
    expect(queue.textContent).toContain("优先压低高风险缺口");
    expect(queue.textContent).toContain("清理长期积压");
    expect(queue.textContent).toContain("SLA 严重超期");
    expect(queue.textContent).toContain("预计 15 分钟");
    expect(queue.textContent).toContain("下一步：补验证和产物");
    expect(queue.textContent).toContain("确认：必须确认");
    expect(queue.textContent).toContain(
      "待确认问题：这条执行证据实际使用了哪种验证方式？"
    );
    expect(queue.textContent).toContain("最小完成：完成标准：必须确认");
    expect(queue.textContent).toContain("验证配方：补一条可复核的验证方式");
    expect(queue.textContent).toContain("产物配方：补一个真实可回溯产物");
    expect(
      within(queue).getByRole("button", { name: "AI 生成今日清单" })
    ).toBeTruthy();
    expect(
      within(queue).getByRole("button", { name: "AI 生成15分钟冲刺" })
    ).toBeTruthy();
    expect(
      within(queue).getByRole("button", { name: "AI 生成待确认问题" })
    ).toBeTruthy();
    expect(
      within(queue).getByRole("button", { name: "复制摘要" })
    ).toBeTruthy();
    expect(
      within(queue).getByRole("button", { name: "复制今日清单" })
    ).toBeTruthy();
    expect(
      within(queue).getByRole("button", { name: "复制15分钟冲刺" })
    ).toBeTruthy();
    expect(
      within(queue).getByRole("button", { name: "复制待确认问题" })
    ).toBeTruthy();
    expect(
      within(queue).getByRole("button", { name: "下载摘要" })
    ).toBeTruthy();
    expect(
      within(queue).getByRole("button", { name: "只看待确认" })
    ).toBeTruthy();
    expect(
      within(queue).getByRole("button", { name: "只看可直接补" })
    ).toBeTruthy();
    expect(
      within(queue).getByRole("button", { name: "看补齐配方" })
    ).toBeTruthy();

    fireEvent.click(within(queue).getByRole("button", { name: "处理下一条" }));
    const nextHref = new URL(
      String(mocks.setLocation.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(nextHref.pathname).toBe("/records");
    expect(nextHref.searchParams.get("templateId")).toBe(
      "starter_ai_plan_evidence"
    );
    expect(nextHref.searchParams.get("field.next_gap")).toContain(
      "缺少验证方式和证据产物"
    );

    fireEvent.click(
      within(queue).getByRole("button", { name: "处理最久积压" })
    );
    const oldestHref = new URL(
      String(mocks.setLocation.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(oldestHref.pathname).toBe("/records");
    expect(oldestHref.searchParams.get("templateId")).toBe(
      "starter_ai_plan_evidence"
    );
    expect(oldestHref.searchParams.get("field.evidence_result")).toContain(
      "AI 执行证据：缺产物"
    );

    fireEvent.click(
      within(queue).getByRole("button", { name: "AI 帮补最久积压" })
    );
    const oldestAiHelpHref = new URL(
      String(mocks.setLocation.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(oldestAiHelpHref.pathname).toBe("/ai");
    expect(oldestAiHelpHref.searchParams.get("action")).toBe("inbox-preview");
    expect(oldestAiHelpHref.searchParams.get("autoRun")).toBe("1");
    expect(oldestAiHelpHref.searchParams.get("draftText")).toContain(
      "AI 执行证据：缺产物"
    );

    fireEvent.click(
      within(queue).getByRole("button", { name: "AI 帮补下一条" })
    );
    const nextAiHelpHref = new URL(
      String(mocks.setLocation.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(nextAiHelpHref.pathname).toBe("/ai");
    expect(nextAiHelpHref.searchParams.get("action")).toBe("inbox-preview");
    expect(nextAiHelpHref.searchParams.get("autoRun")).toBe("1");
    expect(nextAiHelpHref.searchParams.get("draftText")).toContain(
      "AI 执行证据：双缺口"
    );
    expect(nextAiHelpHref.searchParams.get("draftText")).toContain(
      "缺少字段：验证方式和证据产物"
    );

    fireEvent.click(
      within(queue).getByRole("button", { name: "AI 生成补齐计划" })
    );
    const triageHref = new URL(
      String(mocks.setLocation.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(triageHref.pathname).toBe("/ai");
    expect(triageHref.searchParams.get("action")).toBe("inbox-preview");
    expect(triageHref.searchParams.get("autoRun")).toBe("1");
    expect(triageHref.searchParams.get("draftText")).toContain(
      "队列范围：全部 2 条"
    );
    expect(triageHref.searchParams.get("draftText")).toContain(
      "AI 执行证据：双缺口"
    );
    expect(triageHref.searchParams.get("draftText")).toContain(
      "AI 执行证据：缺产物"
    );
    expect(triageHref.searchParams.get("draftText")).toContain(
      "长期积压：2 条"
    );
    expect(triageHref.searchParams.get("draftText")).toContain("待确认：2 条");
    expect(triageHref.searchParams.get("draftText")).toContain(
      "确认：必须确认"
    );
    expect(triageHref.searchParams.get("draftText")).toContain("排序理由：");

    fireEvent.click(
      within(queue).getByRole("button", { name: "AI 生成今日清单" })
    );
    const dailyHref = new URL(
      String(mocks.setLocation.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(dailyHref.pathname).toBe("/ai");
    expect(dailyHref.searchParams.get("draftText")).toContain(
      "今日清单：优先 2/2 条"
    );
    expect(dailyHref.searchParams.get("draftText")).toContain(
      "SLA：今日新增 0 条"
    );
    expect(dailyHref.searchParams.get("draftText")).toContain("严重超期");
    expect(dailyHref.searchParams.get("draftText")).toContain("最小完成：");

    fireEvent.click(
      within(queue).getByRole("button", { name: "AI 生成15分钟冲刺" })
    );
    const sprintHref = new URL(
      String(mocks.setLocation.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(sprintHref.pathname).toBe("/ai");
    expect(sprintHref.searchParams.get("draftText")).toContain(
      "15 分钟内可完成的冲刺计划"
    );
    expect(sprintHref.searchParams.get("draftText")).toContain(
      "预计总计 15 分钟"
    );
    expect(sprintHref.searchParams.get("draftText")).toContain("产物配方：");

    fireEvent.click(
      within(queue).getByRole("button", { name: "AI 生成待确认问题" })
    );
    const confirmationHref = new URL(
      String(mocks.setLocation.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(confirmationHref.pathname).toBe("/ai");
    expect(confirmationHref.searchParams.get("draftText")).toContain(
      "待确认问题包"
    );
    expect(confirmationHref.searchParams.get("draftText")).toContain(
      "待确认条目：2/2 条"
    );

    fireEvent.click(
      within(queue).getByRole("button", { name: "AI 生成高风险计划" })
    );
    const highRiskHref = new URL(
      String(mocks.setLocation.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(highRiskHref.pathname).toBe("/ai");
    expect(highRiskHref.searchParams.get("draftText")).toContain(
      "高风险优先补证据计划"
    );
    expect(highRiskHref.searchParams.get("draftText")).toContain(
      "队列范围：高风险 2/2 条"
    );

    fireEvent.click(
      within(queue).getByRole("button", { name: "AI 生成积压清理计划" })
    );
    const staleHref = new URL(
      String(mocks.setLocation.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(staleHref.pathname).toBe("/ai");
    expect(staleHref.searchParams.get("draftText")).toContain(
      "长期积压清理计划"
    );
    expect(staleHref.searchParams.get("draftText")).toContain(
      "队列范围：长期积压 2/2 条"
    );

    fireEvent.click(within(queue).getByRole("button", { name: "只看缺验证" }));
    expect(mocks.setLocation).toHaveBeenLastCalledWith(
      "/search?q=%E7%BC%BA%E9%AA%8C%E8%AF%81&section=evidence-gaps"
    );

    fireEvent.click(within(queue).getByRole("button", { name: "只看缺产物" }));
    expect(mocks.setLocation).toHaveBeenLastCalledWith(
      "/search?q=%E7%BC%BA%E4%BA%A7%E7%89%A9&section=evidence-gaps"
    );

    fireEvent.click(within(queue).getByRole("button", { name: "只看高风险" }));
    expect(mocks.setLocation).toHaveBeenLastCalledWith(
      "/search?q=%E9%AB%98%E9%A3%8E%E9%99%A9&section=evidence-gaps"
    );

    fireEvent.click(within(queue).getByRole("button", { name: "只看超期" }));
    expect(mocks.setLocation).toHaveBeenLastCalledWith(
      "/search?q=%E8%B6%85%E6%9C%9F&section=evidence-gaps"
    );

    fireEvent.click(
      within(queue).getByRole("button", { name: "只看长期积压" })
    );
    expect(mocks.setLocation).toHaveBeenLastCalledWith(
      "/search?q=%E9%95%BF%E6%9C%9F%E7%A7%AF%E5%8E%8B&section=evidence-gaps"
    );

    fireEvent.click(within(queue).getByRole("button", { name: "只看待确认" }));
    expect(mocks.setLocation).toHaveBeenLastCalledWith(
      "/search?q=%E5%BE%85%E7%A1%AE%E8%AE%A4&section=evidence-gaps"
    );

    fireEvent.click(
      within(queue).getByRole("button", { name: "只看可直接补" })
    );
    expect(mocks.setLocation).toHaveBeenLastCalledWith(
      "/search?q=%E5%8F%AF%E7%9B%B4%E6%8E%A5%E8%A1%A5&section=evidence-gaps"
    );

    fireEvent.click(within(queue).getByRole("button", { name: "看补齐配方" }));
    expect(mocks.setLocation).toHaveBeenLastCalledWith(
      "/search?q=%E8%A1%A5%E9%BD%90%E9%85%8D%E6%96%B9&section=evidence-gaps"
    );

    fireEvent.click(
      within(queue).getByRole("button", { name: "查看全部缺口" })
    );
    expect(mocks.setLocation).toHaveBeenLastCalledWith(
      "/search?q=%E8%AF%81%E6%8D%AE%E7%BC%BA%E5%8F%A3&section=evidence-gaps"
    );

    fireEvent.click(
      within(queue).getAllByRole("button", { name: "打开记录" })[0]
    );
    expect(mocks.setLocation).toHaveBeenLastCalledWith("/records?recordId=52");

    fireEvent.click(
      within(queue).getAllByRole("button", { name: "补齐证据" })[0]
    );
    const href = new URL(
      String(mocks.setLocation.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(href.pathname).toBe("/records");
    expect(href.searchParams.get("templateId")).toBe(
      "starter_ai_plan_evidence"
    );
    expect(href.searchParams.get("field.next_gap")).toContain(
      "缺少验证方式和证据产物"
    );

    fireEvent.click(
      within(queue).getAllByRole("button", { name: "AI 帮我补" })[0]
    );
    const itemAiHelpHref = new URL(
      String(mocks.setLocation.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(itemAiHelpHref.pathname).toBe("/ai");
    expect(itemAiHelpHref.searchParams.get("section")).toBe(
      "ai-natural-language-draft"
    );
    expect(itemAiHelpHref.searchParams.get("draftText")).toContain(
      "AI 执行证据：双缺口"
    );
  });

  it("filters the evidence gap queue by the current search query", async () => {
    mocks.customRecords = [
      {
        id: 61,
        date: "2026-04-13",
        createdAt: "2026-04-13T08:00:00.000Z",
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
            verification_method: "人工复盘完成",
            artifact_ref: "",
          },
          ""
        ),
      },
      {
        id: 62,
        date: "2026-04-14",
        createdAt: "2026-04-14T08:00:00.000Z",
        title: "AI 执行证据：只缺验证",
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
            artifact_ref: "commit abc123",
          },
          ""
        ),
      },
    ];
    window.history.replaceState({}, "", "/search?q=缺产物");
    render(<SearchCenter />);

    const queue = screen.getByTestId("search-ai-plan-evidence-gap-queue");
    expect(queue.textContent).toContain("当前筛选 1/2 条");
    expect(queue.textContent).toContain("缺验证 0 条");
    expect(queue.textContent).toContain("缺产物 1 条");
    expect(queue.textContent).toContain("下一条：AI 执行证据：只缺产物");
    expect(queue.textContent).toContain("AI 执行证据：只缺产物");
    expect(queue.textContent).not.toContain("AI 执行证据：只缺验证");

    fireEvent.click(within(queue).getByRole("button", { name: "处理下一条" }));
    const href = new URL(
      String(mocks.setLocation.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(href.pathname).toBe("/records");
    expect(href.searchParams.get("field.next_gap")).toContain("缺少证据产物");
  });

  it("filters the evidence gap queue by risk and stale quick queries", async () => {
    mocks.customRecords = [
      {
        id: 71,
        date: "2026-04-13",
        createdAt: "2026-04-13T08:00:00.000Z",
        title: "AI 执行证据：长期高风险",
        recordType: "ai-plan-evidence",
        value: 50,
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
      {
        id: 72,
        date: "2026-04-30",
        createdAt: "2026-04-30T08:00:00.000Z",
        title: "AI 执行证据：当天中风险",
        recordType: "ai-plan-evidence",
        value: 90,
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
            verification_method: "当天人工检查",
            artifact_ref: "",
          },
          ""
        ),
      },
    ];

    window.history.replaceState({}, "", "/search?q=高风险");
    render(<SearchCenter />);

    const queue = screen.getByTestId("search-ai-plan-evidence-gap-queue");
    expect(queue.textContent).toContain("当前筛选 1/2 条");
    expect(queue.textContent).toContain("AI 执行证据：长期高风险");
    expect(queue.textContent).toContain("极高风险");
    expect(queue.textContent).not.toContain("AI 执行证据：当天中风险");

    window.history.replaceState({}, "", "/search?q=长期积压");
    render(<SearchCenter />);

    const staleQueues = screen.getAllByTestId(
      "search-ai-plan-evidence-gap-queue"
    );
    const staleQueue = staleQueues[staleQueues.length - 1];
    expect(staleQueue.textContent).toContain("当前筛选 1/2 条");
    expect(staleQueue.textContent).toContain("AI 执行证据：长期高风险");
    expect(staleQueue.textContent).toContain("长期积压");
    expect(staleQueue.textContent).not.toContain("AI 执行证据：当天中风险");
  });

  it("surfaces quick-win evidence gaps and routes their AI plan", async () => {
    mocks.customRecords = [
      {
        id: 81,
        date: "2026-04-30",
        createdAt: "2026-04-30T08:00:00.000Z",
        title: "AI 执行证据：快赢验证",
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
            artifact_ref: "commit quick123",
          },
          ""
        ),
      },
      {
        id: 82,
        date: "2026-04-30",
        createdAt: "2026-04-30T09:00:00.000Z",
        title: "AI 执行证据：需要产物",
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
            verification_method: "人工检查",
            artifact_ref: "",
          },
          ""
        ),
      },
    ];
    render(<SearchCenter />);

    const queue = screen.getByTestId("search-ai-plan-evidence-gap-queue");
    expect(queue.textContent).toContain("快赢 1 条，预计 5 分钟");
    expect(queue.textContent).toContain("可先清理快赢缺口");
    expect(within(queue).getByRole("button", { name: "AI 生成快赢清单" }));
    expect(within(queue).getByRole("button", { name: "复制快赢清单" }));
    expect(within(queue).getByRole("button", { name: "只看快赢" }));

    fireEvent.click(
      within(queue).getByRole("button", { name: "AI 生成快赢清单" })
    );
    const quickWinHref = new URL(
      String(mocks.setLocation.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(quickWinHref.pathname).toBe("/ai");
    expect(quickWinHref.searchParams.get("draftText")).toContain(
      "低风险快赢补证据清单"
    );
    expect(quickWinHref.searchParams.get("draftText")).toContain(
      "AI 执行证据：快赢验证"
    );

    fireEvent.click(within(queue).getByRole("button", { name: "只看快赢" }));
    expect(mocks.setLocation).toHaveBeenLastCalledWith(
      "/search?q=%E5%BF%AB%E8%B5%A2%E8%A1%A5%E8%AF%81%E6%8D%AE&section=evidence-gaps"
    );
  });
});
