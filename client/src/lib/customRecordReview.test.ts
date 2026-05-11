import { describe, expect, it } from "vitest";
import type { CustomRecordTemplate } from "./customRecordTemplates";
import {
  buildStructuredCustomRecordNotes,
  getStarterCustomRecordTemplates,
} from "./customRecordTemplates";
import {
  buildAiGovernanceReviewSeries,
  buildAiGovernanceTrendReviewHref,
  buildAiGovernanceTrendReviewQuestion,
  buildCurrentAiGovernanceReviewSummary,
  buildCurrentAiPlanEvidenceSupportGap,
  buildCurrentCustomTagDistribution,
  buildCurrentCustomTemplateDistribution,
  buildCurrentCustomTypeDistribution,
  buildCustomRecordReviewAiReviewHref,
  buildCustomRecordReviewAiReviewQuestion,
  buildCustomRecordReviewInsights,
  buildCustomRecordReviewMomentum,
  buildCustomRecordReviewSeries,
  formatAiGovernanceTrendReviewJson,
  formatAiGovernanceTrendReviewMarkdown,
  formatCustomRecordReviewInsightJson,
  formatCustomRecordReviewInsightMarkdown,
} from "./customRecordReview";

const buckets = [
  {
    key: "bucket_1",
    label: "04/01",
    rangeLabel: "04/01 - 04/07",
    start: new Date("2026-04-01T00:00:00.000Z"),
    end: new Date("2026-04-08T00:00:00.000Z"),
  },
  {
    key: "bucket_2",
    label: "04/08",
    rangeLabel: "04/08 - 04/14",
    start: new Date("2026-04-08T00:00:00.000Z"),
    end: new Date("2026-04-15T00:00:00.000Z"),
  },
];

const moodTemplate: CustomRecordTemplate = {
  id: "template_mood",
  name: "心情签到",
  description: "",
  recordType: "mood",
  defaultTitle: "",
  defaultUnit: "",
  defaultTags: [],
  fields: [],
};

const aiPlanEvidenceTemplate = getStarterCustomRecordTemplates().find(
  template => template.id === "starter_ai_plan_evidence"
) as CustomRecordTemplate;

describe("custom record review analytics", () => {
  it("builds per-bucket series with active days and template coverage", () => {
    const rows = buildCustomRecordReviewSeries(
      [
        {
          date: "2026-04-02",
          recordType: "mood",
          value: 4,
          tags: ["journal", "happy"],
          notes: buildStructuredCustomRecordNotes(
            moodTemplate,
            { mood: "good" },
            "状态不错"
          ),
        },
        {
          date: "2026-04-02",
          recordType: "mood",
          value: null,
          tags: ["journal"],
          notes: "普通记录",
        },
        {
          date: "2026-04-10",
          recordType: "workout",
          value: 8,
          tags: ["health"],
          notes: "",
        },
      ],
      buckets,
      "all"
    );

    expect(rows[0]).toMatchObject({
      entries: 2,
      numericCount: 1,
      numericTotal: 4,
      avgValue: 4,
      activeDays: 1,
      templateEntries: 1,
      freeformEntries: 1,
    });
    expect(rows[1]).toMatchObject({
      entries: 1,
      numericCount: 1,
      numericTotal: 8,
      avgValue: 8,
      activeDays: 1,
      templateEntries: 0,
      freeformEntries: 1,
    });
  });

  it("builds current-period type, tag, and template distributions", () => {
    const records = [
      {
        date: "2026-04-09",
        recordType: "mood",
        value: 3,
        tags: ["journal", "sleep"],
        notes: buildStructuredCustomRecordNotes(
          moodTemplate,
          { mood: "ok" },
          ""
        ),
      },
      {
        date: "2026-04-10",
        recordType: "mood",
        value: 5,
        tags: ["journal"],
        notes: "自由记录",
      },
      {
        date: "2026-04-11",
        recordType: "workout",
        value: 10,
        tags: ["health"],
        notes: "",
      },
    ];

    expect(buildCurrentCustomTypeDistribution(records, buckets)).toEqual([
      { recordType: "mood", count: 2 },
      { recordType: "workout", count: 1 },
    ]);
    expect(buildCurrentCustomTagDistribution(records, buckets, "mood")).toEqual(
      [
        { tag: "journal", count: 2 },
        { tag: "sleep", count: 1 },
      ]
    );
    expect(
      buildCurrentCustomTemplateDistribution(records, buckets, "all")
    ).toEqual([{ templateName: "心情签到", count: 1 }]);
  });

  it("builds AI review hints from custom record template coverage", () => {
    const records = [
      {
        date: "2026-04-09",
        recordType: "mood",
        value: 3,
        tags: ["journal", "sleep"],
        notes: buildStructuredCustomRecordNotes(
          moodTemplate,
          { mood: "ok" },
          ""
        ),
      },
      {
        date: "2026-04-10",
        recordType: "mood",
        value: 5,
        tags: ["journal"],
        notes: "自由记录",
      },
      {
        date: "2026-04-11",
        recordType: "workout",
        value: 10,
        tags: ["health"],
        notes: "",
      },
    ];

    const insights = buildCustomRecordReviewInsights(records, buckets, "all");

    expect(insights.currentTemplateCoverage).toBeCloseTo(33.33, 1);
    expect(insights.freeformEntries).toBe(2);
    expect(insights.templateEntries).toBe(1);
    expect(insights.topRecordType).toEqual({ recordType: "mood", count: 2 });
    expect(insights.topTemplate).toEqual({
      templateName: "心情签到",
      count: 1,
    });
    expect(insights.momentum).toMatchObject({
      level: "rising",
      label: "记录升温",
      entryDelta: 3,
      activeDayDelta: 3,
    });
    expect(insights.suggestedFocuses.join("\n")).toContain("模板覆盖率");
    expect(insights.suggestedFocuses.join("\n")).toContain("热门标签");
  });

  it("builds AI governance review summary and markdown", () => {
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

    const records = [
      {
        date: "2026-04-03",
        recordType: "ai-governance-snapshot",
        value: 60,
        tags: ["ai", "governance", "critical"],
        notes: buildStructuredCustomRecordNotes(
          aiGovernanceSnapshotTemplate,
          {
            snapshot_title: "旧治理快照",
            governance_score: 60,
            governance_level: "critical",
            risk_summary: "旧周期存在明显风险。",
            issue_count: 4,
            action_count: 5,
            dismissed_action_count: 0,
            completed_action_count: 1,
          },
          ""
        ),
      },
      {
        date: "2026-04-09",
        recordType: "ai-governance-snapshot",
        value: 72,
        tags: ["ai", "governance", "watch"],
        notes: buildStructuredCustomRecordNotes(
          aiGovernanceSnapshotTemplate,
          {
            snapshot_title: "当前治理快照",
            governance_score: 72,
            governance_level: "watch",
            risk_summary: "当前周期部分问题已缓解。",
            issue_count: 3,
            action_count: 3,
            dismissed_action_count: 1,
            completed_action_count: 2,
          },
          ""
        ),
      },
      {
        date: "2026-04-10",
        recordType: "ai-governance-action-plan",
        value: 3,
        tags: ["ai", "governance", "action-plan", "critical"],
        notes: buildStructuredCustomRecordNotes(
          aiGovernanceActionPlanTemplate,
          {
            plan_title: "治理处置计划",
            issue_count: 3,
            priority: "critical",
            action_items: "1. 处理高风险审批\n2. 复盘失败运行\n3. 补齐证据",
            acceptance_criteria: "高风险审批已确认。",
          },
          ""
        ),
      },
      {
        date: "2026-04-11",
        recordType: "ai-provider-health-report",
        value: 2,
        tags: ["ai", "provider", "governance", "health", "watch"],
        notes: buildStructuredCustomRecordNotes(
          aiProviderHealthTemplate,
          {
            report_title: "Provider 健康报告",
            unstable_providers: 2,
            provider_status: "watch",
            health_summary: "OpenAI 与 Ollama 各有一个需关注接口。",
            baseline_context: "变更前基线。",
          },
          ""
        ),
      },
    ];

    const summary = buildCurrentAiGovernanceReviewSummary(
      records,
      buckets,
      "all"
    );
    const series = buildAiGovernanceReviewSeries(records, buckets, "all");
    const insights = buildCustomRecordReviewInsights(records, buckets, "all");
    const markdown = formatCustomRecordReviewInsightMarkdown({
      insights,
      periodLabel: "当前周",
    });
    const question = buildCustomRecordReviewAiReviewQuestion({
      insights,
      periodLabel: "当前周",
    });
    const governanceTrendMarkdown = formatAiGovernanceTrendReviewMarkdown({
      summary,
      series,
      periodLabel: "当前周",
    });
    const governanceTrendQuestion = buildAiGovernanceTrendReviewQuestion({
      summary,
      series,
      periodLabel: "当前周",
    });
    const governanceTrendHref = new URL(
      buildAiGovernanceTrendReviewHref({
        summary,
        series,
        periodLabel: "当前周",
      }),
      "https://example.test"
    );

    expect(summary).toMatchObject({
      totalRecords: 3,
      snapshotRecords: 1,
      actionPlanRecords: 1,
      providerHealthReports: 1,
      latestScore: 72,
      averageScore: 72,
      previousAverageScore: 60,
      scoreTrendDelta: 12,
      openActionPlans: 1,
      plannedActionItems: 3,
      previousTotalRecords: 1,
      recordTrendDelta: 2,
      previousPlannedActionItems: 0,
      actionItemTrendDelta: 3,
      unstableProviderReports: 1,
      unstableProviderCount: 2,
      previousUnstableProviderCount: 0,
      unstableProviderTrendDelta: 2,
    });
    expect(summary.riskLevelCounts).toMatchObject({
      critical: 1,
      watch: 2,
      stable: 0,
      empty: 0,
      unknown: 0,
    });
    expect(series).toMatchObject([
      {
        totalRecords: 1,
        snapshotRecords: 1,
        actionPlanRecords: 0,
        providerHealthReports: 0,
        avgScore: 60,
        scoreCount: 1,
        plannedActionItems: 0,
        unstableProviderCount: 0,
      },
      {
        totalRecords: 3,
        snapshotRecords: 1,
        actionPlanRecords: 1,
        providerHealthReports: 1,
        avgScore: 72,
        scoreCount: 1,
        plannedActionItems: 3,
        unstableProviderCount: 2,
      },
    ]);

    expect(
      buildAiGovernanceReviewSeries(
        records,
        buckets,
        "ai-governance-action-plan"
      ).at(-1)
    ).toMatchObject({
      totalRecords: 1,
      snapshotRecords: 0,
      actionPlanRecords: 1,
      providerHealthReports: 0,
      avgScore: null,
      scoreCount: 0,
      plannedActionItems: 3,
      unstableProviderCount: 0,
    });
    expect(insights.aiGovernanceReview).toEqual(summary);
    expect(insights.suggestedFocuses.join("\n")).toContain("AI 治理记录");
    expect(insights.suggestedFocuses.join("\n")).toContain("已暂隐行动");
    expect(insights.suggestedFocuses.join("\n")).toContain(
      "Provider 健康报告提示 2 个接口需关注"
    );
    expect(insights.suggestedFocuses.join("\n")).toContain("治理处置计划");
    expect(markdown).toContain("- AI 治理记录：共 3 条");
    expect(markdown).toContain("- 治理行动状态：可执行 3 项");
    expect(markdown).toContain(
      "- AI 治理记录变化：较上一周期 +2 条（上一周期 1 条）"
    );
    expect(markdown).toContain(
      "- AI 治理评分：最新 72，均值 72，较上一周期 +12"
    );
    expect(markdown).toContain(
      "- AI 治理风险分布：critical 1、watch 2、stable 0、empty 0、unknown 0"
    );
    expect(markdown).toContain(
      "- Provider 健康：1 份报告提示不稳定，共 2 个接口需关注，较上一周期 +2 个"
    );
    expect(markdown).toContain(
      "- 治理处置计划：1 条仍有处置项，共 3 项，较上一周期 +3 项"
    );
    expect(question).toContain("如果包含 AI 治理记录");
    expect(governanceTrendMarkdown).toContain(
      "# YurriTime AI 治理趋势复盘摘要"
    );
    expect(governanceTrendMarkdown).toContain(
      "- Provider 关注接口：2 个，较上一周期 +2 个"
    );
    expect(governanceTrendMarkdown).toContain(
      "- 治理行动状态：可执行 3 项（较上一周期 -2）"
    );
    expect(governanceTrendMarkdown).toContain("04/08");
    expect(governanceTrendMarkdown).toContain("治理均分 72");
    expect(governanceTrendQuestion).toContain("判断 AI 系统治理状态是否在变好");
    expect(
      JSON.parse(
        formatCustomRecordReviewInsightJson({
          insights,
          periodLabel: "当前周",
        })
      )
    ).toMatchObject({
      schema: "yurritime.customRecordReview.v1",
      scope: {
        periodLabel: "当前周",
        selectedRecordType: "all",
      },
      aiGovernanceReview: {
        totalRecords: 3,
        unstableProviderCount: 2,
      },
    });
    expect(
      JSON.parse(
        formatAiGovernanceTrendReviewJson({
          summary,
          series,
          periodLabel: "当前周",
        })
      )
    ).toMatchObject({
      schema: "yurritime.aiGovernanceTrendReview.v1",
      scope: {
        periodLabel: "当前周",
      },
      summary: {
        totalRecords: 3,
      },
      activeSeries: expect.arrayContaining([
        expect.objectContaining({
          label: "04/08",
          totalRecords: 3,
        }),
      ]),
    });
    expect(governanceTrendHref.pathname).toBe("/ai");
    expect(governanceTrendHref.searchParams.get("action")).toBe("memory-query");
    expect(governanceTrendHref.searchParams.get("memoryQuestion")).toContain(
      "AI 治理趋势复盘摘要"
    );
  });

  it("keeps governance review robust for manual action lists, tag casing, and selected types", () => {
    const aiGovernanceActionPlanTemplate =
      getStarterCustomRecordTemplates().find(
        template => template.id === "starter_ai_governance_action_plan"
      ) as CustomRecordTemplate;
    const moodRecords = [
      {
        date: "2026-04-10",
        recordType: "mood",
        value: 3,
        tags: ["journal"],
        notes: "非治理记录",
      },
      {
        date: "2026-04-10",
        recordType: "mood",
        value: 4,
        tags: ["journal"],
        notes: "另一条非治理记录",
      },
    ];
    const governanceRecords = [
      {
        date: "2026-04-10",
        recordType: "ai-governance-action-plan",
        value: null,
        tags: ["ai", "governance", " Critical "],
        notes: buildStructuredCustomRecordNotes(
          aiGovernanceActionPlanTemplate,
          {
            plan_title: "手写治理处置计划",
            issue_count: "",
            action_items: "1. 处理失败运行\n2. 补齐证据产物",
            acceptance_criteria: "两项都要写回记录。",
          },
          ""
        ),
      },
    ];

    const insights = buildCustomRecordReviewInsights(
      [...moodRecords, ...governanceRecords],
      buckets,
      "ai-governance-action-plan"
    );
    const markdown = formatCustomRecordReviewInsightMarkdown({
      insights,
      selectedRecordType: "ai-governance-action-plan",
    });

    expect(insights.topRecordType).toEqual({
      recordType: "ai-governance-action-plan",
      count: 1,
    });
    expect(insights.aiGovernanceReview).toMatchObject({
      totalRecords: 1,
      actionPlanRecords: 1,
      openActionPlans: 1,
      plannedActionItems: 2,
    });
    expect(insights.aiGovernanceReview.riskLevelCounts).toMatchObject({
      critical: 1,
      watch: 0,
      stable: 0,
      empty: 0,
      unknown: 0,
    });
    expect(markdown).toContain("- 高频类型：ai-governance-action-plan（1 条）");
    expect(markdown).toContain(
      "- AI 治理风险分布：critical 1、watch 0、stable 0、empty 0、unknown 0"
    );
    expect(markdown).toContain("- 治理处置计划：1 条仍有处置项，共 2 项");
  });

  it("builds custom record momentum and AI review draft helpers", () => {
    const momentum = buildCustomRecordReviewMomentum({
      current: {
        entries: 1,
        activeDays: 1,
        numericCount: 0,
      },
      previous: {
        entries: 5,
        activeDays: 4,
        numericCount: 3,
      },
      currentBucket: buckets[1],
    });

    expect(momentum).toMatchObject({
      level: "falling",
      label: "记录下滑",
      entryDelta: -4,
      activeDayDelta: -3,
      numericCoverage: 0,
    });
    expect(momentum.summary).toContain("较上一周期 -4 条");
    expect(momentum.suggestedAction).toContain("30 秒内");

    expect(
      buildCustomRecordReviewMomentum({
        current: {
          entries: 4,
          activeDays: 5,
          numericCount: 1,
        },
        previous: {
          entries: 5,
          activeDays: 3,
          numericCount: 2,
        },
        currentBucket: buckets[1],
      }).summary
    ).toContain("较上一周期 -1 条；活跃天数 +2 天");

    const insights = buildCustomRecordReviewInsights(
      [
        {
          date: "2026-04-09",
          recordType: "mood",
          value: null,
          tags: ["journal"],
          notes: "自由记录",
        },
        {
          date: "2026-04-02",
          recordType: "mood",
          value: 5,
          tags: ["journal"],
          notes: buildStructuredCustomRecordNotes(
            moodTemplate,
            { mood: "good" },
            ""
          ),
        },
        {
          date: "2026-04-03",
          recordType: "mood",
          value: 4,
          tags: ["journal"],
          notes: "上一周期自由记录",
        },
        {
          date: "2026-04-04",
          recordType: "mood",
          value: 3,
          tags: ["journal"],
          notes: "上一周期第三条",
        },
        {
          date: "2026-04-05",
          recordType: "mood",
          value: 2,
          tags: ["journal"],
          notes: "上一周期第四条",
        },
      ],
      buckets,
      "mood"
    );
    const markdown = formatCustomRecordReviewInsightMarkdown({
      insights,
      selectedRecordType: "mood",
      periodLabel: "当前周",
      reviewHref:
        "/review?period=week&recordType=mood&fieldTrend=template_mood%3A%3Amood",
      selectedCustomFieldTrendId: "template_mood::mood",
    });
    const json = JSON.parse(
      formatCustomRecordReviewInsightJson({
        insights,
        selectedRecordType: "mood",
        periodLabel: "当前周",
        reviewHref:
          "/review?period=week&recordType=mood&fieldTrend=template_mood%3A%3Amood",
        selectedCustomFieldTrendId: "template_mood::mood",
      })
    );
    const question = buildCustomRecordReviewAiReviewQuestion({
      insights,
      selectedRecordType: "mood",
      periodLabel: "当前周",
      reviewHref:
        "/review?period=week&recordType=mood&fieldTrend=template_mood%3A%3Amood",
      selectedCustomFieldTrendId: "template_mood::mood",
    });
    const href = new URL(
      buildCustomRecordReviewAiReviewHref({
        insights,
        selectedRecordType: "mood",
        periodLabel: "当前周",
      }),
      "https://example.test"
    );

    expect(insights.momentum.level).toBe("falling");
    expect(insights.suggestedFocuses.join("\n")).toContain("记录下滑");
    expect(markdown).toContain("# YurriTime 自定义记录复盘摘要");
    expect(markdown).toContain("- 范围：当前周 / mood");
    expect(markdown).toContain(
      "- 来源视图：/review?period=week&recordType=mood&fieldTrend=template_mood%3A%3Amood"
    );
    expect(markdown).toContain("- 字段趋势：template_mood::mood");
    expect(json.scope).toMatchObject({
      reviewHref:
        "/review?period=week&recordType=mood&fieldTrend=template_mood%3A%3Amood",
      selectedCustomFieldTrendId: "template_mood::mood",
    });
    expect(question).toContain("不要臆造不存在的记录");
    expect(question).toContain("来源视图");
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("memory-query");
    expect(href.searchParams.get("memoryQuestion")).toContain(
      "自定义记录复盘摘要"
    );
  });

  it("flags current AI plan evidence records without verification support", () => {
    const records = [
      {
        date: "2026-04-09",
        recordType: "ai-plan-evidence",
        value: 60,
        tags: ["ai", "plan-evidence"],
        notes: buildStructuredCustomRecordNotes(
          aiPlanEvidenceTemplate,
          {
            evidence_title: "完成项目复盘",
            evidence_status: "partial",
            evidence_score: 60,
            plan_signals: ["project"],
            evidence_result: "补记了计划执行结果，但还没有写明如何验证。",
            verification_method: "",
            artifact_ref: "",
          },
          ""
        ),
      },
      {
        date: "2026-04-03",
        recordType: "ai-plan-evidence",
        value: 80,
        tags: ["ai", "plan-evidence"],
        notes: buildStructuredCustomRecordNotes(
          aiPlanEvidenceTemplate,
          {
            evidence_title: "上一周期证据",
            evidence_status: "done",
            evidence_score: 80,
            verification_method: "",
            artifact_ref: "",
          },
          ""
        ),
      },
    ];

    const supportGap = buildCurrentAiPlanEvidenceSupportGap(
      records,
      buckets,
      "all"
    );
    const insights = buildCustomRecordReviewInsights(records, buckets, "all");

    expect(supportGap).toEqual({
      currentRecords: 1,
      incompleteRecords: 1,
      missingVerification: 1,
      missingArtifact: 1,
    });
    expect(insights.aiPlanEvidenceSupportGap).toEqual(supportGap);
    expect(insights.suggestedFocuses.join("\n")).toContain(
      "缺少验证方式或证据产物"
    );
    expect(insights.suggestedFocuses.join("\n")).toContain("commit 或记录 ID");
  });

  it("does not flag supported AI plan evidence records", () => {
    const records = [
      {
        date: "2026-04-10",
        recordType: "ai-plan-evidence",
        value: 90,
        tags: ["ai", "plan-evidence"],
        notes: buildStructuredCustomRecordNotes(
          aiPlanEvidenceTemplate,
          {
            evidence_title: "完成算法复盘",
            evidence_status: "done",
            evidence_score: 90,
            plan_signals: ["algorithm"],
            evidence_result: "完成题解复盘和测试补充。",
            verification_method: "Vitest 通过，人工复盘完成。",
            artifact_ref: "commit abc123 / algorithm-notes.md",
          },
          ""
        ),
      },
    ];

    const insights = buildCustomRecordReviewInsights(records, buckets, "all");

    expect(insights.aiPlanEvidenceSupportGap).toEqual({
      currentRecords: 1,
      incompleteRecords: 0,
      missingVerification: 0,
      missingArtifact: 0,
    });
    expect(insights.suggestedFocuses.join("\n")).not.toContain(
      "缺少验证方式或证据产物"
    );
  });
});
