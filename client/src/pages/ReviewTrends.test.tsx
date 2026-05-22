import * as React from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildStructuredCustomRecordNotes,
  getStarterCustomRecordTemplates,
  type CustomRecordTemplate,
  serializeCustomRecordTemplates,
  CUSTOM_RECORD_TEMPLATES_KEY,
} from "@/lib/customRecordTemplates";
import { REVIEW_TRENDS_PRESETS_KEY } from "@/lib/reviewPresets";
import type ReviewTrendsCharts from "@/components/charts/ReviewTrendsCharts";
import ReviewTrends from "./ReviewTrends";

type ReviewTrendsChartProps = React.ComponentProps<typeof ReviewTrendsCharts>;

const mocks = vi.hoisted(() => ({
  contests: [] as unknown[],
  problems: [] as unknown[],
  pomodoros: [] as unknown[],
  sleepRecords: [] as unknown[],
  customRecords: [] as unknown[],
  dailyGoals: [] as unknown[],
  scheduleBlocks: [] as unknown[],
  customRecordTemplates: [] as CustomRecordTemplate[],
  reviewPresetsRaw: null as string | null,
  chartProps: [] as ReviewTrendsChartProps[],
  setLocation: vi.fn((href: string, options?: { replace?: boolean }) => {
    if (options?.replace) {
      window.history.replaceState({}, "", href);
    } else {
      window.history.pushState({}, "", href);
    }
  }),
  clipboardWriteText: vi.fn(async (_value: string) => undefined),
  mutateAsync: vi.fn(async ({ value }: { key: string; value: string }) => {
    mocks.reviewPresetsRaw = value;
    return null;
  }),
  settingsSetData: vi.fn(
    ({ key }: { key: string }, value: string | null | undefined) => {
      if (key === REVIEW_TRENDS_PRESETS_KEY) {
        mocks.reviewPresetsRaw = value ?? null;
      }
    }
  ),
  scrollIntoView: vi.fn(),
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

function omitMotionProps(
  props: React.HTMLAttributes<HTMLElement> & Record<string, unknown>
) {
  const {
    initial: _initial,
    animate: _animate,
    transition: _transition,
    exit: _exit,
    whileInView: _whileInView,
    viewport: _viewport,
    ...rest
  } = props;

  return rest;
}

vi.mock("framer-motion", () => ({
  motion: new Proxy(
    {},
    {
      get:
        (_target, tag) =>
        ({
          children,
          ...props
        }: React.HTMLAttributes<HTMLElement> & Record<string, unknown>) =>
          React.createElement(tag as string, omitMotionProps(props), children),
    }
  ),
}));

vi.mock("sonner", () => ({
  toast: mocks.toast,
}));

vi.mock("wouter", () => ({
  useSearch: () => window.location.search,
  useLocation: () => [window.location.pathname, mocks.setLocation] as const,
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

vi.mock("@/components/DeferredSection", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/charts/ReviewTrendsCharts", () => ({
  __esModule: true,
  default: (props: ReviewTrendsChartProps) => {
    mocks.chartProps.push(props);

    return (
      <div data-testid="review-trends-chart-boundary">
        <p data-testid="chart-period">{props.period}</p>
        <p data-testid="chart-selected-record-type">
          {props.selectedRecordType}
        </p>
        <p data-testid="chart-current-problems">
          {props.currentAlgorithm.problems}
        </p>
        <p data-testid="chart-current-custom-entries">
          {props.currentCustom.entries}
        </p>
        <button type="button" onClick={() => props.onSelectRecordType("mood")}>
          filter mood records
        </button>
        <button
          type="button"
          onClick={() => props.onSelectRecordType("workout")}
        >
          filter workout records
        </button>
        <button
          type="button"
          onClick={() => props.onSelectCustomFieldTrend("template_mood::mood")}
        >
          select mood field trend
        </button>
      </div>
    );
  },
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
    customRecord: {
      list: {
        useQuery: () => ({ data: mocks.customRecords }),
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
    settings: {
      get: {
        useQuery: ({ key }: { key: string }) => ({
          data:
            key === CUSTOM_RECORD_TEMPLATES_KEY
              ? serializeCustomRecordTemplates(mocks.customRecordTemplates)
              : key === REVIEW_TRENDS_PRESETS_KEY
                ? mocks.reviewPresetsRaw
                : null,
        }),
      },
      set: {
        useMutation: () => ({
          mutateAsync: mocks.mutateAsync,
        }),
      },
    },
  },
}));

const moodTemplate: CustomRecordTemplate = {
  id: "template_mood",
  name: "心情签到",
  description: "",
  recordType: "mood",
  defaultTitle: "",
  defaultUnit: "",
  defaultTags: ["journal"],
  fields: [
    {
      id: "field_mood",
      key: "mood",
      label: "心情",
      type: "select",
      slot: "meta",
      required: false,
      placeholder: "",
      defaultValue: "",
      options: ["good", "normal", "bad"],
    },
  ],
};

const aiReviewTemplate: CustomRecordTemplate = {
  id: "starter_ai_weekly_review",
  name: "AI 周复盘",
  description: "",
  recordType: "ai-weekly-review",
  defaultTitle: "AI 周复盘",
  defaultUnit: "",
  defaultTags: ["ai", "review", "week"],
  fields: [],
};

function latestChartProps() {
  const latest = mocks.chartProps[mocks.chartProps.length - 1];
  expect(latest).toBeDefined();
  return latest!;
}

function resetReviewMocks() {
  mocks.chartProps = [];
  mocks.reviewPresetsRaw = null;
  mocks.customRecordTemplates = [
    ...getStarterCustomRecordTemplates(),
    moodTemplate,
  ];
  mocks.contests = [
    {
      id: 1,
      date: "2026-04-19",
      name: "上一周周赛",
      platform: "Codeforces",
      ratingChange: -10,
    },
    {
      id: 2,
      date: "2026-04-26",
      name: "本周周赛",
      platform: "AtCoder",
      ratingChange: 30,
    },
  ];
  mocks.problems = [
    {
      id: 1,
      date: "2026-04-20",
      title: "旧题",
      difficulty: "easy",
      status: "AC",
    },
    {
      id: 2,
      date: "2026-04-26",
      title: "本周 AC",
      difficulty: "medium",
      status: "AC",
    },
    {
      id: 3,
      date: "2026-04-27",
      title: "本周补题",
      difficulty: "hard",
      status: "WA",
    },
  ];
  mocks.pomodoros = [
    {
      id: 1,
      date: "2026-04-20",
      task: "上一周专注",
      category: "study",
      duration: 25,
      completed: true,
    },
    {
      id: 2,
      date: "2026-04-26",
      task: "阅读论文",
      category: "study",
      duration: 25,
      completed: true,
    },
    {
      id: 3,
      date: "2026-04-27",
      task: "整理项目",
      category: "work",
      duration: 50,
      completed: true,
    },
    {
      id: 4,
      date: "2026-04-27",
      task: "未完成计时",
      category: "study",
      duration: 30,
      completed: false,
    },
  ];
  mocks.sleepRecords = [
    {
      id: 1,
      date: "2026-04-20",
      bedTime: "23:00",
      wakeTime: "06:00",
      quality: 2,
      notes: "",
    },
    {
      id: 2,
      date: "2026-04-26",
      bedTime: "23:00",
      wakeTime: "07:30",
      quality: 4,
      notes: "",
    },
    {
      id: 3,
      date: "2026-04-27",
      bedTime: "00:30",
      wakeTime: "08:00",
      quality: 3,
      notes: "",
    },
  ];
  mocks.dailyGoals = [
    {
      id: 1,
      date: "2026-04-20",
      targetProblems: 3,
      completedProblems: 1,
    },
    {
      id: 2,
      date: "2026-04-26",
      targetProblems: 4,
      completedProblems: 2,
    },
    {
      id: 3,
      date: "2026-04-27",
      targetProblems: 5,
      completedProblems: 4,
    },
  ];
  mocks.customRecords = [
    {
      id: 1,
      date: "2026-04-20",
      createdAt: "2026-04-20T09:00:00.000Z",
      title: "上一周心情记录",
      recordType: "mood",
      value: 2,
      unit: "score",
      tags: ["journal", "low"],
      notes: "上一周普通记录",
    },
    {
      id: 2,
      date: "2026-04-26",
      createdAt: "2026-04-26T09:00:00.000Z",
      title: "心情模板记录",
      recordType: "mood",
      value: 4,
      unit: "score",
      tags: ["journal", "mood"],
      notes: buildStructuredCustomRecordNotes(
        moodTemplate,
        { mood: "good" },
        "状态不错"
      ),
    },
    {
      id: 3,
      date: "2026-04-27",
      createdAt: "2026-04-27T09:00:00.000Z",
      title: "心情自由记录",
      recordType: "mood",
      value: null,
      unit: "",
      tags: ["journal", "energy"],
      notes: "自由记录",
    },
    {
      id: 4,
      date: "2026-04-27",
      createdAt: "2026-04-27T10:00:00.000Z",
      title: "力量训练",
      recordType: "workout",
      value: 10,
      unit: "sets",
      tags: ["health", "算法"],
      notes: "",
    },
    {
      id: 5,
      date: "2026-04-26",
      createdAt: "2026-04-26T21:00:00.000Z",
      title: "AI 周复盘",
      recordType: "ai-weekly-review",
      value: null,
      unit: "",
      tags: ["ai", "review", "week", "睡眠", "节奏"],
      notes: buildStructuredCustomRecordNotes(
        aiReviewTemplate,
        {},
        "睡眠节奏有所改善\n继续保持"
      ),
    },
    {
      id: 6,
      date: "2026-04-27",
      createdAt: "2026-04-27T08:00:00.000Z",
      title: "AI 日计划",
      recordType: "ai-daily-plan",
      value: null,
      unit: "",
      tags: ["ai", "plan", "day", "算法"],
      notes: "上午整理算法题\n下午处理项目",
    },
  ];
  mocks.scheduleBlocks = [
    {
      id: 1,
      title: "深度学习",
      category: "study",
      dayOfWeek: 1,
      startHour: 9,
      startMinute: 0,
      endHour: 11,
      endMinute: 0,
    },
    {
      id: 2,
      title: "算法训练",
      category: "algorithm",
      dayOfWeek: 1,
      startHour: 14,
      startMinute: 0,
      endHour: 15,
      endMinute: 30,
    },
    {
      id: 3,
      title: "体能训练",
      category: "exercise",
      dayOfWeek: 2,
      startHour: 18,
      startMinute: 0,
      endHour: 19,
      endMinute: 0,
    },
  ];
}

describe("ReviewTrends", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-04-27T12:00:00.000Z"));
    window.history.pushState({}, "", "/review");
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: mocks.clipboardWriteText },
      configurable: true,
    });
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      value: mocks.scrollIntoView,
      configurable: true,
    });
    resetReviewMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("passes weekly built-in, custom, ai, and schedule summaries into the chart boundary", async () => {
    render(<ReviewTrends />);

    expect(screen.getByRole("heading", { name: "统计与复盘" })).toBeTruthy();
    await screen.findByTestId("review-trends-chart-boundary");

    const props = latestChartProps();
    expect(props.period).toBe("week");
    expect(props.currentAlgorithm).toMatchObject({
      problems: 2,
      acRate: 50,
      contests: 1,
      ratingChange: 30,
    });
    expect(props.previousAlgorithm).toMatchObject({
      problems: 1,
      acRate: 100,
      contests: 1,
      ratingChange: -10,
    });
    expect(props.currentFocus).toMatchObject({
      sessions: 2,
      minutes: 75,
    });
    expect(props.previousFocus).toMatchObject({
      sessions: 1,
      minutes: 25,
    });
    expect(props.currentGoal).toMatchObject({
      targetProblems: 9,
      completedProblems: 6,
      completionRate: expect.closeTo(66.6666666667),
      gap: 3,
    });
    expect(props.previousGoal).toMatchObject({
      targetProblems: 3,
      completedProblems: 1,
      completionRate: expect.closeTo(33.3333333333),
      gap: 2,
    });
    expect(props.goalSeries.at(-1)).toMatchObject({
      targetProblems: 9,
      completedProblems: 6,
      activeDays: 2,
      gap: 3,
    });
    expect(props.currentSleep).toMatchObject({
      avgHours: 8,
      avgQuality: 3.5,
      days: 2,
    });
    expect(props.previousSleep).toMatchObject({
      avgHours: 7,
      avgQuality: 2,
      days: 1,
    });
    expect(props.currentCustom).toMatchObject({
      entries: 5,
      numericCount: 2,
      numericTotal: 14,
      activeDays: 2,
      templateEntries: 2,
      freeformEntries: 3,
    });
    expect(props.previousCustom).toMatchObject({
      entries: 1,
      numericCount: 1,
      numericTotal: 2,
      avgValue: 2,
      activeDays: 1,
      templateEntries: 0,
      freeformEntries: 1,
    });
    expect(props.customNumericActive).toBe(true);
    expect(props.customFieldTrendOptions).toContainEqual(
      expect.objectContaining({
        id: "template_mood::mood",
        label: "心情签到 / 心情",
        recordCount: 1,
      })
    );
    expect(props.customFieldTrendOptions[0]).toMatchObject({
      recordCount: 1,
    });
    expect(props.customFieldTrend).toMatchObject({
      option: {
        id: props.customFieldTrendOptions[0]?.id,
      },
      current: {
        totalRecords: 1,
      },
    });
    const moodFieldTrend = props.customFieldTrendOptions.find(
      option => option.id === "template_mood::mood"
    );
    expect(moodFieldTrend).toMatchObject({
      id: "template_mood::mood",
      label: "心情签到 / 心情",
      recordCount: 1,
    });
    expect(props.currentAiInsight).toMatchObject({
      reviewEntries: 1,
      planEntries: 1,
      evidenceEntries: 0,
      totalEntries: 2,
      activeDays: 2,
    });
    expect(props.recentAiInsightRecords.map(item => item.title)).toEqual([
      "AI 日计划",
      "AI 周复盘",
    ]);
    expect(props.recentAiInsightRecords[1]?.summary).toContain(
      "睡眠节奏有所改善"
    );
    expect(props.aiInsightLoopInsights).toMatchObject({
      status: "balanced",
      reviewEntries: 1,
      planFollowUpReviewEntries: 0,
      planEntries: 1,
      evidenceEntries: 0,
      totalEntries: 2,
      structuredEntries: 1,
      freeformEntries: 1,
      topFocus: { tag: "睡眠", count: 1 },
      latestReview: { title: "AI 周复盘" },
      latestPlanFollowUpReview: null,
      latestPlanEvidence: null,
      latestPlan: { title: "AI 日计划" },
      planFollowThrough: {
        status: "active",
        followUpRecords: 2,
        followUpActiveDays: 1,
        alignedFollowUpRecords: 1,
        unmatchedFollowUpRecords: 1,
        explicitEvidenceRecords: 0,
        alignmentRate: 50,
        evidenceQuality: "partial",
        evidenceScore: 70,
        planSignals: ["算法"],
        latestFollowUp: { title: "力量训练" },
      },
    });
    expect(props.aiInsightLoopInsights.structuredCoverage).toBe(50);
    expect(props.aiInsightLoopInsights.suggestedFollowUps.join("\n")).toContain(
      "AI 闭环已形成"
    );
    expect(props.scheduleOverview).toMatchObject({
      totalHours: 4.5,
      categoryCount: 3,
      longestBlockHours: 2,
      todayBlocks: 2,
    });
    expect(
      props.scheduleOverview.dayRows.find(row => row.day === "周一")?.hours
    ).toBe(3.5);
    expect(props.scheduleOverview.categoryRows[0]).toMatchObject({
      category: "study",
      label: "学习",
      hours: 2,
    });
    expect(props.scheduleOverview.executionTrendRows.at(-1)).toMatchObject({
      plannedHours: 3.5,
      actualHours: 1.25,
      deltaHours: -2.25,
      completionRate: expect.closeTo(35.7142857143),
    });
    expect(props.scheduleOverview.categoryExecutionRows[0]).toMatchObject({
      category: "study",
      label: "学习",
      plannedHours: 2,
      actualHours: 0.42,
      deltaHours: -1.58,
      completionRate: 21,
    });
  });

  it("does not count future schedule blocks in the current unfinished period", async () => {
    vi.setSystemTime(new Date("2026-04-29T12:00:00.000Z"));
    mocks.pomodoros = [];
    mocks.scheduleBlocks = [
      {
        id: 11,
        title: "周一复盘",
        category: "study",
        dayOfWeek: 1,
        startHour: 9,
        startMinute: 0,
        endHour: 10,
        endMinute: 0,
      },
      {
        id: 12,
        title: "周五计划",
        category: "work",
        dayOfWeek: 5,
        startHour: 15,
        startMinute: 0,
        endHour: 17,
        endMinute: 0,
      },
    ];

    render(<ReviewTrends />);

    await screen.findByTestId("review-trends-chart-boundary");

    const currentExecution =
      latestChartProps().scheduleOverview.executionTrendRows.at(-1);
    expect(currentExecution).toMatchObject({
      plannedHours: 1,
      actualHours: 0,
      deltaHours: -1,
      completionRate: 0,
    });
    expect(
      latestChartProps().scheduleOverview.categoryExecutionRows.map(
        row => row.category
      )
    ).toEqual(["study"]);
  });

  it("exposes custom review export actions and weakest template optimization", () => {
    render(<ReviewTrends />);

    const actionCard = screen.getByTestId("review-export-actions");
    expect(actionCard.textContent).toContain("复制复盘摘要");
    expect(actionCard.textContent).toContain("复制复盘 JSON");
    expect(actionCard.textContent).toContain("下载复盘 JSON");
    expect(actionCard.textContent).toContain("下载复盘 Markdown");
    expect(actionCard.textContent).toContain("AI 生成记录复盘");
    expect(actionCard.textContent).toContain("补录趋势字段");
    expect(actionCard.textContent).toContain("模板质量均分");

    const reviewLink = screen.getByRole("link", {
      name: "AI 生成记录复盘",
    }) as HTMLAnchorElement;
    const reviewHref = new URL(reviewLink.href);
    expect(reviewHref.pathname).toBe("/ai");
    expect(reviewHref.searchParams.get("action")).toBe("memory-query");

    const optimizeLink = screen.getByRole("link", {
      name: "AI 优化最弱模板",
    }) as HTMLAnchorElement;
    const optimizeHref = new URL(optimizeLink.href);
    expect(optimizeHref.pathname).toBe("/ai");
    expect(optimizeHref.searchParams.get("action")).toBe("inbox-preview");
    expect(optimizeHref.searchParams.get("draftText")).toContain(
      "优化 YurriTime 自定义记录模板"
    );

    const backfillLink = screen.getByRole("link", {
      name: "补录趋势字段",
    }) as HTMLAnchorElement;
    const backfillHref = new URL(backfillLink.href);
    expect(backfillHref.pathname).toBe("/records");
    expect(backfillHref.searchParams.get("templateId")).toBe("template_mood");
    expect(backfillHref.searchParams.get("highlightField")).toBe("mood");
  });

  it("passes AI governance review summary into custom review insights", async () => {
    const aiGovernanceSnapshotTemplate = getStarterCustomRecordTemplates().find(
      template => template.id === "starter_ai_governance_snapshot"
    ) as CustomRecordTemplate;
    const aiGovernanceActionPlanTemplate =
      getStarterCustomRecordTemplates().find(
        template => template.id === "starter_ai_governance_action_plan"
      ) as CustomRecordTemplate;
    const aiProviderHealthTemplate = getStarterCustomRecordTemplates().find(
      template => template.id === "starter_ai_provider_health_report"
    ) as CustomRecordTemplate;

    mocks.customRecords = [
      ...mocks.customRecords,
      {
        id: 7,
        date: "2026-04-20",
        createdAt: "2026-04-20T08:00:00.000Z",
        title: "上一周 AI 治理快照",
        recordType: "ai-governance-snapshot",
        value: 55,
        unit: "score",
        tags: ["ai", "governance", "critical"],
        notes: buildStructuredCustomRecordNotes(
          aiGovernanceSnapshotTemplate,
          {
            snapshot_title: "上一周 AI 治理快照",
            governance_score: 55,
            governance_level: "critical",
            risk_summary: "上一周失败运行较多。",
            issue_count: 4,
          },
          ""
        ),
      },
      {
        id: 8,
        date: "2026-04-26",
        createdAt: "2026-04-26T08:00:00.000Z",
        title: "本周 AI 治理快照",
        recordType: "ai-governance-snapshot",
        value: 78,
        unit: "score",
        tags: ["ai", "governance", "watch"],
        notes: buildStructuredCustomRecordNotes(
          aiGovernanceSnapshotTemplate,
          {
            snapshot_title: "本周 AI 治理快照",
            governance_score: 78,
            governance_level: "watch",
            risk_summary: "审批和 Provider 风险下降。",
            issue_count: 2,
          },
          ""
        ),
      },
      {
        id: 9,
        date: "2026-04-27",
        createdAt: "2026-04-27T08:30:00.000Z",
        title: "AI 治理处置计划",
        recordType: "ai-governance-action-plan",
        value: 2,
        unit: "items",
        tags: ["ai", "governance", "action-plan", "watch"],
        notes: buildStructuredCustomRecordNotes(
          aiGovernanceActionPlanTemplate,
          {
            plan_title: "AI 治理处置计划",
            issue_count: 2,
            priority: "watch",
            action_items: "1. 复盘失败运行\n2. 补齐证据",
            acceptance_criteria: "失败运行已定位。",
          },
          ""
        ),
      },
      {
        id: 10,
        date: "2026-04-27",
        createdAt: "2026-04-27T09:30:00.000Z",
        title: "AI Provider 健康报告",
        recordType: "ai-provider-health-report",
        value: 1,
        unit: "providers",
        tags: ["ai", "provider", "governance", "health", "watch"],
        notes: buildStructuredCustomRecordNotes(
          aiProviderHealthTemplate,
          {
            report_title: "AI Provider 健康报告",
            unstable_providers: 1,
            provider_status: "watch",
            health_summary: "Ollama 最近一次失败需关注。",
            baseline_context: "模型参数变更前基线。",
          },
          ""
        ),
      },
    ];

    render(<ReviewTrends />);
    await screen.findByTestId("review-trends-chart-boundary");

    const card = screen.getByTestId("review-ai-governance-card");
    expect(card.textContent).toContain("AI 治理记录已纳入复盘");
    expect(card.textContent).toContain("当前周有 3 条治理记录");
    expect(card.textContent).toContain("Provider 关注接口 1 个");
    expect(card.textContent).toContain("较上一周期 +1");
    expect(card.textContent).toContain("待检查处置项 2 项");
    expect(card.textContent).toContain("较上一周期 +2");
    expect(card.textContent).toContain("风险分布：高风险 0 / 观察 3");
    expect(card.textContent).toContain("只看快照");
    expect(card.textContent).toContain("只看处置计划");
    expect(card.textContent).toContain("只看 Provider");
    expect(card.textContent).toContain("复制治理趋势摘要");
    expect(card.textContent).toContain("复制治理趋势 JSON");
    expect(card.textContent).toContain("下载治理趋势 JSON");
    expect(card.textContent).toContain("下载治理趋势 Markdown");

    const searchHref = new URL(
      within(card)
        .getByRole("link", { name: "查看治理记录" })
        .getAttribute("href") ?? "/search",
      "https://example.test"
    );
    expect(searchHref.pathname).toBe("/search");
    expect(searchHref.searchParams.get("q")).toBe("AI 治理");

    const reviewHref = new URL(
      within(card)
        .getByRole("link", { name: "AI 复盘治理记录" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(reviewHref.pathname).toBe("/ai");
    expect(reviewHref.searchParams.get("memoryQuestion")).toContain(
      "AI 治理记录"
    );
    const trendReviewHref = new URL(
      within(card)
        .getByRole("link", { name: "AI 复盘治理趋势" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(trendReviewHref.pathname).toBe("/ai");
    expect(trendReviewHref.searchParams.get("memoryQuestion")).toContain(
      "AI 治理趋势复盘摘要"
    );
    expect(trendReviewHref.searchParams.get("memoryQuestion")).toContain(
      "Provider 关注接口"
    );

    const props = latestChartProps();
    expect(props.customReviewInsights.aiGovernanceReview).toMatchObject({
      totalRecords: 3,
      snapshotRecords: 1,
      actionPlanRecords: 1,
      providerHealthReports: 1,
      latestScore: 78,
      averageScore: 78,
      previousAverageScore: 55,
      scoreTrendDelta: 23,
      openActionPlans: 1,
      plannedActionItems: 2,
      previousTotalRecords: 1,
      recordTrendDelta: 2,
      previousPlannedActionItems: 0,
      actionItemTrendDelta: 2,
      unstableProviderReports: 1,
      unstableProviderCount: 1,
      previousUnstableProviderCount: 0,
      unstableProviderTrendDelta: 1,
    });
    expect(props.aiGovernanceSeries.at(-2)).toMatchObject({
      totalRecords: 1,
      snapshotRecords: 1,
      actionPlanRecords: 0,
      providerHealthReports: 0,
      avgScore: 55,
      plannedActionItems: 0,
      unstableProviderCount: 0,
    });
    expect(props.aiGovernanceSeries.at(-1)).toMatchObject({
      totalRecords: 3,
      snapshotRecords: 1,
      actionPlanRecords: 1,
      providerHealthReports: 1,
      avgScore: 78,
      plannedActionItems: 2,
      unstableProviderCount: 1,
    });
    expect(props.customReviewInsights.suggestedFocuses.join("\n")).toContain(
      "AI 治理记录"
    );
    expect(props.customReviewInsights.suggestedFocuses.join("\n")).toContain(
      "Provider 健康报告提示 1 个接口需关注"
    );

    fireEvent.click(
      within(card).getByRole("button", { name: "只看 Provider" })
    );

    await waitFor(() => {
      expect(latestChartProps().selectedRecordType).toBe(
        "ai-provider-health-report"
      );
    });
    expect(
      latestChartProps().customReviewInsights.aiGovernanceReview
    ).toMatchObject({
      totalRecords: 1,
      providerHealthReports: 1,
      unstableProviderCount: 1,
    });
  });

  it("surfaces saved AI plan follow-up reviews in the chart boundary", async () => {
    mocks.customRecords = [
      ...mocks.customRecords,
      {
        id: 7,
        date: "2026-04-27",
        createdAt: "2026-04-27T11:00:00.000Z",
        title: "AI 计划复查",
        recordType: "ai-plan-followup-review",
        value: null,
        unit: "%",
        tags: ["ai", "review", "plan-followup", "partial"],
        notes: "复查后的下一步应该转成修正计划。",
      },
    ];

    render(<ReviewTrends />);
    await screen.findByTestId("review-trends-chart-boundary");

    const props = latestChartProps();
    expect(props.aiInsightLoopInsights.planFollowUpReviewEntries).toBe(1);
    expect(props.aiInsightLoopInsights.latestPlanFollowUpReview).toMatchObject({
      title: "AI 计划复查",
    });
    expect(props.aiInsightLoopInsights.suggestedFollowUps.join("\n")).toContain(
      "最新计划复查"
    );
  });

  it("surfaces saved AI plan execution evidence in the chart boundary", async () => {
    mocks.customRecords = [
      ...mocks.customRecords,
      {
        id: 7,
        date: "2026-04-27",
        createdAt: "2026-04-27T11:00:00.000Z",
        title: "AI 执行证据：算法计划",
        recordType: "ai-plan-evidence",
        value: 85,
        unit: "%",
        tags: ["ai", "plan-evidence", "算法"],
        notes: buildStructuredCustomRecordNotes(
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
          {
            evidence_title: "AI 执行证据：算法计划",
            verification_method: "Vitest 通过，人工复盘完成。",
            artifact_ref: "commit abc123 / algorithm-notes.md",
          },
          "完成计划内算法训练。"
        ),
      },
    ];

    render(<ReviewTrends />);
    await screen.findByTestId("review-trends-chart-boundary");

    const props = latestChartProps();
    expect(props.currentAiInsight).toMatchObject({
      evidenceEntries: 1,
      totalEntries: 3,
    });
    expect(props.aiInsightSeries.at(-1)).toMatchObject({
      evidenceEntries: 1,
      totalEntries: 3,
    });
    expect(props.recentAiInsightRecords[0]).toMatchObject({
      title: "AI 执行证据：算法计划",
      recordType: "ai-plan-evidence",
      verificationMethod: "Vitest 通过，人工复盘完成。",
      artifactRef: "commit abc123 / algorithm-notes.md",
    });
    expect(props.aiInsightLoopInsights).toMatchObject({
      evidenceEntries: 1,
      latestPlanEvidence: {
        title: "AI 执行证据：算法计划",
        verificationMethod: "Vitest 通过，人工复盘完成。",
        artifactRef: "commit abc123 / algorithm-notes.md",
      },
      planFollowThrough: {
        followUpRecords: 3,
        alignedFollowUpRecords: 2,
        unmatchedFollowUpRecords: 1,
        explicitEvidenceRecords: 1,
        verifiedEvidenceRecords: 1,
        artifactEvidenceRecords: 1,
        evidenceSupportLevel: "artifact-backed",
        evidenceQuality: "partial",
      },
    });
    expect(props.aiInsightLoopInsights.suggestedFollowUps.join("\n")).toContain(
      "AI 计划执行证据"
    );
  });

  it("surfaces a current-cycle AI evidence support gap search shortcut", async () => {
    mocks.customRecords = [
      ...mocks.customRecords,
      {
        id: 8,
        date: "2026-04-27",
        createdAt: "2026-04-27T12:00:00.000Z",
        title: "AI 执行证据：缺少产物",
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
            defaultTags: ["ai", "plan-evidence", "evidence"],
            fields: [],
          },
          {
            verification_method: "复盘页已检查",
            artifact_ref: "",
          },
          "已有验证方式，但还没有可回溯产物。"
        ),
      },
      {
        id: 9,
        date: "2026-04-27",
        createdAt: "2026-04-27T09:00:00.000Z",
        title: "AI 执行证据：双缺口",
        recordType: "ai-plan-evidence",
        value: 35,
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
            defaultTags: ["ai", "plan-evidence", "evidence"],
            fields: [],
          },
          {
            verification_method: "",
            artifact_ref: "",
          },
          "缺少验证方式，也缺少可回溯产物。"
        ),
      },
    ];

    render(<ReviewTrends />);
    await screen.findByTestId("review-trends-chart-boundary");

    const card = screen.getByTestId("review-ai-plan-evidence-gap-card");
    expect(card.textContent).toContain("AI 证据缺口待补齐");
    expect(card.textContent).toContain("2/2 条 AI");
    expect(card.textContent).toContain("缺验证 1 条，缺产物 2 条");
    expect(card.textContent).toContain("中等证据债务");
    expect(card.textContent).toContain("SLA：");
    expect(card.textContent).toContain(
      "确认成本：待确认 2 条，必须确认 1 条，可直接补 0 条"
    );
    expect(card.textContent).toContain("15 分钟冲刺");
    expect(card.textContent).toContain("高风险 1 条");
    expect(card.textContent).toContain("下一条：AI 执行证据：双缺口");
    expect(card.textContent).toContain("最高优先级");
    expect(card.textContent).toContain("今天记录");
    expect(card.textContent).toContain("高风险");
    expect(card.textContent).toContain("排序原因：最高优先级");
    expect(card.textContent).toContain("缺少验证方式和证据产物");
    expect(card.textContent).toContain("必须确认");
    expect(card.textContent).toContain("AI 生成待确认问题");
    expect(card.textContent).toContain("最小完成：完成标准：必须确认");
    expect(card.textContent).toContain("优先压低高风险缺口");
    expect(card.textContent).toContain("优先补双字段支撑");

    const dailyHref = new URL(
      within(card)
        .getByRole("link", { name: "AI 生成今日清单" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(dailyHref.pathname).toBe("/ai");
    expect(dailyHref.searchParams.get("draftText")).toContain("今日清单");
    expect(dailyHref.searchParams.get("draftText")).toContain("SLA：");

    const sprintHref = new URL(
      within(card)
        .getByRole("link", { name: "AI 生成15分钟冲刺" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(sprintHref.pathname).toBe("/ai");
    expect(sprintHref.searchParams.get("draftText")).toContain(
      "15 分钟内可完成的冲刺计划"
    );

    const confirmationHref = new URL(
      within(card)
        .getByRole("link", { name: "AI 生成待确认问题" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(confirmationHref.pathname).toBe("/ai");
    expect(confirmationHref.searchParams.get("draftText")).toContain(
      "待确认问题包"
    );

    const gapHref = new URL(
      within(card)
        .getByRole("link", { name: "查看缺口" })
        .getAttribute("href") ?? "/search",
      "https://example.test"
    );
    expect(gapHref.pathname).toBe("/search");
    expect(gapHref.searchParams.get("q")).toBe("证据缺口");

    const fillHref = new URL(
      within(card)
        .getByRole("link", { name: "处理下一条" })
        .getAttribute("href") ?? "/records",
      "https://example.test"
    );
    expect(fillHref.pathname).toBe("/records");
    expect(fillHref.searchParams.get("templateId")).toBe(
      "starter_ai_plan_evidence"
    );
    expect(fillHref.searchParams.get("notes")).toContain("AI 执行证据：双缺口");

    const aiHelpHref = new URL(
      within(card)
        .getByRole("link", { name: "AI 帮补下一条" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(aiHelpHref.pathname).toBe("/ai");
    expect(aiHelpHref.searchParams.get("action")).toBe("inbox-preview");
    expect(aiHelpHref.searchParams.get("autoRun")).toBe("1");
    expect(aiHelpHref.searchParams.get("draftText")).toContain(
      "AI 执行证据：双缺口"
    );
    expect(aiHelpHref.searchParams.get("draftText")).toContain(
      "缺少字段：验证方式和证据产物"
    );

    const triageHref = new URL(
      within(card)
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
      "AI 执行证据：双缺口"
    );
    expect(triageHref.searchParams.get("draftText")).toContain(
      "AI 执行证据：缺少产物"
    );

    const highRiskHref = new URL(
      within(card)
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
      "AI 执行证据：双缺口"
    );
    expect(highRiskHref.searchParams.get("draftText")).not.toContain(
      "AI 执行证据：缺少产物"
    );
  });

  it("updates chart props when a custom record type is selected", async () => {
    render(<ReviewTrends />);
    await screen.findByTestId("review-trends-chart-boundary");

    fireEvent.click(
      screen.getByRole("button", { name: "filter mood records" })
    );

    await waitFor(() => {
      expect(latestChartProps().selectedRecordType).toBe("mood");
    });

    const props = latestChartProps();
    expect(props.currentCustom).toMatchObject({
      entries: 2,
      numericCount: 1,
      numericTotal: 4,
      activeDays: 2,
      templateEntries: 1,
      freeformEntries: 1,
    });
    expect(props.currentCustomTagDistribution).toContainEqual({
      tag: "journal",
      count: 2,
    });
    expect(props.currentCustomTemplateDistribution).toEqual([
      { templateName: "心情签到", count: 1 },
    ]);
    expect(props.customReviewInsights).toMatchObject({
      templateEntries: 1,
      freeformEntries: 1,
      topTemplate: { templateName: "心情签到", count: 1 },
    });
    expect(props.customReviewInsights.suggestedFocuses.join("\n")).toContain(
      "AI 复盘关注点"
    );
    expect(props.customFieldTrend).toMatchObject({
      option: {
        id: "template_mood::mood",
        fieldLabel: "心情",
      },
      current: {
        totalRecords: 1,
        filledCount: 1,
        coverageRate: 100,
        latestValueText: "good",
      },
    });
  });

  it("opens review deep links from URL period, record type, and field trend params", async () => {
    window.history.pushState(
      {},
      "",
      "/review?period=month&recordType=mood&fieldTrend=template_mood%3A%3Amood"
    );

    render(<ReviewTrends />);
    await screen.findByTestId("review-trends-chart-boundary");

    await waitFor(() => {
      const props = latestChartProps();
      expect(props.period).toBe("month");
      expect(props.selectedRecordType).toBe("mood");
      expect(props.selectedCustomFieldTrendId).toBe("template_mood::mood");
    });

    expect(latestChartProps().customFieldTrend).toMatchObject({
      option: {
        id: "template_mood::mood",
      },
    });
  });

  it("syncs selected review state back to a canonical URL", async () => {
    render(<ReviewTrends />);
    await screen.findByTestId("review-trends-chart-boundary");

    fireEvent.click(screen.getByRole("button", { name: "月趋势" }));
    expect(latestChartProps().period).toBe("month");
    expect(mocks.setLocation).toHaveBeenLastCalledWith(
      expect.stringContaining("/review?period=month"),
      { replace: true }
    );

    fireEvent.click(
      screen.getByRole("button", { name: "filter mood records" })
    );
    expect(latestChartProps().selectedRecordType).toBe("mood");

    const syncedHref = mocks.setLocation.mock.calls.at(-1)?.[0] ?? "";
    expect(syncedHref).toContain("period=month");
    expect(syncedHref).toContain("recordType=mood");
  });

  it("reconciles route state back to the saved preset when query params drift", async () => {
    mocks.reviewPresetsRaw = JSON.stringify([
      {
        id: "preset_mood",
        label: "每周情绪复盘",
        period: "week",
        recordType: "mood",
        fieldTrend: "template_mood::mood",
        createdAt: "2026-05-06T10:00:00.000Z",
        updatedAt: "2026-05-06T10:00:00.000Z",
      },
    ]);
    window.history.pushState(
      {},
      "",
      "/review?period=month&recordType=workout&preset=preset_mood"
    );

    render(<ReviewTrends />);
    await screen.findByTestId("review-trends-chart-boundary");

    await waitFor(() => {
      expect(latestChartProps().selectedRecordType).toBe("mood");
    });
    expect(latestChartProps().period).toBe("week");
    expect(latestChartProps().selectedCustomFieldTrendId).toBe(
      "template_mood::mood"
    );
    expect(mocks.setLocation).toHaveBeenCalledWith(
      "/review?period=week&recordType=mood&fieldTrend=template_mood%3A%3Amood&preset=preset_mood",
      { replace: true }
    );
  });

  it("drops invalid field trend params when switching record types", async () => {
    render(<ReviewTrends />);
    await screen.findByTestId("review-trends-chart-boundary");

    fireEvent.click(
      screen.getByRole("button", { name: "select mood field trend" })
    );

    await waitFor(() => {
      expect(latestChartProps().selectedCustomFieldTrendId).toBe(
        "template_mood::mood"
      );
    });

    fireEvent.click(
      screen.getByRole("button", { name: "filter workout records" })
    );

    await waitFor(() => {
      expect(latestChartProps().selectedRecordType).toBe("workout");
    });

    expect(latestChartProps().selectedCustomFieldTrendId).toBe("");
    const syncedHref = mocks.setLocation.mock.calls.at(-1)?.[0] ?? "";
    expect(syncedHref).toContain("recordType=workout");
    expect(syncedHref).not.toContain("fieldTrend=");
    expect(syncedHref).not.toContain("template_mood%3A%3Amood");
  });

  it("falls back when the route field trend no longer exists", async () => {
    window.history.pushState(
      {},
      "",
      "/review?period=week&recordType=mood&fieldTrend=template_missing%3A%3Amood"
    );

    render(<ReviewTrends />);
    await screen.findByTestId("review-trends-chart-boundary");

    await waitFor(() => {
      expect(latestChartProps().selectedCustomFieldTrendId).toBe(
        "template_mood::mood"
      );
    });
  });

  it("copies the current review view link", async () => {
    render(<ReviewTrends />);
    await screen.findByTestId("review-trends-chart-boundary");
    fireEvent.click(
      screen.getByRole("button", { name: "select mood field trend" })
    );

    fireEvent.click(screen.getByRole("button", { name: "复制当前视图链接" }));
    await Promise.resolve();

    expect(mocks.clipboardWriteText).toHaveBeenCalled();
    const copied = mocks.clipboardWriteText.mock.calls.at(-1)?.[0] ?? "";
    expect(copied).toContain("/review?period=week");
    expect(copied).toContain("fieldTrend=template_mood%3A%3Amood");
  });

  it("saves, reopens, and deletes review presets", async () => {
    render(<ReviewTrends />);
    await screen.findByTestId("review-trends-chart-boundary");

    fireEvent.click(
      screen.getByRole("button", { name: "select mood field trend" })
    );
    fireEvent.change(screen.getByLabelText("预设名称"), {
      target: { value: "每周情绪回顾" },
    });
    fireEvent.click(screen.getByRole("button", { name: "保存当前为预设" }));
    await Promise.resolve();

    expect(mocks.mutateAsync).toHaveBeenCalled();
    expect(screen.getByTestId("review-preset-panel").textContent).toContain(
      "每周情绪回顾"
    );
    await waitFor(() => {
      expect(
        screen
          .getByText("每周情绪回顾")
          .closest('[data-highlighted-review-preset="true"]')
      ).toBeTruthy();
    });
    await waitFor(() => {
      expect(mocks.scrollIntoView).toHaveBeenCalledWith({
        behavior: "smooth",
        block: "center",
      });
    });
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "已保存复盘预设，已定位到预设"
    );
    const presetHref = String(mocks.setLocation.mock.calls.at(-1)?.[0] ?? "");
    expect(presetHref).toContain("preset=review-preset-");

    fireEvent.click(
      screen.getByRole("button", { name: "filter workout records" })
    );
    await waitFor(() => {
      expect(latestChartProps().selectedRecordType).toBe("workout");
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: "每周情绪回顾",
      })
    );
    await waitFor(() => {
      expect(latestChartProps().selectedRecordType).toBe("all");
    });
    expect(latestChartProps().selectedCustomFieldTrendId).toBe(
      "template_mood::mood"
    );
    expect(screen.getByRole("button", { name: "更新当前预设" })).toBeTruthy();

    fireEvent.change(screen.getByLabelText("预设名称"), {
      target: { value: "每周情绪复盘" },
    });
    fireEvent.click(screen.getByRole("button", { name: "更新当前预设" }));
    await Promise.resolve();
    expect(screen.getByTestId("review-preset-panel").textContent).toContain(
      "每周情绪复盘"
    );

    fireEvent.click(screen.getByRole("button", { name: "使用默认命名" }));
    expect((screen.getByLabelText("预设名称") as HTMLInputElement).value).toBe(
      ""
    );

    fireEvent.click(screen.getByRole("button", { name: "复制预设链接" }));
    await Promise.resolve();
    const presetCopied = mocks.clipboardWriteText.mock.calls.at(-1)?.[0] ?? "";
    expect(presetCopied).toContain("preset=review-preset-");
    expect(presetCopied).toContain("template_mood%3A%3Amood");

    fireEvent.click(
      screen.getByRole("button", {
        name: /删除预设 每周情绪复盘/,
      })
    );
    await Promise.resolve();
    expect(screen.getByTestId("review-preset-panel").textContent).toContain(
      "还没有保存任何复盘预设"
    );
    const clearedPresetHref = String(
      mocks.setLocation.mock.calls.at(-1)?.[0] ?? ""
    );
    expect(clearedPresetHref).not.toContain("preset=");
  });

  it("rolls back optimistic preset updates when saving fails", async () => {
    mocks.mutateAsync.mockRejectedValueOnce(new Error("save failed"));
    render(<ReviewTrends />);
    await screen.findByTestId("review-trends-chart-boundary");

    fireEvent.change(screen.getByLabelText("预设名称"), {
      target: { value: "失败保存预设" },
    });
    fireEvent.click(screen.getByRole("button", { name: "保存当前为预设" }));
    await Promise.resolve();
    await Promise.resolve();

    expect(screen.getByTestId("review-preset-panel").textContent).toContain(
      "还没有保存任何复盘预设"
    );
    expect(
      JSON.stringify(mocks.settingsSetData.mock.calls.at(-1)?.[1] ?? null)
    ).not.toContain("失败保存预设");
  });

  it("switches the page from weekly to monthly trend buckets", async () => {
    render(<ReviewTrends />);
    await screen.findByTestId("review-trends-chart-boundary");

    fireEvent.click(screen.getByRole("button", { name: "月趋势" }));

    await waitFor(() => {
      expect(latestChartProps().period).toBe("month");
    });

    const props = latestChartProps();
    expect(screen.getByTestId("chart-period").textContent).toBe("month");
    expect(props.algorithmSeries).toHaveLength(6);
    expect(props.overviewSeries).toHaveLength(6);
    expect(props.currentAlgorithm).toMatchObject({
      problems: 3,
      contests: 2,
      ratingChange: 20,
    });
    expect(props.currentFocus).toMatchObject({
      sessions: 3,
      minutes: 100,
    });
    expect(props.currentSleep.days).toBe(3);
    expect(props.currentSleep.avgHours).toBeCloseTo(7.67, 2);
  });
});
