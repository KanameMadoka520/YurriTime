import * as React from "react";
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ReviewTrendsCharts from "./ReviewTrendsCharts";

const rechartsMocks = vi.hoisted(() => ({
  charts: [] as Array<{ component: string; data: unknown }>,
  series: [] as Array<{
    component: string;
    dataKey?: string;
    name?: string;
    yAxisId?: string;
  }>,
}));

vi.mock("wouter", () => ({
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

vi.mock("recharts", async () => {
  const ReactModule = await import("react");
  const Passthrough = ({ children }: { children?: React.ReactNode }) =>
    ReactModule.createElement("div", null, children);
  const Empty = () => null;
  const createChart =
    (component: string) =>
    ({ children, data }: { children?: React.ReactNode; data?: unknown }) => {
      rechartsMocks.charts.push({ component, data });
      return ReactModule.createElement("div", null, children);
    };
  const createSeries =
    (component: string) =>
    (props: { dataKey?: string; name?: string; yAxisId?: string }) => {
      rechartsMocks.series.push({
        component,
        dataKey: props.dataKey,
        name: props.name,
        yAxisId: props.yAxisId,
      });
      return null;
    };

  return {
    Bar: createSeries("Bar"),
    BarChart: createChart("BarChart"),
    CartesianGrid: Empty,
    ComposedChart: createChart("ComposedChart"),
    Legend: Empty,
    Line: createSeries("Line"),
    LineChart: createChart("LineChart"),
    ResponsiveContainer: Passthrough,
    Tooltip: Empty,
    XAxis: Empty,
    YAxis: Empty,
  };
});

const baseProps: React.ComponentProps<typeof ReviewTrendsCharts> = {
  period: "week",
  currentAlgorithm: {
    problems: 0,
    acRate: 0,
    contests: 0,
    ratingChange: 0,
  },
  previousAlgorithm: {
    problems: 0,
    acRate: 0,
    contests: 0,
    ratingChange: 0,
  },
  currentFocus: { sessions: 0, minutes: 0 },
  previousFocus: { sessions: 0, minutes: 0 },
  currentGoal: {
    targetProblems: 8,
    completedProblems: 6,
    completionRate: 75,
    gap: 2,
  },
  previousGoal: {
    targetProblems: 4,
    completedProblems: 2,
    completionRate: 50,
    gap: 2,
  },
  currentSleep: { avgHours: 0, avgQuality: 0, days: 0 },
  previousSleep: { avgHours: 0, avgQuality: 0, days: 0 },
  currentCustom: {
    entries: 0,
    avgValue: 0,
    numericTotal: 0,
    numericCount: 0,
    activeDays: 0,
    templateEntries: 0,
  },
  previousCustom: {
    entries: 0,
    avgValue: 0,
    numericTotal: 0,
    numericCount: 0,
    activeDays: 0,
    templateEntries: 0,
  },
  currentAiInsight: {
    reviewEntries: 0,
    planEntries: 1,
    evidenceEntries: 1,
    totalEntries: 2,
    activeDays: 2,
  },
  previousAiInsight: {
    reviewEntries: 0,
    planEntries: 0,
    evidenceEntries: 0,
    totalEntries: 0,
    activeDays: 0,
  },
  overviewSeries: [],
  consistencySeries: [],
  algorithmSeries: [],
  focusSeries: [],
  goalSeries: [
    {
      label: "04/20",
      rangeLabel: "04/20 - 04/26",
      targetProblems: 4,
      completedProblems: 2,
      completionRate: 50,
      gap: 2,
      activeDays: 1,
    },
    {
      label: "04/27",
      rangeLabel: "04/27 - 05/03",
      targetProblems: 8,
      completedProblems: 6,
      completionRate: 75,
      gap: 2,
      activeDays: 2,
    },
  ],
  sleepSeries: [],
  customSeries: [],
  aiInsightSeries: [],
  customNumericActive: false,
  customFieldTrendOptions: [
    {
      id: "template_workout::distance",
      templateId: "template_workout",
      fieldKey: "distance",
      templateName: "训练记录",
      fieldLabel: "距离",
      fieldType: "number",
      recordCount: 3,
      label: "训练记录 / 距离",
    },
  ],
  selectedCustomFieldTrendId: "template_workout::distance",
  onSelectCustomFieldTrend: vi.fn(),
  customFieldTrend: {
    option: {
      id: "template_workout::distance",
      templateId: "template_workout",
      fieldKey: "distance",
      templateName: "训练记录",
      fieldLabel: "距离",
      fieldType: "number",
      recordCount: 3,
      label: "训练记录 / 距离",
    },
    buckets: [
      {
        label: "04/20",
        rangeLabel: "04/20 - 04/26",
        totalRecords: 1,
        filledCount: 1,
        coverageRate: 100,
        numericCount: 1,
        numericTotal: 5,
        averageValue: 5,
        topDistribution: [],
        latestValueText: "5",
      },
      {
        label: "04/27",
        rangeLabel: "04/27 - 05/03",
        totalRecords: 2,
        filledCount: 2,
        coverageRate: 100,
        numericCount: 2,
        numericTotal: 16,
        averageValue: 8,
        topDistribution: [],
        latestValueText: "9",
      },
    ],
    current: {
      label: "04/27",
      rangeLabel: "04/27 - 05/03",
      totalRecords: 2,
      filledCount: 2,
      coverageRate: 100,
      numericCount: 2,
      numericTotal: 16,
      averageValue: 8,
      topDistribution: [],
      latestValueText: "9",
    },
    previous: {
      label: "04/20",
      rangeLabel: "04/20 - 04/26",
      totalRecords: 1,
      filledCount: 1,
      coverageRate: 100,
      numericCount: 1,
      numericTotal: 5,
      averageValue: 5,
      topDistribution: [],
      latestValueText: "5",
    },
  },
  recordTypes: ["all"],
  selectedRecordType: "all",
  onSelectRecordType: vi.fn(),
  currentCustomTypeDistribution: [],
  currentCustomTagDistribution: [],
  currentCustomTemplateDistribution: [],
  customReviewInsights: {
    currentTemplateCoverage: 0,
    previousTemplateCoverage: 0,
    templateCoverageDelta: 0,
    freeformEntries: 0,
    templateEntries: 0,
    topRecordType: null,
    topTag: null,
    topTemplate: null,
    momentum: {
      level: "steady",
      label: "记录稳定",
      summary: "当前周期记录稳定。",
      entryDelta: 0,
      activeDayDelta: 0,
      activeDayCoverage: 0,
      numericCoverage: 0,
      suggestedAction: "继续提升模板覆盖率。",
    },
    aiPlanEvidenceSupportGap: {
      currentRecords: 0,
      incompleteRecords: 0,
      missingVerification: 0,
      missingArtifact: 0,
    },
    aiGovernanceReview: {
      totalRecords: 0,
      snapshotRecords: 0,
      actionPlanRecords: 0,
      providerHealthReports: 0,
      latestScore: null,
      averageScore: null,
      previousAverageScore: null,
      scoreTrendDelta: null,
      openActionPlans: 0,
      plannedActionItems: 0,
      activeGovernanceActions: 0,
      dismissedGovernanceActions: 0,
      completedGovernanceActions: 0,
      previousTotalRecords: 0,
      recordTrendDelta: 0,
      previousPlannedActionItems: 0,
      actionItemTrendDelta: 0,
      previousActiveGovernanceActions: 0,
      activeGovernanceActionTrendDelta: 0,
      previousDismissedGovernanceActions: 0,
      dismissedGovernanceActionTrendDelta: 0,
      previousCompletedGovernanceActions: 0,
      completedGovernanceActionTrendDelta: 0,
      unstableProviderReports: 0,
      unstableProviderCount: 0,
      previousUnstableProviderCount: 0,
      unstableProviderTrendDelta: 0,
      riskLevelCounts: {
        critical: 0,
        watch: 0,
        stable: 0,
        empty: 0,
        unknown: 0,
      },
    },
    suggestedFocuses: [],
  },
  aiGovernanceSeries: [],
  currentAiFocusDistribution: [],
  recentAiInsightRecords: [],
  aiInsightLoopInsights: {
    status: "balanced",
    reviewEntries: 0,
    planFollowUpReviewEntries: 0,
    planEntries: 1,
    evidenceEntries: 1,
    totalEntries: 2,
    structuredEntries: 2,
    freeformEntries: 0,
    structuredCoverage: 100,
    topFocus: null,
    latestReview: null,
    latestPlanFollowUpReview: null,
    latestPlanEvidence: {
      id: 2,
      date: "2026-04-21",
      title: "AI 执行证据：完成算法训练",
      recordType: "ai-plan-evidence",
      summary: "完成算法训练。",
    },
    latestPlan: {
      id: 1,
      date: "2026-04-20",
      title: "AI 周计划",
      recordType: "ai-weekly-plan",
      summary: "推进算法训练。",
    },
    planFollowThrough: {
      status: "active",
      planAgeDays: 1,
      followUpRecords: 1,
      followUpActiveDays: 1,
      alignedFollowUpRecords: 1,
      unmatchedFollowUpRecords: 0,
      explicitEvidenceRecords: 1,
      verifiedEvidenceRecords: 0,
      artifactEvidenceRecords: 0,
      evidenceSupportLevel: "described",
      alignmentRate: 100,
      evidenceScore: 70,
      evidenceQuality: "partial",
      planSignals: ["algorithm"],
      matchingTags: ["algorithm"],
      latestFollowUp: null,
    },
    suggestedFollowUps: [],
  },
  scheduleOverview: {
    dayRows: [],
    categoryRows: [],
    executionTrendRows: [
      {
        label: "04/20",
        rangeLabel: "04/20 - 04/26",
        plannedHours: 8,
        actualHours: 4,
        deltaHours: -4,
        completionRate: 50,
      },
      {
        label: "04/27",
        rangeLabel: "04/27 - 05/03",
        plannedHours: 10,
        actualHours: 7.5,
        deltaHours: -2.5,
        completionRate: 75,
      },
    ],
    categoryExecutionRows: [
      {
        category: "study",
        label: "学习",
        plannedHours: 6,
        actualHours: 3.5,
        deltaHours: -2.5,
        completionRate: 58.3333333333,
      },
      {
        category: "algorithm",
        label: "算法",
        plannedHours: 4,
        actualHours: 4,
        deltaHours: 0,
        completionRate: 100,
      },
    ],
    totalHours: 0,
    categoryCount: 0,
    longestBlockHours: 0,
    todayBlocks: 0,
  },
};

describe("ReviewTrendsCharts", () => {
  beforeEach(() => {
    rechartsMocks.charts = [];
    rechartsMocks.series = [];
  });

  it("links latest AI plan evidence support gaps to a prefilled evidence template", () => {
    render(<ReviewTrendsCharts {...baseProps} />);

    const gap = screen.getByTestId("latest-plan-evidence-support-gap");
    expect(gap.textContent).toContain("缺少验证方式和证据产物");

    const href = new URL(
      within(gap)
        .getByRole("link", { name: "补齐证据支撑" })
        .getAttribute("href") ?? "/records",
      "https://example.test"
    );

    expect(href.pathname).toBe("/records");
    expect(href.searchParams.get("templateId")).toBe(
      "starter_ai_plan_evidence"
    );
    expect(href.searchParams.get("field.evidence_result")).toContain(
      "补齐已有证据"
    );
    expect(href.searchParams.get("field.verification_method")).toContain(
      "请补充这条证据如何验证"
    );
    expect(href.searchParams.get("field.artifact_ref")).toContain(
      "请填写能回溯的产物引用"
    );
    expect(href.searchParams.get("field.next_gap")).toContain(
      "缺少验证方式和证据产物"
    );
  });

  it("renders daily goal achievement trend summaries and chart series", () => {
    render(<ReviewTrendsCharts {...baseProps} />);

    expect(screen.getAllByText("目标达成率").length).toBeGreaterThan(0);
    expect(screen.getAllByText("75%").length).toBeGreaterThan(0);

    const card = screen.getByTestId("goal-trend-card");
    expect(card.textContent).toContain("目标达成趋势");
    expect(card.textContent).toContain("目标题数");
    expect(card.textContent).toContain("完成题数");
    expect(card.textContent).toContain("当前缺口");
    expect(card.textContent).toContain("优先补齐未完成题量");

    expect(
      rechartsMocks.charts.some(
        chart =>
          chart.component === "ComposedChart" &&
          chart.data === baseProps.goalSeries
      )
    ).toBe(true);
    expect(rechartsMocks.series).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          component: "Bar",
          dataKey: "targetProblems",
          name: "目标",
          yAxisId: "count",
        }),
        expect.objectContaining({
          component: "Bar",
          dataKey: "completedProblems",
          name: "完成",
          yAxisId: "count",
        }),
        expect.objectContaining({
          component: "Line",
          dataKey: "completionRate",
          name: "达成率",
          yAxisId: "rate",
        }),
      ])
    );
  });

  it("renders schedule plan versus actual execution trends", () => {
    render(<ReviewTrendsCharts {...baseProps} />);

    expect(screen.getByText("计划 vs 实际执行趋势")).toBeTruthy();
    expect(screen.getByText("当前分类计划兑现")).toBeTruthy();
    expect(screen.getByText("本周计划")).toBeTruthy();
    expect(screen.getByText("实际完成")).toBeTruthy();
    expect(screen.getByText("计划兑现率")).toBeTruthy();
    expect(screen.getByText("最大缺口")).toBeTruthy();
    expect(screen.getByText("学习 3.5h/6.0h")).toBeTruthy();

    expect(
      rechartsMocks.charts.some(
        chart =>
          chart.component === "ComposedChart" &&
          chart.data === baseProps.scheduleOverview.executionTrendRows
      )
    ).toBe(true);
    expect(
      rechartsMocks.charts.some(
        chart =>
          chart.component === "BarChart" &&
          chart.data === baseProps.scheduleOverview.categoryExecutionRows
      )
    ).toBe(true);
    expect(rechartsMocks.series).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          component: "Bar",
          dataKey: "plannedHours",
          name: "计划小时",
          yAxisId: "hours",
        }),
        expect.objectContaining({
          component: "Bar",
          dataKey: "actualHours",
          name: "实际小时",
          yAxisId: "hours",
        }),
        expect.objectContaining({
          component: "Line",
          dataKey: "completionRate",
          name: "兑现率",
          yAxisId: "rate",
        }),
      ])
    );
  });

  it("renders cross-module trend diagnostics for goal, schedule, and AI evidence risks", () => {
    render(
      <ReviewTrendsCharts
        {...baseProps}
        currentAlgorithm={{
          problems: 3,
          acRate: 70,
          contests: 0,
          ratingChange: 0,
        }}
        previousAlgorithm={{
          problems: 4,
          acRate: 80,
          contests: 0,
          ratingChange: 0,
        }}
        currentFocus={{ sessions: 6, minutes: 180 }}
        previousFocus={{ sessions: 4, minutes: 120 }}
        currentGoal={{
          targetProblems: 10,
          completedProblems: 4,
          completionRate: 40,
          gap: 6,
        }}
        previousGoal={{
          targetProblems: 8,
          completedProblems: 7,
          completionRate: 85,
          gap: 1,
        }}
        scheduleOverview={{
          ...baseProps.scheduleOverview,
          executionTrendRows: [
            {
              label: "04/20",
              rangeLabel: "04/20 - 04/26",
              plannedHours: 10,
              actualHours: 8,
              deltaHours: -2,
              completionRate: 80,
            },
            {
              label: "04/27",
              rangeLabel: "04/27 - 05/03",
              plannedHours: 10,
              actualHours: 5,
              deltaHours: -5,
              completionRate: 50,
            },
          ],
        }}
        aiInsightLoopInsights={{
          ...baseProps.aiInsightLoopInsights,
          planFollowThrough: {
            ...baseProps.aiInsightLoopInsights.planFollowThrough,
            evidenceQuality: "weak",
            evidenceScore: 40,
          },
        }}
      />
    );

    const card = screen.getByTestId("cross-module-trend-diagnostics");
    expect(card.textContent).toContain("趋势诊断条");
    expect(card.textContent).toContain("跨模块趋势需要处理");
    expect(card.textContent).toContain("目标缺口扩大");
    expect(card.textContent).toContain("计划兑现偏低");
    expect(card.textContent).toContain("AI 证据链偏弱");
    expect(card.textContent).toContain("专注投入未转化");
    const aiHref = new URL(
      within(card)
        .getByRole("link", { name: "AI 复盘趋势诊断" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(aiHref.pathname).toBe("/ai");
    expect(aiHref.searchParams.get("section")).toBe("ai-review-planning");
    expect(aiHref.searchParams.get("action")).toBe("review");
    expect(aiHref.searchParams.get("autoRun")).toBe("1");
    expect(aiHref.searchParams.get("reviewPeriod")).toBe("week");
    const reviewFocus = aiHref.searchParams.get("reviewFocus") ?? "";
    expect(reviewFocus).toContain("YurriTime 跨模块趋势诊断摘要");
    expect(reviewFocus).toContain("目标缺口扩大");
    expect(reviewFocus).toContain("计划兑现偏低");
    expect(reviewFocus).toContain("AI 证据链偏弱");
    expect(reviewFocus).toContain("不要臆造不存在的数据");
    expect(
      screen
        .getByTestId("cross-module-trend-diagnostic-schedule-execution")
        .getAttribute("data-level")
    ).toBe("warning");
    expect(card.textContent).toContain("50% 兑现");
    expect(card.textContent).toContain("40 分证据");
  });

  it("does not report weak AI evidence when no AI plan exists yet", () => {
    render(
      <ReviewTrendsCharts
        {...baseProps}
        aiInsightLoopInsights={{
          ...baseProps.aiInsightLoopInsights,
          latestPlan: null,
          latestPlanEvidence: null,
          planFollowThrough: {
            ...baseProps.aiInsightLoopInsights.planFollowThrough,
            status: "no-plan",
            planAgeDays: null,
            followUpRecords: 0,
            followUpActiveDays: 0,
            alignedFollowUpRecords: 0,
            unmatchedFollowUpRecords: 0,
            explicitEvidenceRecords: 0,
            verifiedEvidenceRecords: 0,
            artifactEvidenceRecords: 0,
            evidenceSupportLevel: "none",
            alignmentRate: 0,
            evidenceScore: 0,
            evidenceQuality: "none",
            planSignals: [],
            matchingTags: [],
            latestFollowUp: null,
          },
        }}
      />
    );

    const card = screen.getByTestId("cross-module-trend-diagnostics");
    expect(card.textContent).not.toContain("AI 证据链偏弱");
    const aiHref = new URL(
      within(card)
        .getByRole("link", { name: "AI 复盘趋势诊断" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(aiHref.searchParams.get("reviewFocus") ?? "").not.toContain(
      "AI 证据链偏弱"
    );
  });

  it("renders custom record template field trends", () => {
    render(<ReviewTrendsCharts {...baseProps} />);

    const card = screen.getByTestId("custom-record-field-trend");
    expect(card.textContent).toContain("模板字段周/月趋势");
    expect(card.textContent).toContain("训练记录 · 距离");
    expect(card.textContent).toContain("字段覆盖率");
    expect(card.textContent).toContain("填写样本");
    expect(card.textContent).toContain("字段均值");
    expect(card.textContent).toContain("8.0");

    expect(
      rechartsMocks.charts.some(
        chart =>
          chart.component === "ComposedChart" &&
          chart.data === baseProps.customFieldTrend?.buckets
      )
    ).toBe(true);
    expect(rechartsMocks.series).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          component: "Bar",
          dataKey: "totalRecords",
          name: "模板记录",
          yAxisId: "count",
        }),
        expect.objectContaining({
          component: "Bar",
          dataKey: "filledCount",
          name: "已填写",
          yAxisId: "count",
        }),
        expect.objectContaining({
          component: "Line",
          dataKey: "coverageRate",
          name: "覆盖率",
          yAxisId: "rate",
        }),
        expect.objectContaining({
          component: "Line",
          dataKey: "averageValue",
          name: "字段均值",
          yAxisId: "rate",
        }),
      ])
    );
  });

  it("renders non-numeric custom field distributions without average series", () => {
    const option = {
      id: "template_workout::focus_tags",
      templateId: "template_workout",
      fieldKey: "focus_tags",
      templateName: "训练记录",
      fieldLabel: "关注点",
      fieldType: "tags",
      recordCount: 5,
      label: "训练记录 / 关注点",
    };
    const previousBucket = {
      label: "04/20",
      rangeLabel: "04/20 - 04/26",
      totalRecords: 2,
      filledCount: 1,
      coverageRate: 50,
      numericCount: 0,
      numericTotal: 0,
      averageValue: null,
      topDistribution: [{ label: "节奏", count: 1 }],
      latestValueText: "节奏",
    };
    const currentBucket = {
      label: "04/27",
      rangeLabel: "04/27 - 05/03",
      totalRecords: 3,
      filledCount: 2,
      coverageRate: 66.6666666667,
      numericCount: 0,
      numericTotal: 0,
      averageValue: null,
      topDistribution: [
        { label: "节奏", count: 2 },
        { label: "耐力", count: 1 },
      ],
      latestValueText: "耐力, 节奏",
    };
    const customFieldTrend = {
      option,
      buckets: [previousBucket, currentBucket],
      current: currentBucket,
      previous: previousBucket,
    };

    render(
      <ReviewTrendsCharts
        {...baseProps}
        customFieldTrendOptions={[option]}
        selectedCustomFieldTrendId="template_workout::focus_tags"
        customFieldTrend={customFieldTrend}
      />
    );

    const card = screen.getByTestId("custom-record-field-trend");
    expect(card.textContent).toContain("训练记录 · 关注点");
    expect(card.textContent).toContain("字段覆盖率");
    expect(card.textContent).toContain("67%");
    expect(card.textContent).toContain("填写样本");
    expect(card.textContent).toContain("2/3");
    expect(card.textContent).toContain("字段均值");
    expect(card.textContent).toContain("暂无");
    expect(card.textContent).toContain("非数值字段看分布");
    expect(card.textContent).toContain("高频值");
    expect(card.textContent).toContain("节奏");
    expect(card.textContent).toContain("当前周期出现 2 次");

    expect(
      rechartsMocks.charts.some(
        chart =>
          chart.component === "ComposedChart" &&
          chart.data === customFieldTrend.buckets
      )
    ).toBe(true);
    expect(rechartsMocks.series).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          component: "Bar",
          dataKey: "totalRecords",
          name: "模板记录",
          yAxisId: "count",
        }),
        expect.objectContaining({
          component: "Bar",
          dataKey: "filledCount",
          name: "已填写",
          yAxisId: "count",
        }),
        expect.objectContaining({
          component: "Line",
          dataKey: "coverageRate",
          name: "覆盖率",
          yAxisId: "rate",
        }),
      ])
    );
    expect(
      rechartsMocks.series.some(
        series =>
          series.component === "Line" &&
          series.dataKey === "averageValue" &&
          series.name === "字段均值"
      )
    ).toBe(false);
  });

  it("hides the support gap prompt when latest AI plan evidence is backed", () => {
    render(
      <ReviewTrendsCharts
        {...baseProps}
        aiInsightLoopInsights={{
          ...baseProps.aiInsightLoopInsights,
          latestPlanEvidence: {
            ...baseProps.aiInsightLoopInsights.latestPlanEvidence!,
            verificationMethod: "Vitest 通过，人工复盘完成。",
            artifactRef: "commit abc123 / algorithm-notes.md",
          },
          planFollowThrough: {
            ...baseProps.aiInsightLoopInsights.planFollowThrough,
            verifiedEvidenceRecords: 1,
            artifactEvidenceRecords: 1,
            evidenceSupportLevel: "artifact-backed",
          },
        }}
      />
    );

    expect(screen.queryByTestId("latest-plan-evidence-support-gap")).toBeNull();
  });

  it("marks AI plan evidence support status in recent insight records", () => {
    render(
      <ReviewTrendsCharts
        {...baseProps}
        recentAiInsightRecords={[
          {
            id: 12,
            date: "2026-04-21",
            title: "AI 执行证据：完成算法训练",
            recordType: "ai-plan-evidence",
            summary: "完成算法训练，但还没有证据产物。",
            verificationMethod: "Vitest 通过，人工复盘完成。",
          },
        ]}
      />
    );

    expect(screen.getByText("带验证")).toBeTruthy();
    expect(screen.getByText("缺产物")).toBeTruthy();
  });

  it("surfaces custom record momentum and links to an AI review draft", () => {
    render(
      <ReviewTrendsCharts
        {...baseProps}
        customReviewInsights={{
          ...baseProps.customReviewInsights,
          currentTemplateCoverage: 45,
          templateCoverageDelta: -12,
          momentum: {
            level: "falling",
            label: "记录下滑",
            summary: "当前周期 1 条记录，较上一周期 -4 条。",
            entryDelta: -4,
            activeDayDelta: -3,
            activeDayCoverage: 14,
            numericCoverage: 0,
            suggestedAction: "把它改成 30 秒内能完成的模板。",
          },
          suggestedFocuses: ["记录下滑：把入口前置到首页。"],
        }}
        selectedRecordType="mood"
      />
    );

    const hints = screen.getByTestId("custom-record-ai-review-hints");
    expect(within(hints).getByText("记录下滑")).toBeTruthy();
    expect(within(hints).getByText(/当前周期 1 条记录/)).toBeTruthy();
    expect(within(hints).getByText(/30 秒内/)).toBeTruthy();

    const href = new URL(
      within(hints)
        .getByRole("link", { name: "AI 生成记录复盘" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );

    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("section")).toBe("ai-memory-file");
    expect(href.searchParams.get("action")).toBe("memory-query");
    expect(href.searchParams.get("autoRun")).toBe("1");
    expect(href.searchParams.get("memoryQuestion")).toContain(
      "YurriTime 自定义记录复盘摘要"
    );
    expect(href.searchParams.get("memoryQuestion")).toContain("当前周 / mood");
  });

  it("surfaces AI governance review metrics inside custom record hints", () => {
    const aiGovernanceSeries = [
      {
        label: "04/20",
        rangeLabel: "04/20 - 04/26",
        totalRecords: 1,
        snapshotRecords: 1,
        actionPlanRecords: 0,
        providerHealthReports: 0,
        avgScore: 55,
        scoreCount: 1,
        plannedActionItems: 0,
        activeGovernanceActions: 4,
        dismissedGovernanceActions: 0,
        completedGovernanceActions: 1,
        unstableProviderCount: 0,
      },
      {
        label: "04/27",
        rangeLabel: "04/27 - 05/03",
        totalRecords: 3,
        snapshotRecords: 1,
        actionPlanRecords: 1,
        providerHealthReports: 1,
        avgScore: null,
        scoreCount: 0,
        plannedActionItems: 2,
        activeGovernanceActions: 2,
        dismissedGovernanceActions: 1,
        completedGovernanceActions: 1,
        unstableProviderCount: 1,
      },
    ];

    render(
      <ReviewTrendsCharts
        {...baseProps}
        customReviewInsights={{
          ...baseProps.customReviewInsights,
          aiGovernanceReview: {
            ...baseProps.customReviewInsights.aiGovernanceReview,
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
            activeGovernanceActions: 2,
            dismissedGovernanceActions: 1,
            completedGovernanceActions: 1,
            previousTotalRecords: 1,
            recordTrendDelta: 2,
            previousPlannedActionItems: 0,
            actionItemTrendDelta: 2,
            previousActiveGovernanceActions: 4,
            activeGovernanceActionTrendDelta: -2,
            previousDismissedGovernanceActions: 0,
            dismissedGovernanceActionTrendDelta: 1,
            previousCompletedGovernanceActions: 1,
            completedGovernanceActionTrendDelta: 0,
            unstableProviderReports: 1,
            unstableProviderCount: 1,
            previousUnstableProviderCount: 0,
            unstableProviderTrendDelta: 1,
            riskLevelCounts: {
              critical: 0,
              watch: 3,
              stable: 0,
              empty: 0,
              unknown: 0,
            },
          },
          suggestedFocuses: ["当前周期有 3 条 AI 治理记录。"],
        }}
        aiGovernanceSeries={aiGovernanceSeries}
      />
    );

    const governance = screen.getByTestId("custom-record-ai-governance-review");
    const trend = screen.getByTestId("custom-record-ai-governance-trend");
    expect(governance.textContent).toContain("AI 治理复盘");
    expect(governance.textContent).toContain("3 条治理记录");
    expect(governance.textContent).toContain("快照 1 条 / 处置计划 1 条");
    expect(governance.textContent).toContain(
      "最新 78，均值 78，较上一周期 +23"
    );
    expect(governance.textContent).toContain("Provider 关注接口 1 个");
    expect(governance.textContent).toContain("较上一周期 +1 个");
    expect(governance.textContent).toContain("较上一周期 +2 项");
    expect(governance.textContent).toContain("治理行动状态：可执行 2 项");
    expect(governance.textContent).toContain("已暂隐 1 项");
    expect(governance.textContent).toContain("已处理 1 项");
    expect(governance.textContent).toContain("风险分布：高风险 0 / 观察 3");
    expect(trend.textContent).toContain("AI 治理趋势");
    expect(trend.textContent).toContain("周趋势");
    expect(trend.textContent).toContain(
      "柱状显示治理记录、处置项、Provider 风险以及行动状态"
    );
    expect(
      rechartsMocks.charts.some(
        chart =>
          chart.component === "ComposedChart" &&
          chart.data === aiGovernanceSeries
      )
    ).toBe(true);
    expect(rechartsMocks.series).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          component: "Bar",
          dataKey: "totalRecords",
          name: "治理记录",
          yAxisId: "count",
        }),
        expect.objectContaining({
          component: "Bar",
          dataKey: "plannedActionItems",
          name: "处置项",
          yAxisId: "count",
        }),
        expect.objectContaining({
          component: "Bar",
          dataKey: "unstableProviderCount",
          name: "Provider 风险",
          yAxisId: "count",
        }),
        expect.objectContaining({
          component: "Bar",
          dataKey: "activeGovernanceActions",
          name: "可执行行动",
          yAxisId: "count",
        }),
        expect.objectContaining({
          component: "Bar",
          dataKey: "dismissedGovernanceActions",
          name: "已暂隐行动",
          yAxisId: "count",
        }),
        expect.objectContaining({
          component: "Bar",
          dataKey: "completedGovernanceActions",
          name: "已处理行动",
          yAxisId: "count",
        }),
        expect.objectContaining({
          component: "Line",
          dataKey: "avgScore",
          name: "治理均分",
          yAxisId: "score",
        }),
      ])
    );

    const searchHref = new URL(
      within(governance)
        .getByRole("link", { name: "查看治理记录" })
        .getAttribute("href") ?? "/search",
      "https://example.test"
    );
    expect(searchHref.pathname).toBe("/search");
    expect(searchHref.searchParams.get("q")).toBe("AI 治理");

    const activeSearchHref = new URL(
      within(governance)
        .getByRole("link", { name: "查看可执行行动" })
        .getAttribute("href") ?? "/search",
      "https://example.test"
    );
    expect(activeSearchHref.pathname).toBe("/search");
    expect(activeSearchHref.searchParams.get("q")).toBe(
      "AI 治理 action_count"
    );

    const dismissedSearchHref = new URL(
      within(governance)
        .getByRole("link", { name: "查看已暂隐行动" })
        .getAttribute("href") ?? "/search",
      "https://example.test"
    );
    expect(dismissedSearchHref.pathname).toBe("/search");
    expect(dismissedSearchHref.searchParams.get("q")).toBe(
      "AI 治理 dismissed_action_count"
    );

    const completedSearchHref = new URL(
      within(governance)
        .getByRole("link", { name: "查看已处理行动" })
        .getAttribute("href") ?? "/search",
      "https://example.test"
    );
    expect(completedSearchHref.pathname).toBe("/search");
    expect(completedSearchHref.searchParams.get("q")).toBe(
      "AI 治理 completed_action_count"
    );

    const reviewHref = new URL(
      within(governance)
        .getByRole("link", { name: "AI 复盘治理记录" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(reviewHref.pathname).toBe("/ai");
    expect(reviewHref.searchParams.get("memoryQuestion")).toContain(
      "AI 治理记录"
    );

    const trendReviewHref = new URL(
      within(governance)
        .getByRole("link", { name: "AI 复盘治理趋势" })
        .getAttribute("href") ?? "/ai",
      "https://example.test"
    );
    expect(trendReviewHref.pathname).toBe("/ai");
    expect(trendReviewHref.searchParams.get("memoryQuestion")).toContain(
      "AI 治理趋势复盘摘要"
    );
    expect(trendReviewHref.searchParams.get("memoryQuestion")).toContain(
      "04/27"
    );
  });
});
