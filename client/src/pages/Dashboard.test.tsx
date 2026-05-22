import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { AI_PLAYBOOK_FAVORITES_KEY } from "@/lib/aiPlaybookFavorites";
import {
  AI_PLAYBOOK_ROUTINE_PROGRESS_KEY,
  AI_PLAYBOOK_ROUTINES_KEY,
} from "@/lib/aiPlaybookRoutines";
import { AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_KEY } from "@/lib/aiRecommendationFeedbacks";
import { AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY } from "@/lib/aiRecommendationDismissals";
import { AI_PLAYBOOK_CUSTOM_RECOMMENDATION_RULES_KEY } from "@/lib/aiRecommendationCustomRules";
import { AI_GOVERNANCE_ACTION_DISMISSALS_KEY } from "@/lib/dashboardAiGovernanceActionDismissals";
import { AI_GOVERNANCE_ACTION_COMPLETIONS_KEY } from "@/lib/dashboardAiGovernanceActionCompletions";
import {
  AI_RUN_LOG_PRESETS_KEY,
  serializeAiRunLogPresets,
} from "@/lib/aiRunLogPresets";
import { DATA_SAFETY_LOCAL_SETUP_GUIDE_KEY } from "@/lib/localSetupGuide";
import { buildStructuredCustomRecordNotes } from "@/lib/customRecordTemplates";
import Dashboard from "./Dashboard";

const mocks = vi.hoisted(() => ({
  authUser: null as null | { id: number; username: string; role?: string },
  authMode: { localServerMode: false } as { localServerMode: boolean },
  backups: [] as unknown[],
  contests: [] as unknown[],
  problems: [] as unknown[],
  pomodoros: [] as unknown[],
  sleepRecords: [] as unknown[],
  dailyGoals: [] as unknown[],
  scheduleBlocks: [] as unknown[],
  customRecords: [] as unknown[],
  aiRuns: [] as unknown[],
  aiConfigState: null as any,
  files: [] as unknown[],
  systemHealth: null as unknown,
  settingsValuesByKey: {} as Record<string, string | null>,
  aiConfigSetData: vi.fn(),
  aiConfigInvalidate: vi.fn(async () => undefined),
  aiConfigSetMutateAsync: vi.fn(async (_variables?: any) => undefined),
  setLocation: vi.fn(),
  settingsSetData: vi.fn(),
  settingsSetMutate: vi.fn(),
  aiConfigSetOptions: null as null | {
    onError?: (error: Error, variables: any) => void;
    onSuccess?: (result: unknown, variables: any) => void | Promise<void>;
  },
  settingsSetOptions: [] as Array<{
    onError?: (error: Error, variables: { key: string; value: string }) => void;
    onSuccess?: (
      result: unknown,
      variables: { key: string; value: string }
    ) => void;
  }>,
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ user: mocks.authUser, loading: false }),
}));

vi.mock("wouter", () => ({
  useLocation: () => ["/dashboard", mocks.setLocation] as const,
  Link: ({
    href,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("framer-motion", () => ({
  motion: new Proxy(
    {},
    {
      get:
        () =>
        ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) =>
          React.createElement("div", props, children),
    }
  ),
}));

vi.mock("sonner", () => ({
  toast: mocks.toast,
}));

vi.mock("@/components/DeferredSection", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/charts/DashboardCharts", () => ({
  __esModule: true,
  default: () => <div>dashboard-charts</div>,
}));

vi.mock("@/components/ai/AiApprovalCenterCard", () => ({
  AiApprovalCenterCard: () => <div>approval-center-card</div>,
}));

vi.mock("@/components/ai/AutomationSystemHealthStrip", () => ({
  AutomationSystemHealthStrip: () => <div>automation-system-health</div>,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      ai: {
        getConfig: {
          setData: mocks.aiConfigSetData,
          invalidate: mocks.aiConfigInvalidate,
        },
      },
      settings: {
        get: {
          setData: mocks.settingsSetData,
        },
      },
    }),
    contest: {
      list: {
        useQuery: () => ({ data: mocks.contests }),
      },
    },
    problem: {
      list: {
        useQuery: () => ({ data: mocks.problems }),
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
    dailyGoal: {
      list: {
        useQuery: () => ({ data: mocks.dailyGoals }),
      },
    },
    schedule: {
      list: {
        useQuery: () => ({ data: mocks.scheduleBlocks }),
      },
    },
    customRecord: {
      list: {
        useQuery: () => ({ data: mocks.customRecords }),
      },
    },
    auth: {
      mode: {
        useQuery: () => ({ data: mocks.authMode }),
      },
    },
    ai: {
      listRuns: {
        useQuery: () => ({ data: mocks.aiRuns }),
      },
      getLearningCenter: {
        useQuery: () => ({ data: null }),
      },
      getConfig: {
        useQuery: () => ({ data: mocks.aiConfigState }),
      },
      setConfig: {
        useMutation: (options?: typeof mocks.aiConfigSetOptions) => {
          mocks.aiConfigSetOptions = options ?? null;
          return {
            mutate: vi.fn(),
            mutateAsync: vi.fn(async (variables: any) => {
              const result = await mocks.aiConfigSetMutateAsync(variables);
              await mocks.aiConfigSetOptions?.onSuccess?.(result, variables);
              return result;
            }),
            isPending: false,
          };
        },
      },
    },
    file: {
      list: {
        useQuery: () => ({ data: mocks.files }),
      },
    },
    dataSafety: {
      listBackups: {
        useQuery: () => ({ data: mocks.backups, isPending: false }),
      },
    },
    system: {
      health: {
        useQuery: () => ({ data: mocks.systemHealth, isPending: false }),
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
        useMutation: (options?: (typeof mocks.settingsSetOptions)[number]) => {
          if (options) {
            mocks.settingsSetOptions.push(options);
          }
          return {
            mutate: mocks.settingsSetMutate,
            isPending: false,
          };
        },
      },
    },
  },
}));

function seedAiRecommendationRecords() {
  mocks.authUser = { id: 1, username: "local" };
  mocks.customRecords = [
    {
      id: 21,
      date: "2026-04-20",
      createdAt: "2026-04-20T09:00:00.000Z",
      title: "YurriTime 推荐系统",
      recordType: "project",
      value: null,
      unit: "",
    },
    {
      id: 22,
      date: "2026-04-19",
      createdAt: "2026-04-19T09:00:00.000Z",
      title: "AI 工作台",
      recordType: "project",
      value: null,
      unit: "",
    },
    {
      id: 23,
      date: "2026-04-18",
      createdAt: "2026-04-18T09:00:00.000Z",
      title: "训练恢复",
      recordType: "health",
      value: null,
      unit: "",
    },
    {
      id: 24,
      date: "2026-04-17",
      createdAt: "2026-04-17T09:00:00.000Z",
      title: "论文阅读",
      recordType: "reading",
      value: null,
      unit: "",
    },
    {
      id: 25,
      date: "2026-04-16",
      createdAt: "2026-04-16T09:00:00.000Z",
      title: "训练记录",
      recordType: "health",
      value: null,
      unit: "",
    },
  ];
}

function buildAiPlanEvidenceNotes(
  values: Record<string, string | number | boolean | string[] | null>,
  userNotes = "完成计划内动作。"
) {
  return buildStructuredCustomRecordNotes(
    {
      id: "starter_ai_plan_evidence",
      name: "AI 计划执行证据",
      description: "",
      recordType: "ai-plan-evidence",
      defaultTitle: "AI 执行证据",
      defaultUnit: "%",
      defaultTags: ["ai", "plan-evidence", "evidence"],
      fields: [],
    },
    values,
    userNotes
  );
}

describe("Dashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-04-20T10:30:00.000Z"));
    mocks.authUser = null;
    mocks.authMode = { localServerMode: false };
    mocks.backups = [];
    mocks.contests = [];
    mocks.problems = [];
    mocks.pomodoros = [];
    mocks.sleepRecords = [];
    mocks.dailyGoals = [];
    mocks.scheduleBlocks = [];
    mocks.customRecords = [];
    mocks.aiRuns = [];
    mocks.aiConfigState = null;
    mocks.files = [];
    mocks.systemHealth = null;
    mocks.settingsValuesByKey = {};
    mocks.aiConfigSetData.mockReset();
    mocks.aiConfigInvalidate.mockReset();
    mocks.aiConfigSetMutateAsync.mockReset();
    mocks.settingsSetData.mockReset();
    mocks.settingsSetMutate.mockReset();
    mocks.aiConfigSetOptions = null;
    mocks.settingsSetOptions = [];
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("prefills pomodoro links from the current focus block and each visible schedule block", () => {
    mocks.scheduleBlocks = [
      {
        id: 1,
        title: "深度阅读",
        category: "study",
        dayOfWeek: 1,
        startHour: 10,
        startMinute: 0,
        endHour: 12,
        endMinute: 0,
      },
      {
        id: 2,
        title: "LeetCode热身",
        category: "algorithm",
        dayOfWeek: 1,
        startHour: 14,
        startMinute: 0,
        endHour: 15,
        endMinute: 30,
      },
    ];

    render(<Dashboard />);

    expect(screen.getAllByText("深度阅读").length).toBeGreaterThan(0);
    expect(screen.getByText("进行中")).toBeTruthy();

    const focusLink = screen.getByRole("link", { name: /开始专注/ });
    const focusHref = new URL(
      focusLink.getAttribute("href") ?? "/pomodoro",
      "https://example.test"
    );
    expect(focusHref.pathname).toBe("/pomodoro");
    expect(focusHref.searchParams.get("category")).toBe("reading");
    expect(focusHref.searchParams.get("task")).toBe("深度阅读");

    const scheduleHrefs = screen
      .getAllByRole("link", { name: "开始" })
      .map(
        link =>
          new URL(
            link.getAttribute("href") ?? "/pomodoro",
            "https://example.test"
          )
      );
    expect(
      scheduleHrefs.some(
        href =>
          href.pathname === "/pomodoro" &&
          href.searchParams.get("category") === "algorithm" &&
          href.searchParams.get("task") === "LeetCode热身"
      )
    ).toBe(true);

    const quickActionLink = screen.getByRole("link", { name: /开始一轮专注/ });
    const quickActionHref = new URL(
      quickActionLink.getAttribute("href") ?? "/pomodoro",
      "https://example.test"
    );
    expect(quickActionHref.searchParams.get("category")).toBe("reading");
    expect(quickActionHref.searchParams.get("task")).toBe("深度阅读");
  });

  it("falls back to the generic pomodoro entry when there is no schedule today", () => {
    render(<Dashboard />);

    expect(screen.getByText("今天暂时没有时间块安排。")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: /前往日程管理/ }).getAttribute("href")
    ).toBe("/schedule");
    expect(
      screen.getByRole("link", { name: /开始一轮专注/ }).getAttribute("href")
    ).toBe("/pomodoro");

    const evidenceHref = new URL(
      screen.getByRole("link", { name: /补记计划证据/ }).getAttribute("href") ??
        "/records",
      "https://example.test"
    );
    expect(evidenceHref.pathname).toBe("/records");
    expect(evidenceHref.searchParams.get("templateId")).toBe(
      "starter_ai_plan_evidence"
    );
    expect(evidenceHref.searchParams.get("field.evidence_status")).toBe(
      "partial"
    );
    expect(screen.getByText(/不会自动调用 AI/)).toBeTruthy();
  });

  it("prompts local admins to create their first backup before long-term use", () => {
    mocks.authUser = { id: 1, username: "local-admin", role: "admin" };
    mocks.authMode = { localServerMode: true };
    mocks.backups = [];

    render(<Dashboard />);

    const callout = screen.getByTestId("local-backup-callout");
    expect(callout.textContent).toContain("先建立首个本地安全基线");
    expect(callout.textContent).toContain("创建第一次完整快照");
    expect(callout.textContent).toContain("这条提醒会自动消失");
    expect(
      screen.getByRole("link", { name: "前往数据安全" }).getAttribute("href")
    ).toBe("/data");
  });

  it("shows a positive local safety baseline card once backups already exist", () => {
    mocks.authUser = { id: 1, username: "local-admin", role: "admin" };
    mocks.authMode = { localServerMode: true };
    mocks.backups = [
      {
        filename: "2026-04-18T08-00-00-000Z-manual.json",
        createdAt: "2026-04-18T08:00:00.000Z",
        size: 2048,
      },
      {
        filename: "2026-04-20T08-00-00-000Z-nightly.json",
        createdAt: "2026-04-20T08:00:00.000Z",
        size: 4096,
      },
    ];

    render(<Dashboard />);

    const baseline = screen.getByTestId("local-backup-baseline");
    expect(baseline.textContent).toContain("本地安全基线已建立");
    expect(baseline.textContent).toContain("当前实例已存在 2 个本地快照");
    expect(baseline.textContent).toContain(
      "2026-04-20T08-00-00-000Z-nightly.json"
    );
    expect(baseline.textContent).toContain("恢复准备度：基础");
    expect(baseline.textContent).toContain("再导出一次当前用户数据");
    expect(
      screen
        .getByRole("link", { name: "继续完善恢复准备度" })
        .getAttribute("href")
    ).toBe("/data");
    expect(screen.queryByTestId("local-backup-callout")).toBeNull();
  });

  it("upgrades the baseline card once user export has completed", () => {
    mocks.authUser = { id: 1, username: "local-admin", role: "admin" };
    mocks.authMode = { localServerMode: true };
    mocks.backups = [
      {
        filename: "2026-04-20T08-00-00-000Z-nightly.json",
        createdAt: "2026-04-20T08:00:00.000Z",
        size: 4096,
      },
    ];
    mocks.settingsValuesByKey[DATA_SAFETY_LOCAL_SETUP_GUIDE_KEY] =
      JSON.stringify({
        completedStepIds: ["export-user-data"],
        updatedAt: "2026-04-20T09:00:00.000Z",
      });

    render(<Dashboard />);

    const baseline = screen.getByTestId("local-backup-baseline");
    expect(baseline.textContent).toContain("本地安全基线已建立");
    expect(baseline.textContent).toContain("双恢复路径");
    expect(baseline.textContent).toContain("本地快照 + 用户导出”的双恢复路径");
    expect(
      screen.getByRole("link", { name: "查看数据安全" }).getAttribute("href")
    ).toBe("/data");
  });

  it("renders a weekly review trigger with trend and AI review links", () => {
    mocks.problems = [{ id: 1, date: "2026-04-20" }];
    mocks.contests = [{ id: 1, date: "2026-04-20" }];
    mocks.pomodoros = [{ id: 1, date: "2026-04-20", completed: true }];
    mocks.sleepRecords = [
      { id: 1, date: "2026-04-20", bedTime: "01:00", wakeTime: "07:30" },
    ];
    mocks.dailyGoals = [
      {
        id: 1,
        date: "2026-04-20",
        targetProblems: 3,
        completedProblems: 1,
      },
    ];

    render(<Dashboard />);

    const trigger = screen.getByTestId("dashboard-weekly-review-trigger");
    expect(trigger.textContent).toContain("本周建议复盘");
    expect(trigger.textContent).toContain("睡眠偏低");
    expect(trigger.textContent).toContain("今日目标有缺口");
    expect(trigger.textContent).toContain("专注启动偏慢");
    expect(trigger.textContent).toContain("本周刷题 1 题");
    expect(trigger.textContent).toContain("今日目标 1/3");
    expect(trigger.textContent).toContain("今日番茄 1 轮");
    expect(trigger.textContent).toContain("周均睡眠 6.5h");

    expect(
      within(trigger)
        .getByRole("link", { name: "查看趋势" })
        .getAttribute("href")
    ).toBe("/review?period=week");

    const aiHref = new URL(
      within(trigger)
        .getByRole("link", { name: "生成本周复盘" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(aiHref.pathname).toBe("/ai");
    expect(aiHref.searchParams.get("action")).toBe("review");
    expect(aiHref.searchParams.get("autoRun")).toBe("1");
    expect(aiHref.searchParams.get("reviewPeriod")).toBe("week");
    expect(aiHref.searchParams.get("reviewFocus")).toContain("睡眠偏低");
    expect(aiHref.searchParams.get("reviewFocus")).toContain("今日目标有缺口");
  });

  it("shows missing sleep data without turning no contest week into a review warning", () => {
    mocks.problems = [{ id: 1, date: "2026-04-20" }];
    mocks.pomodoros = Array.from({ length: 8 }, (_, index) => ({
      id: index + 1,
      date: "2026-04-20",
      completed: true,
    }));
    mocks.dailyGoals = [
      {
        id: 1,
        date: "2026-04-20",
        targetProblems: 1,
        completedProblems: 1,
      },
    ];

    render(<Dashboard />);

    const trigger = screen.getByTestId("dashboard-weekly-review-trigger");
    expect(trigger.textContent).toContain("本周建议复盘");
    expect(trigger.textContent).toContain("本周缺少睡眠记录");
    expect(trigger.textContent).toContain("周均睡眠 暂无");
    expect(trigger.textContent).not.toContain("本周暂无比赛记录");
  });

  it("uses the custom record deep-link for recent activity items", () => {
    mocks.customRecords = [
      {
        id: 21,
        date: "2026-04-20",
        createdAt: "2026-04-20T09:00:00.000Z",
        title: "项目复盘卡片",
        recordType: "project",
        value: null,
        unit: "",
      },
    ];

    render(<Dashboard />);

    expect(screen.getByText("项目复盘卡片")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "前往" }).getAttribute("href")
    ).toBe("/records?recordId=21");
  });

  it("renders saved AI favorite actions on the dashboard", () => {
    mocks.authUser = { id: 1, username: "local" };
    mocks.settingsValuesByKey[AI_PLAYBOOK_FAVORITES_KEY] = JSON.stringify([
      "quick-ai-governance-active-actions",
      "quick-ai-governance-dismissed-actions",
      "quick-ai-governance-completed-actions",
      "missing",
    ]);

    render(<Dashboard />);

    const card = screen.getByTestId("dashboard-ai-favorites");
    expect(within(card).getByText("AI 常用动作")).toBeTruthy();
    expect(within(card).getByText("3 个收藏")).toBeTruthy();
    expect(
      within(card).getByTestId(
        "dashboard-ai-favorite-quick-ai-governance-active-actions"
      )
    ).toBeTruthy();
    expect(
      within(card).getByTestId(
        "dashboard-ai-favorite-quick-ai-governance-dismissed-actions"
      )
    ).toBeTruthy();
    const completedCard = within(card).getByTestId(
      "dashboard-ai-favorite-quick-ai-governance-completed-actions"
    );
    expect(completedCard.textContent).toContain("搜索");
    expect(completedCard.textContent).toContain("搜索中心");
    const exportPanel = within(card).getByTestId(
      "dashboard-ai-favorites-export"
    );
    expect(exportPanel.textContent).toContain("常用动作导出");
    expect(
      within(exportPanel).getByRole("button", { name: "复制收藏摘要" })
    ).toBeTruthy();
    expect(
      within(exportPanel).getByRole("button", {
        name: "下载收藏 Markdown",
      })
    ).toBeTruthy();
    expect(
      within(exportPanel).getByRole("button", { name: "导出收藏 CSV" })
    ).toBeTruthy();
    const favoritesAiHref = new URL(
      within(exportPanel)
        .getByRole("link", { name: "AI 优化收藏" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(favoritesAiHref.pathname).toBe("/ai");
    expect(favoritesAiHref.searchParams.get("action")).toBe("inbox-preview");
    expect(favoritesAiHref.searchParams.get("autoRun")).toBe("1");
    expect(favoritesAiHref.searchParams.get("draftText")).toContain(
      "Dashboard"
    );
    expect(favoritesAiHref.searchParams.get("draftText")).toContain("高频入口");

    const activeHref = new URL(
      within(card)
        .getByRole("link", { name: /查找 查找可执行治理行动/ })
        .getAttribute("href") ?? "/search",
      "https://example.test"
    );
    expect(activeHref.pathname).toBe("/search");
    expect(activeHref.searchParams.get("q")).toBe("AI 治理 action_count");

    const completedHref = new URL(
      within(completedCard)
        .getByRole("link", { name: /查找 查找已处理治理行动/ })
        .getAttribute("href") ?? "/search",
      "https://example.test"
    );
    expect(completedHref.pathname).toBe("/search");
    expect(completedHref.searchParams.get("q")).toBe(
      "AI 治理 completed_action_count"
    );
  });

  it("renders context-aware AI recommendations on the dashboard", () => {
    mocks.authUser = { id: 1, username: "local" };
    mocks.customRecords = [
      {
        id: 21,
        date: "2026-04-20",
        createdAt: "2026-04-20T09:00:00.000Z",
        title: "YurriTime 推荐系统",
        recordType: "project",
        value: null,
        unit: "",
      },
      {
        id: 22,
        date: "2026-04-19",
        createdAt: "2026-04-19T09:00:00.000Z",
        title: "AI 工作台",
        recordType: "project",
        value: null,
        unit: "",
      },
      {
        id: 23,
        date: "2026-04-18",
        createdAt: "2026-04-18T09:00:00.000Z",
        title: "训练恢复",
        recordType: "health",
        value: null,
        unit: "",
      },
      {
        id: 24,
        date: "2026-04-17",
        createdAt: "2026-04-17T09:00:00.000Z",
        title: "论文阅读",
        recordType: "reading",
        value: null,
        unit: "",
      },
      {
        id: 25,
        date: "2026-04-16",
        createdAt: "2026-04-16T09:00:00.000Z",
        title: "训练记录",
        recordType: "health",
        value: null,
        unit: "",
      },
    ];

    render(<Dashboard />);

    const card = screen.getByTestId("dashboard-ai-recommendations");
    expect(within(card).getByText("AI 推荐动作")).toBeTruthy();
    expect(within(card).getByText("3 个推荐")).toBeTruthy();
    expect(
      within(card).getByTestId("dashboard-ai-recommendation-quick-project-plan")
    ).toBeTruthy();
    expect(
      within(card).getByTestId(
        "dashboard-ai-recommendation-quick-custom-record-review"
      )
    ).toBeTruthy();
    expect(
      within(card).getByTestId("dashboard-ai-recommendation-quick-ai-review")
    ).toBeTruthy();
    expect(card.textContent).toContain("2 条项目记录");
    expect(card.textContent).toContain("5 条自定义记录");
    expect(card.textContent).toContain("3 类自定义记录");
    expect(card.textContent).toContain("为什么推荐");
    expect(card.textContent).toContain("项目示例：YurriTime 推荐系统");
    expect(card.textContent).toContain("记录示例：YurriTime 推荐系统");
    expect(card.textContent).toContain("覆盖类型：health、project、reading");
    expect(card.textContent).toContain("推荐调试");
    expect(card.textContent).toContain("展示中 3 / 已隐藏 0 / 未入选");
    expect(card.textContent).toContain("基础分：109");
    expect(card.textContent).toContain(
      "分数组成：项目记录趋势 +88；周一规划节奏（附加） +20；默认项目规划（附加） +1"
    );
    expect(card.textContent).toContain(
      "信号权重：项目记录趋势：上下文 / 主信号 100%；周一规划节奏（附加）：上下文 / 附加 25%，原始 +78；默认项目规划（附加）：默认兜底 / 附加固定 1 分，原始 +32"
    );
    expect(
      within(card).getByTestId(
        "dashboard-ai-recommendation-details-quick-project-plan"
      )
    ).toBeTruthy();
    const analysisPanel = within(card).getByTestId(
      "dashboard-ai-recommendation-analysis"
    );
    expect(analysisPanel.textContent).toContain("推荐分析");
    expect(analysisPanel.textContent).toContain("当前推荐和推荐诊断两种视角");
    const exportPanel = within(analysisPanel).getByTestId(
      "dashboard-ai-recommendations-export"
    );
    expect(exportPanel.textContent).toContain("推荐摘要");
    expect(
      within(exportPanel).getByRole("button", { name: "复制推荐摘要" })
    ).toBeTruthy();
    expect(
      within(exportPanel).getByRole("button", {
        name: "下载推荐 Markdown",
      })
    ).toBeTruthy();
    expect(
      within(exportPanel).getByRole("button", { name: "导出推荐 CSV" })
    ).toBeTruthy();
    const recommendationAiHref = new URL(
      within(exportPanel)
        .getByRole("link", { name: "AI 生成执行清单" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(recommendationAiHref.pathname).toBe("/ai");
    expect(recommendationAiHref.searchParams.get("action")).toBe(
      "inbox-preview"
    );
    expect(recommendationAiHref.searchParams.get("draftText")).toContain(
      "今天的执行清单"
    );
    expect(recommendationAiHref.searchParams.get("draftText")).toContain(
      "项目 AI 规划"
    );
    const diagnosticsExportPanel = within(analysisPanel).getByTestId(
      "dashboard-ai-recommendation-diagnostics-export"
    );
    expect(diagnosticsExportPanel.textContent).toContain("推荐诊断");
    expect(
      within(diagnosticsExportPanel).getByRole("button", {
        name: "复制推荐诊断",
      })
    ).toBeTruthy();
    expect(
      within(diagnosticsExportPanel).getByRole("button", {
        name: "下载诊断 Markdown",
      })
    ).toBeTruthy();
    expect(
      within(diagnosticsExportPanel).getByRole("button", {
        name: "导出诊断 CSV",
      })
    ).toBeTruthy();
    const diagnosticsAiHref = new URL(
      within(diagnosticsExportPanel)
        .getByRole("link", { name: "AI 分析推荐" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(diagnosticsAiHref.pathname).toBe("/ai");
    expect(diagnosticsAiHref.searchParams.get("action")).toBe("inbox-preview");
    expect(diagnosticsAiHref.searchParams.get("draftText")).toContain(
      "AI 推荐诊断"
    );
    expect(diagnosticsAiHref.searchParams.get("draftText")).toContain(
      "Dashboard 推荐调试"
    );
    expect(diagnosticsAiHref.searchParams.get("draftText")).toContain(
      "项目 AI 规划"
    );

    const planHref = new URL(
      within(
        within(card).getByTestId(
          "dashboard-ai-recommendation-quick-project-plan"
        )
      )
        .getByRole("link", { name: /运行 项目 AI 规划/ })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(planHref.pathname).toBe("/ai");
    expect(planHref.searchParams.get("action")).toBe("planning");
    expect(planHref.searchParams.get("autoRun")).toBe("1");
  });

  it("does not surface stale governance snapshot status recommendations when the live queue is empty", () => {
    mocks.authUser = { id: 1, username: "local" };
    mocks.customRecords = [
      {
        id: 41,
        date: "2026-04-20",
        createdAt: "2026-04-20T09:00:00.000Z",
        title: "AI 治理快照 2026-04-20",
        recordType: "ai-governance-snapshot",
        value: 64,
        unit: "score",
        tags: ["ai", "governance", "watch"],
        notes: buildStructuredCustomRecordNotes(
          {
            id: "starter_ai_governance_snapshot",
            name: "AI 治理快照",
            description: "",
            recordType: "ai-governance-snapshot",
            defaultTitle: "AI 治理快照",
            defaultUnit: "score",
            defaultTags: ["ai", "governance", "snapshot"],
            fields: [],
          },
          {
            snapshot_title: "AI 治理快照 2026-04-20",
            governance_score: 64,
            governance_level: "watch",
            risk_summary: "仍有治理动作待处理。",
            issue_count: 2,
            action_count: 3,
            dismissed_action_count: 1,
            completed_action_count: 2,
          },
          ""
        ),
      },
    ];

    render(<Dashboard />);

    const card = screen.getByTestId("dashboard-ai-recommendations");
    expect(
      within(card).queryByTestId(
        "dashboard-ai-recommendation-quick-ai-governance-active-actions"
      )
    ).toBeNull();
  });

  it("surfaces live governance status recommendations without saved snapshots", () => {
    mocks.authUser = { id: 1, username: "local" };
    mocks.aiConfigState = {
      routingPreferences: {
        configTest: null,
        preview: "local",
        records: null,
        analysis: null,
        review: "cloud",
        planning: "cloud",
        memory: null,
        alerts: null,
        workflow: "cloud",
      },
      profiles: [
        {
          id: "local",
          providerLabel: "Local",
          model: "qwen2.5:14b-instruct",
          baseUrl: "http://127.0.0.1:11434/v1",
        },
        {
          id: "cloud",
          providerLabel: "Cloud",
          model: "gpt-4o-mini",
          baseUrl: "https://api.openai.com/v1",
        },
      ],
    };
    mocks.aiRuns = [
      {
        id: "run-review-1",
        feature: "review",
        status: "failed",
        createdAt: "2026-05-08T08:00:00.000Z",
        updatedAt: "2026-05-08T08:00:00.000Z",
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
        error: "timeout",
        provider: {
          providerType: "openai-responses",
          providerLabel: "Cloud",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
          configFingerprint: "fp1",
        },
      },
      {
        id: "run-review-2",
        feature: "review",
        status: "failed",
        createdAt: "2026-05-08T09:00:00.000Z",
        updatedAt: "2026-05-08T09:00:00.000Z",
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
        error: "timeout",
        provider: {
          providerType: "openai-responses",
          providerLabel: "Cloud",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
          configFingerprint: "fp1",
        },
      },
    ];

    render(<Dashboard />);

    const card = screen.getByTestId("dashboard-ai-recommendations");
    expect(
      within(card).getByTestId(
        "dashboard-ai-recommendation-quick-ai-governance-active-actions"
      )
    ).toBeTruthy();
    expect(card.textContent).toContain("2 项可执行行动");
  });

  it("surfaces an AI plan evidence support alert on the dashboard", () => {
    mocks.authUser = { id: 1, username: "local" };
    mocks.customRecords = [
      {
        id: 31,
        date: "2026-04-18",
        createdAt: "2026-04-18T08:00:00.000Z",
        title: "AI 周计划",
        recordType: "ai-weekly-plan",
        tags: ["ai", "plan", "week", "algorithm"],
        value: null,
        unit: "",
      },
      {
        id: 32,
        date: "2026-04-19",
        createdAt: "2026-04-19T09:00:00.000Z",
        title: "AI 执行证据：完成算法训练",
        recordType: "ai-plan-evidence",
        tags: ["ai", "plan-evidence"],
        notes: buildAiPlanEvidenceNotes(
          {
            evidence_title: "AI 执行证据：完成算法训练",
            evidence_status: "partial",
            evidence_score: 70,
            evidence_result: "完成算法训练，但还没有补齐验收信息。",
            verification_method: "",
            artifact_ref: "",
          },
          "完成算法训练，待补验证方式和产物。"
        ),
        value: null,
        unit: "",
      },
      {
        id: 33,
        date: "2026-04-20",
        createdAt: "2026-04-20T09:00:00.000Z",
        title: "AI 执行证据：补齐产物",
        recordType: "ai-plan-evidence",
        tags: ["ai", "plan-evidence"],
        notes: buildAiPlanEvidenceNotes(
          {
            evidence_title: "AI 执行证据：补齐产物",
            evidence_status: "partial",
            evidence_score: 80,
            evidence_result: "已经人工验收，但还没有补齐产物引用。",
            verification_method: "人工验收完成",
            artifact_ref: "",
          },
          "只缺产物。"
        ),
        value: null,
        unit: "",
      },
    ];

    render(<Dashboard />);

    const alert = screen.getByTestId(
      "dashboard-ai-plan-evidence-support-alert"
    );
    expect(alert.textContent).toContain("计划证据需要补强");
    expect(alert.textContent).toContain("缺少验证方式或证据产物");
    expect(alert.textContent).toContain("支撑缺口：缺验证 1 条，缺产物 2 条");
    expect(alert.textContent).toContain("中等证据债务");
    expect(alert.textContent).toContain("SLA：今日新增 1 条，新近待补 1 条");
    expect(alert.textContent).toContain(
      "确认成本：待确认 2 条，必须确认 1 条，可直接补 0 条"
    );
    expect(alert.textContent).toContain("15 分钟冲刺");
    expect(alert.textContent).toContain("高风险 1 条");
    expect(alert.textContent).toContain("下一条：AI 执行证据：完成算法训练");
    expect(alert.textContent).toContain("最高优先级");
    expect(alert.textContent).toContain("积压 1 天");
    expect(alert.textContent).toContain("高风险");
    expect(alert.textContent).toContain("排序原因：最高优先级");
    expect(alert.textContent).toContain("缺少验证方式和证据产物");
    expect(alert.textContent).toContain("必须确认");
    expect(alert.textContent).toContain("AI 生成待确认问题");
    expect(alert.textContent).toContain("最小完成：完成标准：必须确认");
    expect(alert.textContent).toContain("优先压低高风险缺口");
    expect(alert.textContent).toContain("优先补双字段支撑");
    expect(screen.getAllByText("缺验证").length).toBeGreaterThan(0);
    expect(screen.getAllByText("缺产物").length).toBeGreaterThan(0);

    const gapSearchHref = new URL(
      within(alert)
        .getByRole("link", { name: "查看缺口" })
        .getAttribute("href") ?? "/search",
      "https://example.test"
    );
    expect(gapSearchHref.pathname).toBe("/search");
    expect(gapSearchHref.searchParams.get("q")).toBe("证据缺口");

    const supportHref = new URL(
      within(alert)
        .getByRole("link", { name: "处理下一条" })
        .getAttribute("href") ?? "/records",
      "https://example.test"
    );
    expect(supportHref.pathname).toBe("/records");
    expect(supportHref.searchParams.get("templateId")).toBe(
      "starter_ai_plan_evidence"
    );
    expect(supportHref.searchParams.get("field.next_gap")).toContain(
      "缺少验证方式和证据产物"
    );
    expect(supportHref.searchParams.get("field.evidence_result")).toContain(
      "AI 执行证据：完成算法训练"
    );

    const aiHelpHref = new URL(
      within(alert)
        .getByRole("link", { name: "AI 帮补下一条" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(aiHelpHref.pathname).toBe("/ai");

    const confirmationHref = new URL(
      within(alert)
        .getByRole("link", { name: "AI 生成待确认问题" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(confirmationHref.pathname).toBe("/ai");
    expect(confirmationHref.searchParams.get("draftText")).toContain(
      "待确认问题包"
    );
    expect(aiHelpHref.searchParams.get("action")).toBe("inbox-preview");
    expect(aiHelpHref.searchParams.get("autoRun")).toBe("1");
    expect(aiHelpHref.searchParams.get("draftText")).toContain(
      "AI 执行证据：完成算法训练"
    );
    expect(aiHelpHref.searchParams.get("draftText")).toContain(
      "缺少字段：验证方式和证据产物"
    );

    const triageHref = new URL(
      within(alert)
        .getByRole("link", { name: "AI 生成补齐计划" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(triageHref.pathname).toBe("/ai");
    expect(triageHref.searchParams.get("action")).toBe("inbox-preview");
    expect(triageHref.searchParams.get("autoRun")).toBe("1");
    expect(triageHref.searchParams.get("draftText")).toContain(
      "队列范围：全部 2 条"
    );
    expect(triageHref.searchParams.get("draftText")).toContain(
      "AI 执行证据：完成算法训练"
    );
    expect(triageHref.searchParams.get("draftText")).toContain(
      "AI 执行证据：补齐产物"
    );

    const dailyHref = new URL(
      within(alert)
        .getByRole("link", { name: "AI 生成今日清单" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(dailyHref.pathname).toBe("/ai");
    expect(dailyHref.searchParams.get("draftText")).toContain(
      "今日清单：优先 2/2 条"
    );
    expect(dailyHref.searchParams.get("draftText")).toContain("今日执行清单");

    const sprintHref = new URL(
      within(alert)
        .getByRole("link", { name: "AI 生成15分钟冲刺" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(sprintHref.pathname).toBe("/ai");
    expect(sprintHref.searchParams.get("draftText")).toContain(
      "15 分钟内可完成的冲刺计划"
    );
    expect(sprintHref.searchParams.get("draftText")).toContain("预计总计");

    const highRiskHref = new URL(
      within(alert)
        .getByRole("link", { name: "AI 生成高风险计划" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(highRiskHref.pathname).toBe("/ai");
    expect(highRiskHref.searchParams.get("draftText")).toContain(
      "高风险优先补证据计划"
    );
    expect(highRiskHref.searchParams.get("draftText")).toContain(
      "队列范围：高风险 1/2 条"
    );
    expect(highRiskHref.searchParams.get("draftText")).toContain(
      "AI 执行证据：完成算法训练"
    );
    expect(highRiskHref.searchParams.get("draftText")).not.toContain(
      "AI 执行证据：补齐产物"
    );
  });

  it("honors and updates dashboard AI recommendation snoozes", () => {
    seedAiRecommendationRecords();
    mocks.settingsValuesByKey[AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY] =
      JSON.stringify([
        {
          actionId: "quick-project-plan",
          dismissedUntil: "2026-04-21T10:30:00.000Z",
          dismissedAt: "2026-04-20T10:30:00.000Z",
        },
      ]);

    render(<Dashboard />);

    const card = screen.getByTestId("dashboard-ai-recommendations");
    expect(card.textContent).toContain("已隐藏 1 个");
    expect(
      within(card).queryByTestId(
        "dashboard-ai-recommendation-quick-project-plan"
      )
    ).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "恢复推荐" }));
    expect(mocks.settingsSetMutate).toHaveBeenCalledWith({
      key: AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY,
      value: "[]",
    });

    fireEvent.click(
      within(
        within(card).getByTestId(
          "dashboard-ai-recommendation-quick-custom-record-review"
        )
      ).getByRole("button", {
        name: /隐藏 7 天 自定义记录 AI 复盘/,
      })
    );
    expect(mocks.settingsSetMutate).toHaveBeenLastCalledWith({
      key: AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY,
      value: expect.stringContaining("2026-04-27T10:30:00.000Z"),
    });
  });

  it("surfaces dashboard custom recommendation rule visibility", () => {
    seedAiRecommendationRecords();
    mocks.settingsValuesByKey[AI_PLAYBOOK_CUSTOM_RECOMMENDATION_RULES_KEY] =
      JSON.stringify([
        {
          id: "rule-project",
          actionId: "quick-project-plan",
          label: "项目条件",
          score: 90,
          enabled: true,
          conditions: {
            weekdays: [1],
            recordTypes: ["project"],
            minRecentRecords: 2,
          },
          createdAt: "2026-04-20T10:00:00.000Z",
          updatedAt: "2026-04-20T10:00:00.000Z",
        },
        {
          id: "rule-friday",
          actionId: "quick-ai-review",
          label: "周五复盘",
          score: 80,
          enabled: true,
          conditions: { weekdays: [5] },
          createdAt: "2026-04-20T10:00:00.000Z",
          updatedAt: "2026-04-20T10:00:00.000Z",
        },
      ]);

    render(<Dashboard />);

    const card = screen.getByTestId("dashboard-ai-recommendations");
    expect(card.textContent).toContain(
      "已读取 2 条自定义推荐规则，其中 1 条当前生效"
    );
    expect(card.textContent).toContain("规则 1/2 生效");
    expect(card.textContent).toContain("自定义规则：项目条件");
    expect(card.textContent).toContain("自定义规则：周五复盘");
    expect(card.textContent).toContain("未生效：当前是");
    expect(
      within(card)
        .getByRole("link", { name: "管理自定义推荐规则" })
        .getAttribute("href")
    ).toBe("/ai");
  });

  it("surfaces enabled AI routines on dashboard without batch execution", () => {
    mocks.authUser = { id: 1, username: "local" };
    mocks.settingsValuesByKey[AI_PLAYBOOK_ROUTINES_KEY] = JSON.stringify([
      {
        id: "routine-morning",
        label: "晨间启动",
        description: "先趋势再规划",
        actionIds: ["quick-ai-memory", "quick-project-plan"],
        enabled: true,
        category: "daily",
        cadence: "daily",
        priority: "high",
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
      {
        id: "routine-archived",
        label: "归档例程",
        description: "",
        actionIds: ["quick-ai-review"],
        enabled: true,
        archived: true,
        createdAt: "2026-04-30T10:00:00.000Z",
        updatedAt: "2026-04-30T10:00:00.000Z",
      },
    ]);
    mocks.settingsValuesByKey[AI_PLAYBOOK_ROUTINE_PROGRESS_KEY] =
      JSON.stringify([
        {
          routineId: "routine-morning",
          actionId: "quick-ai-memory",
          localDate: new Date().toISOString().slice(0, 10),
          completedAt: new Date().toISOString(),
        },
      ]);

    render(<Dashboard />);

    const card = screen.getByTestId("dashboard-ai-routines");
    expect(card.textContent).toContain("AI 例程");
    expect(card.textContent).toContain("不会批量自动执行");
    expect(card.textContent).toContain("晨间启动");
    expect(card.textContent).not.toContain("停用例程");
    expect(card.textContent).not.toContain("归档例程");
    expect(card.textContent).toContain("今日优先下一步");
    expect(card.textContent).toContain("点击仍然只打开这一项");
    expect(card.textContent).toContain("今日应处理 1 个");
    expect(card.textContent).toContain("需关注 1 个");
    expect(card.textContent).toContain("节奏状态：今日应处理");
    expect(card.textContent).toContain("日常");
    expect(card.textContent).toContain("每天");
    expect(card.textContent).toContain("高优先级");
    expect(card.textContent).toContain("AI 趋势问答 -> 项目 AI 规划");
    expect(card.textContent).toContain("今日已点击");
    expect(card.textContent).toContain("下一步：项目 AI 规划");
    expect(card.textContent).toContain("近 7 天完成率");
    expect(card.textContent).toContain("健康判断：今日应处理");
    expect(card.textContent).toContain("建议：可以考虑减少步骤");
    const maintenanceQueue = within(card).getByTestId(
      "dashboard-ai-routine-maintenance-queue"
    );
    expect(maintenanceQueue.textContent).toContain("例程维护队列");
    expect(maintenanceQueue.textContent).toContain("晨间启动");
    expect(maintenanceQueue.textContent).toContain("只读");
    expect(within(maintenanceQueue).queryAllByRole("link")).toHaveLength(0);
    const exportPanel = within(card).getByTestId(
      "dashboard-ai-routines-export"
    );
    expect(exportPanel.textContent).toContain("例程摘要导出");
    expect(
      within(exportPanel).getByRole("button", { name: "复制例程摘要" })
    ).toBeTruthy();
    expect(
      within(exportPanel).getByRole("button", {
        name: "下载例程 Markdown",
      })
    ).toBeTruthy();
    expect(
      within(exportPanel).getByRole("button", { name: "导出例程 CSV" })
    ).toBeTruthy();
    const routinesAiHref = new URL(
      within(exportPanel)
        .getByRole("link", { name: "AI 维护例程" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(routinesAiHref.pathname).toBe("/ai");
    expect(routinesAiHref.searchParams.get("action")).toBe("inbox-preview");
    expect(routinesAiHref.searchParams.get("draftText")).toContain(
      "Dashboard 日常使用"
    );
    expect(routinesAiHref.searchParams.get("draftText")).toContain(
      "例程维护方案"
    );
    const routineArticle = within(card).getByTestId(
      "dashboard-ai-routine-routine-morning"
    );
    expect(
      within(routineArticle)
        .getByRole("link", { name: /运行 AI 趋势问答/ })
        .getAttribute("href")
    ).toContain("action=memory-query");
    const planLinks = within(card).getAllByRole("link", {
      name: /运行 项目 AI 规划/,
    });
    expect(planLinks).toHaveLength(2);
    for (const planLink of planLinks) {
      expect(planLink.getAttribute("href")).toContain("action=planning");
    }
    fireEvent.click(
      within(routineArticle).getByRole("link", { name: /运行 项目 AI 规划/ })
    );
    expect(mocks.settingsSetMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        key: AI_PLAYBOOK_ROUTINE_PROGRESS_KEY,
      })
    );
    expect(mocks.settingsSetData).toHaveBeenCalledWith(
      { key: AI_PLAYBOOK_ROUTINE_PROGRESS_KEY },
      expect.stringContaining("quick-project-plan")
    );
    fireEvent.click(within(card).getByRole("button", { name: "重置今日进度" }));
    expect(mocks.settingsSetData).toHaveBeenCalledWith(
      { key: AI_PLAYBOOK_ROUTINE_PROGRESS_KEY },
      "[]"
    );
    expect(
      within(routineArticle)
        .getByRole("link", { name: /运行 项目 AI 规划/ })
        .getAttribute("href")
    ).toContain("action=planning");
    expect(
      within(card)
        .getByRole("link", { name: /管理 AI 例程/ })
        .getAttribute("href")
    ).toBe("/ai");
  });

  it("honors and updates dashboard AI recommendation feedback", () => {
    seedAiRecommendationRecords();
    mocks.settingsValuesByKey[AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_KEY] =
      JSON.stringify([
        {
          actionId: "quick-project-plan",
          reason: "done",
          feedbackAt: "2026-04-20T10:30:00.000Z",
          count: 1,
        },
      ]);

    render(<Dashboard />);

    const card = screen.getByTestId("dashboard-ai-recommendations");
    expect(card.textContent).toContain("已反馈 1 个");

    const firstRecommendation = card.querySelector(
      "[data-testid^='dashboard-ai-recommendation-']"
    );
    expect(firstRecommendation?.getAttribute("data-testid")).toBe(
      "dashboard-ai-recommendation-quick-custom-record-review"
    );

    fireEvent.click(
      within(
        within(card).getByTestId(
          "dashboard-ai-recommendation-quick-custom-record-review"
        )
      ).getByRole("button", {
        name: /不相关 自定义记录 AI 复盘/,
      })
    );
    expect(mocks.settingsSetMutate).toHaveBeenCalledWith({
      key: AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_KEY,
      value: expect.stringContaining('"not_relevant"'),
    });

    fireEvent.click(screen.getByRole("button", { name: "重置反馈" }));
    expect(mocks.settingsSetMutate).toHaveBeenCalledWith({
      key: AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_KEY,
      value: "[]",
    });
  });

  it("ignores stale dashboard recommendation snooze save failures", () => {
    seedAiRecommendationRecords();
    const initialDismissal = JSON.stringify([
      {
        actionId: "quick-project-plan",
        dismissedUntil: "2026-04-21T10:30:00.000Z",
        dismissedAt: "2026-04-20T10:30:00.000Z",
      },
    ]);
    mocks.settingsValuesByKey[AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY] =
      initialDismissal;

    render(<Dashboard />);

    fireEvent.click(screen.getByRole("button", { name: "恢复推荐" }));
    const restoreVariables = mocks.settingsSetMutate.mock.calls.at(-1)?.[0];
    expect(restoreVariables).toEqual({
      key: AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY,
      value: "[]",
    });

    fireEvent.click(
      within(
        screen
          .getByTestId("dashboard-ai-recommendations")
          .querySelector(
            "[data-testid='dashboard-ai-recommendation-quick-custom-record-review']"
          ) as HTMLElement
      ).getByRole("button", {
        name: /稍后 1 天 自定义记录 AI 复盘/,
      })
    );
    const snoozeVariables = mocks.settingsSetMutate.mock.calls.at(-1)?.[0];
    expect(snoozeVariables).toMatchObject({
      key: AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY,
      value: expect.stringContaining("quick-custom-record-review"),
    });

    mocks.settingsSetData.mockClear();
    for (const options of mocks.settingsSetOptions) {
      options.onError?.(new Error("stale restore failed"), restoreVariables);
    }
    expect(mocks.settingsSetData).not.toHaveBeenCalled();

    for (const options of mocks.settingsSetOptions) {
      options.onError?.(new Error("current snooze failed"), snoozeVariables);
    }
    expect(mocks.settingsSetData).toHaveBeenCalledWith(
      { key: AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY },
      initialDismissal
    );
  });

  it("uses the latest valid file for a favorite file AI action", () => {
    mocks.authUser = { id: 1, username: "local" };
    mocks.settingsValuesByKey[AI_PLAYBOOK_FAVORITES_KEY] = JSON.stringify([
      "quick-ai-file",
    ]);
    mocks.files = [
      {
        id: 1,
        filename: "old-notes.md",
        createdAt: "2026-04-18T08:00:00.000Z",
      },
      {
        id: 2,
        filename: "latest-brief.pdf",
        createdAt: "2026-04-20T08:00:00.000Z",
      },
      {
        id: 0,
        filename: "invalid-newer.pdf",
        createdAt: "2026-04-21T08:00:00.000Z",
      },
    ];

    render(<Dashboard />);

    const card = screen.getByTestId("dashboard-ai-favorites");
    const href = new URL(
      within(card)
        .getByRole("link", { name: /运行 打开文件智能/ })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );

    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("file-analysis");
    expect(href.searchParams.get("fileId")).toBe("2");
    expect(href.searchParams.get("autoRun")).toBe("1");
  });

  it("falls back to upload when a favorite file AI action has no valid file", () => {
    mocks.authUser = { id: 1, username: "local" };
    mocks.settingsValuesByKey[AI_PLAYBOOK_FAVORITES_KEY] = JSON.stringify([
      "quick-file-project-draft",
    ]);
    mocks.files = [
      {
        id: -1,
        filename: "invalid.pdf",
        createdAt: "2026-04-20T08:00:00.000Z",
      },
    ];

    render(<Dashboard />);

    const card = screen.getByTestId("dashboard-ai-favorites");
    expect(
      within(card)
        .getByRole("link", { name: /去上传 文件转项目草稿/ })
        .getAttribute("href")
    ).toBe("/files?upload=1");
  });

  it("cleans stale and merges duplicate run-log presets from the governance card", () => {
    mocks.authUser = { id: 1, username: "local" };
    mocks.aiRuns = [
      {
        id: "run_openai_failed",
        feature: "planning",
        status: "failed",
        createdAt: "2026-05-04T08:00:00.000Z",
        updatedAt: "2026-05-04T08:00:00.000Z",
        confirmedAt: null,
        undoneAt: null,
        inputText: "规划本周任务",
        summary: "",
        warnings: [],
        followUpQuestions: [],
        artifacts: [],
        operations: [],
        appliedOperations: [],
        responseText: "",
        error: "供应商超时",
        provider: {
          providerType: "openai-responses",
          providerLabel: "OpenAI",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4.1-mini",
        },
      },
    ];
    mocks.settingsValuesByKey[AI_RUN_LOG_PRESETS_KEY] =
      serializeAiRunLogPresets([
        {
          id: "preset-stale",
          label: "旧规划失败",
          sourceLabel: "计划生成",
          sourceType: "route-scope",
          pinned: false,
          usageCount: 1,
          lastOpenedAt: "2026-03-01T00:00:00.000Z",
          searchText: "timeout",
          feature: "planning",
          status: "failed",
          providerType: "openai-responses",
          routeScope: "planning",
          scope: "has-error",
          createdAt: "2026-03-01T00:00:00.000Z",
          updatedAt: "2026-03-01T00:00:00.000Z",
        },
        {
          id: "preset-provider",
          label: "Provider 失败 · OpenAI",
          sourceLabel: "OpenAI",
          sourceType: "provider-health",
          pinned: true,
          usageCount: 5,
          lastOpenedAt: "2026-05-04T08:05:00.000Z",
          searchText: "供应商超时",
          feature: "all",
          status: "failed",
          providerType: "openai-responses",
          routeScope: "all",
          scope: "all",
          createdAt: "2026-05-04T08:00:00.000Z",
          updatedAt: "2026-05-04T08:00:00.000Z",
        },
        {
          id: "preset-provider-copy",
          label: "OpenAI 失败副本",
          sourceLabel: null,
          sourceType: "manual",
          pinned: false,
          usageCount: 2,
          lastOpenedAt: "2026-05-03T08:05:00.000Z",
          searchText: "供应商超时",
          feature: "all",
          status: "failed",
          providerType: "openai-responses",
          routeScope: "all",
          scope: "all",
          createdAt: "2026-05-03T08:00:00.000Z",
          updatedAt: "2026-05-03T08:00:00.000Z",
        },
      ]);

    render(<Dashboard />);

    const maintenance = screen.getByTestId(
      "dashboard-ai-governance-run-log-preset-maintenance"
    );
    fireEvent.click(
      within(maintenance).getByRole("button", { name: "清理长期未用预设" })
    );
    expect(mocks.settingsSetMutate).toHaveBeenLastCalledWith({
      key: AI_RUN_LOG_PRESETS_KEY,
      value: expect.not.stringContaining("旧规划失败"),
    });
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "已清理 1 个长期未用的运行日志预设，已定位到维护结果"
    );

    fireEvent.click(
      within(maintenance).getByRole("button", { name: "合并重复筛选" })
    );
    expect(mocks.settingsSetMutate).toHaveBeenLastCalledWith({
      key: AI_RUN_LOG_PRESETS_KEY,
      value: expect.stringContaining('"usageCount":7'),
    });
    expect(
      String(mocks.settingsSetMutate.mock.calls.at(-1)?.[0]?.value ?? "")
    ).not.toContain("OpenAI 失败副本");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "已合并 1 个重复运行日志预设，已定位到维护结果"
    );
  });

  it("surfaces provider routing diagnostics on the governance card", async () => {
    mocks.authUser = { id: 1, username: "local" };
    mocks.aiConfigState = {
      routingPreferences: {
        configTest: null,
        preview: "local",
        records: null,
        analysis: null,
        review: "cloud",
        planning: "cloud",
        memory: null,
        alerts: null,
        workflow: "cloud",
      },
      profiles: [
        {
          id: "local",
          providerLabel: "Local",
          model: "qwen2.5:14b-instruct",
          baseUrl: "http://127.0.0.1:11434/v1",
        },
        {
          id: "cloud",
          providerLabel: "Cloud",
          model: "gpt-4o-mini",
          baseUrl: "https://api.openai.com/v1",
        },
      ],
    };
    mocks.aiRuns = [
      {
        id: "run-review-1",
        feature: "review",
        status: "failed",
        createdAt: "2026-05-08T08:00:00.000Z",
        updatedAt: "2026-05-08T08:00:00.000Z",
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
        error: "timeout",
        provider: {
          providerType: "openai-responses",
          providerLabel: "Cloud",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
          configFingerprint: "fp1",
        },
      },
      {
        id: "run-review-2",
        feature: "review",
        status: "failed",
        createdAt: "2026-05-08T09:00:00.000Z",
        updatedAt: "2026-05-08T09:00:00.000Z",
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
        error: "timeout",
        provider: {
          providerType: "openai-responses",
          providerLabel: "Cloud",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
          configFingerprint: "fp1",
        },
      },
    ];

    render(<Dashboard />);

    const diagnostics = screen.getByTestId(
      "dashboard-ai-governance-routing-diagnostics"
    );
    expect(diagnostics.textContent).toContain("Provider 路由诊断");
    expect(diagnostics.textContent).toContain("记录提取/文件问答");
    expect(diagnostics.textContent).toContain("未指定");
    expect(diagnostics.textContent).toContain("周/月复盘");
    expect(diagnostics.textContent).toContain("失败率偏高");
    expect(diagnostics.textContent).toContain("可考虑切换到 Local");

    const failedHref = new URL(
      within(diagnostics)
        .getByRole("link", { name: "查看失败日志" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(failedHref.searchParams.get("runLogRouteScope")).toBe("review");
    expect(failedHref.searchParams.get("runLogStatus")).toBe("failed");

    const patchPreview = screen.getByTestId(
      "dashboard-ai-governance-routing-patch-preview"
    );
    expect(patchPreview.textContent).toContain("建议路由补丁预览");
    fireEvent.click(
      within(patchPreview).getByRole("button", { name: "一键应用建议路由" })
    );

    expect(mocks.aiConfigSetData).toHaveBeenCalledWith(
      undefined,
      expect.objectContaining({
        routingPreferences: expect.objectContaining({
          records: "local",
          review: "local",
          preview: "local",
          planning: "cloud",
        }),
      })
    );
    expect(mocks.aiConfigSetMutateAsync).toHaveBeenCalledWith({
      action: "set-routing",
      routingPreferences: expect.objectContaining({
        records: "local",
        review: "local",
        preview: "local",
        planning: "cloud",
      }),
    });

    await Promise.resolve();
    await Promise.resolve();
    expect(mocks.aiConfigInvalidate).toHaveBeenCalled();
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "已应用建议路由补丁，正在打开路由配置"
    );
    expect(mocks.setLocation).toHaveBeenCalledWith(
      "/ai?section=ai-provider-config"
    );
  });

  it("can snooze and restore governance actions from the action queue", () => {
    mocks.authUser = { id: 1, username: "local" };
    mocks.aiConfigState = {
      routingPreferences: {
        configTest: null,
        preview: "local",
        records: null,
        analysis: null,
        review: "cloud",
        planning: "cloud",
        memory: null,
        alerts: null,
        workflow: "cloud",
      },
      profiles: [
        {
          id: "local",
          providerLabel: "Local",
          model: "qwen2.5:14b-instruct",
          baseUrl: "http://127.0.0.1:11434/v1",
        },
        {
          id: "cloud",
          providerLabel: "Cloud",
          model: "gpt-4o-mini",
          baseUrl: "https://api.openai.com/v1",
        },
      ],
    };
    mocks.aiRuns = [
      {
        id: "run-review-1",
        feature: "review",
        status: "failed",
        createdAt: "2026-05-08T08:00:00.000Z",
        updatedAt: "2026-05-08T08:00:00.000Z",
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
        error: "timeout",
        provider: {
          providerType: "openai-responses",
          providerLabel: "Cloud",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
          configFingerprint: "fp1",
        },
      },
      {
        id: "run-review-2",
        feature: "review",
        status: "failed",
        createdAt: "2026-05-08T09:00:00.000Z",
        updatedAt: "2026-05-08T09:00:00.000Z",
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
        error: "timeout",
        provider: {
          providerType: "openai-responses",
          providerLabel: "Cloud",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
          configFingerprint: "fp1",
        },
      },
    ];

    const view = render(<Dashboard />);

    const queue = screen.getByTestId("dashboard-ai-governance-action-queue");
    fireEvent.click(
      within(queue).getByRole("button", {
        name: "隐藏 7 天 复盘 2 次失败运行",
      })
    );
    expect(mocks.settingsSetMutate).toHaveBeenCalledWith({
      key: AI_GOVERNANCE_ACTION_DISMISSALS_KEY,
      value: expect.stringContaining("action-failed-runs"),
    });

    const dismissedValue = String(
      mocks.settingsSetMutate.mock.calls.at(-1)?.[0]?.value ?? ""
    );
    mocks.settingsValuesByKey[AI_GOVERNANCE_ACTION_DISMISSALS_KEY] =
      dismissedValue;

    view.rerender(<Dashboard />);

    fireEvent.click(
      within(
        screen.getByTestId("dashboard-ai-governance-action-queue")
      ).getByRole("button", { name: "恢复全部 (1)" })
    );
    expect(mocks.settingsSetMutate).toHaveBeenLastCalledWith({
      key: AI_GOVERNANCE_ACTION_DISMISSALS_KEY,
      value: "[]",
    });
  });

  it("shows a governance action again when its content changes after snooze", () => {
    mocks.authUser = { id: 1, username: "local" };
    mocks.aiConfigState = {
      routingPreferences: {
        configTest: null,
        preview: "local",
        records: null,
        analysis: null,
        review: "cloud",
        planning: "cloud",
        memory: null,
        alerts: null,
        workflow: "cloud",
      },
      profiles: [
        {
          id: "local",
          providerLabel: "Local",
          model: "qwen2.5:14b-instruct",
          baseUrl: "http://127.0.0.1:11434/v1",
        },
        {
          id: "cloud",
          providerLabel: "Cloud",
          model: "gpt-4o-mini",
          baseUrl: "https://api.openai.com/v1",
        },
      ],
    };
    mocks.aiRuns = [
      {
        id: "run-review-1",
        feature: "review",
        status: "failed",
        createdAt: "2026-05-08T08:00:00.000Z",
        updatedAt: "2026-05-08T08:00:00.000Z",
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
        error: "timeout",
        provider: {
          providerType: "openai-responses",
          providerLabel: "Cloud",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
          configFingerprint: "fp1",
        },
      },
      {
        id: "run-review-2",
        feature: "review",
        status: "failed",
        createdAt: "2026-05-08T09:00:00.000Z",
        updatedAt: "2026-05-08T09:00:00.000Z",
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
        error: "timeout",
        provider: {
          providerType: "openai-responses",
          providerLabel: "Cloud",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
          configFingerprint: "fp1",
        },
      },
    ];

    const view = render(<Dashboard />);

    fireEvent.click(
      within(
        screen.getByTestId("dashboard-ai-governance-action-queue")
      ).getByRole("button", {
        name: "隐藏 7 天 复盘 2 次失败运行",
      })
    );
    const dismissedValue = String(
      mocks.settingsSetMutate.mock.calls.at(-1)?.[0]?.value ?? ""
    );
    mocks.settingsValuesByKey[AI_GOVERNANCE_ACTION_DISMISSALS_KEY] =
      dismissedValue;

    mocks.aiRuns = [
      ...mocks.aiRuns,
      {
        id: "run-review-3",
        feature: "review",
        status: "failed",
        createdAt: "2026-05-08T10:00:00.000Z",
        updatedAt: "2026-05-08T10:00:00.000Z",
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
        error: "timeout",
        provider: {
          providerType: "openai-responses",
          providerLabel: "Cloud",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
          configFingerprint: "fp1",
        },
      },
    ];

    view.rerender(<Dashboard />);

    const queue = screen.getByTestId("dashboard-ai-governance-action-queue");
    expect(queue.textContent).toContain("复盘 3 次失败运行");
    expect(queue.textContent).not.toContain("恢复全部 (1)");
  });

  it("can mark a governance action as completed and restore it later", () => {
    mocks.authUser = { id: 1, username: "local" };
    mocks.aiConfigState = {
      routingPreferences: {
        configTest: null,
        preview: "local",
        records: null,
        analysis: null,
        review: "cloud",
        planning: "cloud",
        memory: null,
        alerts: null,
        workflow: "cloud",
      },
      profiles: [
        {
          id: "local",
          providerLabel: "Local",
          model: "qwen2.5:14b-instruct",
          baseUrl: "http://127.0.0.1:11434/v1",
        },
        {
          id: "cloud",
          providerLabel: "Cloud",
          model: "gpt-4o-mini",
          baseUrl: "https://api.openai.com/v1",
        },
      ],
    };
    mocks.aiRuns = [
      {
        id: "run-review-1",
        feature: "review",
        status: "failed",
        createdAt: "2026-05-08T08:00:00.000Z",
        updatedAt: "2026-05-08T08:00:00.000Z",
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
        error: "timeout",
        provider: {
          providerType: "openai-responses",
          providerLabel: "Cloud",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
          configFingerprint: "fp1",
        },
      },
      {
        id: "run-review-2",
        feature: "review",
        status: "failed",
        createdAt: "2026-05-08T09:00:00.000Z",
        updatedAt: "2026-05-08T09:00:00.000Z",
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
        error: "timeout",
        provider: {
          providerType: "openai-responses",
          providerLabel: "Cloud",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
          configFingerprint: "fp1",
        },
      },
    ];

    const view = render(<Dashboard />);

    fireEvent.click(
      within(
        screen.getByTestId("dashboard-ai-governance-action-queue")
      ).getByRole("button", {
        name: "标记已处理 复盘 2 次失败运行",
      })
    );
    expect(mocks.settingsSetMutate).toHaveBeenCalledWith({
      key: AI_GOVERNANCE_ACTION_COMPLETIONS_KEY,
      value: expect.stringContaining("action-failed-runs"),
    });

    const completedValue = String(
      mocks.settingsSetMutate.mock.calls.at(-1)?.[0]?.value ?? ""
    );
    mocks.settingsValuesByKey[AI_GOVERNANCE_ACTION_COMPLETIONS_KEY] =
      completedValue;

    view.rerender(<Dashboard />);

    const queue = screen.getByTestId("dashboard-ai-governance-action-queue");
    expect(queue.textContent).toContain("恢复已处理 (1)");
    expect(
      within(queue).queryByRole("button", {
        name: "标记已处理 复盘 2 次失败运行",
      })
    ).toBeNull();
    const completedActions = screen.getByTestId(
      "dashboard-ai-governance-completed-actions"
    );
    expect(completedActions.textContent).toContain("复盘 2 次失败运行");

    fireEvent.click(
      within(completedActions).getByRole("button", {
        name: "恢复待办 复盘 2 次失败运行",
      })
    );
    expect(mocks.settingsSetMutate).toHaveBeenLastCalledWith({
      key: AI_GOVERNANCE_ACTION_COMPLETIONS_KEY,
      value: "[]",
    });
  });

  it("shows a configuration CTA when saved AI favorites are empty or invalid", () => {
    mocks.authUser = { id: 1, username: "local" };
    mocks.settingsValuesByKey[AI_PLAYBOOK_FAVORITES_KEY] = JSON.stringify([
      "missing-action",
    ]);

    render(<Dashboard />);

    const card = screen.getByTestId("dashboard-ai-favorites");
    expect(within(card).getByText("还没有收藏 AI 动作")).toBeTruthy();
    expect(
      within(card)
        .getByRole("link", { name: /去收藏动作/ })
        .getAttribute("href")
    ).toBe("/ai");
  });
});
