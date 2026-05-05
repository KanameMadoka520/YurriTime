import { describe, expect, it } from "vitest";
import { buildStructuredCustomRecordNotes } from "./customRecordTemplates";
import {
  buildAiPlanFollowThroughQuestion,
  buildAiPlanFollowThroughReviewFocus,
  buildAiPlanRefinementGoal,
  buildAiInsightLoopInsights,
  buildAiInsightSeries,
  buildCurrentAiFocusDistribution,
  isAiPlanFollowUpReviewRecordType,
  isAiPlanEvidenceRecordType,
  isAiInsightRecordType,
  listRecentAiInsightRecords,
} from "./aiInsightReview";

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

describe("aiInsightReview", () => {
  it("identifies ai insight record types", () => {
    expect(isAiInsightRecordType("ai-weekly-review")).toBe(true);
    expect(isAiInsightRecordType("ai-plan-followup-review")).toBe(true);
    expect(isAiInsightRecordType("ai-weekly-plan")).toBe(true);
    expect(isAiInsightRecordType("ai-plan-refinement")).toBe(true);
    expect(isAiInsightRecordType("ai-plan-evidence")).toBe(true);
    expect(isAiPlanEvidenceRecordType("ai-plan-evidence")).toBe(true);
    expect(isAiPlanFollowUpReviewRecordType("ai-plan-followup-review")).toBe(
      true
    );
    expect(isAiInsightRecordType("weight")).toBe(false);
  });

  it("builds review/plan series and focus distribution", () => {
    const records = [
      {
        id: 1,
        date: "2026-04-03",
        title: "AI 周复盘",
        recordType: "ai-weekly-review",
        tags: ["ai", "review", "week", "睡眠", "节奏"],
        notes: buildStructuredCustomRecordNotes(
          {
            id: "starter_ai_weekly_review",
            name: "AI 周复盘",
            description: "",
            recordType: "ai-weekly-review",
            defaultTitle: "AI 周复盘",
            defaultUnit: "",
            defaultTags: ["ai", "review", "week"],
            fields: [],
          },
          {},
          "最近一周整体节奏不错"
        ),
      },
      {
        id: 2,
        date: "2026-04-09",
        title: "AI 周计划",
        recordType: "ai-weekly-plan",
        tags: ["ai", "plan", "week", "算法"],
        notes: "下周计划",
      },
      {
        id: 3,
        date: "2026-04-10",
        title: "AI 月复盘",
        recordType: "ai-monthly-review",
        tags: ["ai", "review", "month", "睡眠"],
        notes: "本月复盘",
      },
    ];

    const series = buildAiInsightSeries(records, buckets);
    expect(series[0]).toMatchObject({
      reviewEntries: 1,
      planEntries: 0,
      totalEntries: 1,
      activeDays: 1,
    });
    expect(series[1]).toMatchObject({
      reviewEntries: 1,
      planEntries: 1,
      totalEntries: 2,
      activeDays: 2,
    });

    expect(buildCurrentAiFocusDistribution(records, buckets)).toEqual([
      { tag: "睡眠", count: 1 },
    ]);
  });

  it("normalizes AI review focus tags before counting them", () => {
    const records = [
      {
        id: 1,
        date: "2026-04-09",
        title: "AI 周复盘",
        recordType: "ai-weekly-review",
        tags: ["ai", "review", " Project ", "project", "PROJECT"],
        notes: "项目推进复盘",
      },
      {
        id: 2,
        date: "2026-04-10",
        title: "AI 月复盘",
        recordType: "ai-monthly-review",
        tags: ["project", "睡眠"],
        notes: "项目和睡眠复盘",
      },
    ];

    expect(buildCurrentAiFocusDistribution(records, buckets)).toEqual([
      { tag: "Project", count: 4 },
      { tag: "睡眠", count: 1 },
    ]);
  });

  it("lists recent ai insight records with plain summary", () => {
    const items = listRecentAiInsightRecords([
      {
        id: 1,
        date: "2026-04-08",
        createdAt: "2026-04-08T08:00:00.000Z",
        title: "AI 周计划",
        recordType: "ai-weekly-plan",
        tags: ["ai", "plan"],
        notes: "第一行\n第二行\n第三行",
      },
      {
        id: 2,
        date: "2026-04-09",
        createdAt: "2026-04-09T08:00:00.000Z",
        title: "普通记录",
        recordType: "weight",
        tags: [],
        notes: "",
      },
    ]);

    expect(items).toHaveLength(1);
    expect(items[0]?.title).toBe("AI 周计划");
    expect(items[0]?.summary).toContain("第一行");
  });

  it("builds current-period AI review/plan loop insights", () => {
    const structuredReviewNotes = buildStructuredCustomRecordNotes(
      {
        id: "starter_ai_weekly_review",
        name: "AI 周复盘",
        description: "",
        recordType: "ai-weekly-review",
        defaultTitle: "AI 周复盘",
        defaultUnit: "",
        defaultTags: ["ai", "review", "week"],
        fields: [],
      },
      { focus: "睡眠", source_run_id: "run_review_1" },
      "本周睡眠波动较大"
    );

    const insights = buildAiInsightLoopInsights(
      [
        {
          id: 1,
          date: "2026-04-09",
          createdAt: "2026-04-09T08:00:00.000Z",
          title: "AI 周复盘",
          recordType: "ai-weekly-review",
          tags: ["ai", "review", "week", "睡眠"],
          notes: structuredReviewNotes,
        },
        {
          id: 2,
          date: "2026-04-10",
          createdAt: "2026-04-10T08:00:00.000Z",
          title: "AI 周计划",
          recordType: "ai-weekly-plan",
          tags: ["ai", "plan", "week"],
          notes: "下周把训练提前并保留恢复窗口。",
        },
      ],
      buckets
    );

    expect(insights).toMatchObject({
      status: "balanced",
      reviewEntries: 1,
      planEntries: 1,
      totalEntries: 2,
      structuredEntries: 1,
      freeformEntries: 1,
      latestReview: {
        title: "AI 周复盘",
        summary: "本周睡眠波动较大",
      },
      latestPlan: {
        title: "AI 周计划",
      },
      topFocus: {
        tag: "睡眠",
        count: 1,
      },
    });
    expect(insights.structuredCoverage).toBe(50);
    expect(insights.suggestedFollowUps.join("\n")).toContain("AI 闭环已形成");
    expect(insights.suggestedFollowUps.join("\n")).toContain(
      "结构化覆盖率 50%"
    );
  });

  it("surfaces saved AI plan follow-up reviews inside the loop insights", () => {
    const insights = buildAiInsightLoopInsights(
      [
        {
          id: 1,
          date: "2026-04-09",
          createdAt: "2026-04-09T08:00:00.000Z",
          title: "AI 周计划",
          recordType: "ai-weekly-plan",
          tags: ["ai", "plan", "week", "project"],
          notes: "围绕项目推进生成计划",
        },
        {
          id: 2,
          date: "2026-04-10",
          createdAt: "2026-04-10T08:00:00.000Z",
          title: "AI 计划复查",
          recordType: "ai-plan-followup-review",
          tags: ["ai", "review", "plan-followup", "partial"],
          notes: buildStructuredCustomRecordNotes(
            {
              id: "starter_ai_plan_followup_review",
              name: "AI 计划复查",
              description: "",
              recordType: "ai-plan-followup-review",
              defaultTitle: "AI 计划复查",
              defaultUnit: "%",
              defaultTags: ["ai", "review", "plan-followup"],
              fields: [],
            },
            {
              source_plan: "AI 周计划",
              plan_status: "active",
              evidence_quality: "partial",
              evidence_score: 70,
              alignment_rate: 50,
              follow_up_records: 2,
              aligned_records: 1,
              unmatched_records: 1,
              plan_signals: ["project"],
              matching_signals: ["project"],
              source_run_id: "run_plan_followup_review",
            },
            "复查后建议把修正动作转成新计划。"
          ),
        },
      ],
      buckets,
      { now: "2026-04-10T12:00:00.000Z" }
    );

    expect(insights).toMatchObject({
      reviewEntries: 1,
      planFollowUpReviewEntries: 1,
      latestPlanFollowUpReview: {
        title: "AI 计划复查",
      },
    });
    expect(insights.suggestedFollowUps.join("\n")).toContain("最新计划复查");
  });

  it("treats AI plan refinement records as plan entries and new tracking starts", () => {
    const insights = buildAiInsightLoopInsights(
      [
        {
          id: 1,
          date: "2026-04-09",
          createdAt: "2026-04-09T08:00:00.000Z",
          title: "AI 计划复查",
          recordType: "ai-plan-followup-review",
          tags: ["ai", "review", "plan-followup", "weak"],
          notes: "复查后需要修正计划。",
        },
        {
          id: 2,
          date: "2026-04-10",
          createdAt: "2026-04-10T08:00:00.000Z",
          title: "AI 修正计划",
          recordType: "ai-plan-refinement",
          tags: ["ai", "plan", "refinement", "project"],
          notes: "把复查结论转成下一轮计划。",
        },
      ],
      buckets,
      { now: "2026-04-10T12:00:00.000Z" }
    );

    expect(insights).toMatchObject({
      status: "balanced",
      reviewEntries: 1,
      planFollowUpReviewEntries: 1,
      planEntries: 1,
      latestPlan: {
        title: "AI 修正计划",
        recordType: "ai-plan-refinement",
      },
      planFollowThrough: {
        status: "waiting",
        followUpRecords: 0,
      },
    });
  });

  it("recognizes review-only and plan-only AI loop states", () => {
    expect(
      buildAiInsightLoopInsights(
        [
          {
            id: 1,
            date: "2026-04-09",
            title: "AI 周复盘",
            recordType: "ai-weekly-review",
            tags: ["ai", "review", "week"],
            notes: "本周复盘",
          },
        ],
        buckets
      ).status
    ).toBe("needs-plan");

    expect(
      buildAiInsightLoopInsights(
        [
          {
            id: 2,
            date: "2026-04-09",
            title: "AI 日计划",
            recordType: "ai-daily-plan",
            tags: ["ai", "plan", "day"],
            notes: "今天计划",
          },
        ],
        buckets
      ).status
    ).toBe("needs-review");
  });

  it("tracks follow-up records after the latest AI plan", () => {
    const insights = buildAiInsightLoopInsights(
      [
        {
          id: 1,
          date: "2026-04-09",
          createdAt: "2026-04-09T08:00:00.000Z",
          title: "AI 周计划",
          recordType: "ai-weekly-plan",
          tags: ["ai", "plan", "week", "project"],
          notes: "围绕项目推进生成计划",
        },
        {
          id: 2,
          date: "2026-04-09",
          createdAt: "2026-04-09T09:00:00.000Z",
          title: "完成后端整理",
          recordType: "project",
          tags: ["project", "backend"],
          notes: "按计划完成后端整理。",
        },
        {
          id: 3,
          date: "2026-04-08",
          createdAt: "2026-04-08T09:00:00.000Z",
          title: "计划前记录",
          recordType: "project",
          tags: ["project"],
          notes: "计划前的旧记录不算跟进。",
        },
      ],
      buckets,
      { now: "2026-04-10T12:00:00.000Z" }
    );

    expect(insights.planFollowThrough).toMatchObject({
      status: "active",
      planAgeDays: 1,
      followUpRecords: 1,
      followUpActiveDays: 1,
      alignedFollowUpRecords: 1,
      unmatchedFollowUpRecords: 0,
      alignmentRate: 100,
      evidenceQuality: "strong",
      evidenceScore: 90,
      planSignals: ["project"],
      matchingTags: ["project"],
      latestFollowUp: {
        title: "完成后端整理",
        recordType: "project",
      },
    });
    expect(insights.suggestedFollowUps.join("\n")).toContain(
      "最新 AI 计划后已有 1 条后续记录"
    );
    expect(insights.suggestedFollowUps.join("\n")).toContain("对齐率 100%");
  });

  it("tracks explicit AI plan evidence as aligned follow-up records", () => {
    const insights = buildAiInsightLoopInsights(
      [
        {
          id: 1,
          date: "2026-04-09",
          createdAt: "2026-04-09T08:00:00.000Z",
          title: "AI 周计划",
          recordType: "ai-weekly-plan",
          tags: ["ai", "plan", "week", "algorithm"],
          notes: "围绕算法训练生成计划",
        },
        {
          id: 2,
          date: "2026-04-09",
          createdAt: "2026-04-09T10:00:00.000Z",
          title: "AI 执行证据：完成算法训练",
          recordType: "ai-plan-evidence",
          tags: ["ai", "plan-evidence"],
          notes: "完成计划内算法训练。",
        },
      ],
      buckets,
      { now: "2026-04-10T12:00:00.000Z" }
    );

    expect(insights).toMatchObject({
      evidenceEntries: 1,
      totalEntries: 2,
      latestPlanEvidence: {
        title: "AI 执行证据：完成算法训练",
      },
      planFollowThrough: {
        status: "active",
        followUpRecords: 1,
        alignedFollowUpRecords: 1,
        unmatchedFollowUpRecords: 0,
        explicitEvidenceRecords: 1,
        evidenceQuality: "strong",
        evidenceScore: 90,
      },
    });
    expect(insights.suggestedFollowUps.join("\n")).toContain("AI 计划执行证据");
    expect(buildAiPlanFollowThroughQuestion(insights)).toContain(
      "显式执行证据：1 条"
    );
    expect(buildAiPlanFollowThroughQuestion(insights)).toContain(
      "最新显式证据：AI 执行证据：完成算法训练"
    );
    expect(buildAiPlanFollowThroughReviewFocus(insights)).toContain(
      "显式执行证据 1 条"
    );
    expect(buildAiPlanFollowThroughReviewFocus(insights)).toContain(
      "最新证据：AI 执行证据：完成算法训练"
    );

    const refinementGoal = buildAiPlanRefinementGoal(insights);
    expect(refinementGoal).toContain("修正下一步计划");
    expect(refinementGoal).toContain("最新计划：AI 周计划");
    expect(refinementGoal).toContain("最新执行证据：AI 执行证据：完成算法训练");
    expect(refinementGoal).toContain("显式执行证据：1 条");
  });

  it("uses verification and artifact metadata to strengthen AI plan evidence", () => {
    const insights = buildAiInsightLoopInsights(
      [
        {
          id: 1,
          date: "2026-04-09",
          createdAt: "2026-04-09T08:00:00.000Z",
          title: "AI 周计划",
          recordType: "ai-weekly-plan",
          tags: ["ai", "plan", "week", "algorithm"],
          notes: "围绕算法训练生成计划",
        },
        {
          id: 2,
          date: "2026-04-09",
          createdAt: "2026-04-09T10:00:00.000Z",
          title: "AI 执行证据：完成算法训练",
          recordType: "ai-plan-evidence",
          tags: ["ai", "plan-evidence"],
          notes: buildAiPlanEvidenceNotes(
            {
              evidence_title: "AI 执行证据：完成算法训练",
              verification_method: "Vitest 通过，题解复盘已完成。",
              artifact_ref: "commit abc123 / algorithm-notes.md",
            },
            "完成计划内算法训练并提交产物。"
          ),
        },
      ],
      buckets,
      { now: "2026-04-10T12:00:00.000Z" }
    );

    expect(insights.latestPlanEvidence).toMatchObject({
      title: "AI 执行证据：完成算法训练",
      verificationMethod: "Vitest 通过，题解复盘已完成。",
      artifactRef: "commit abc123 / algorithm-notes.md",
    });
    expect(insights.planFollowThrough).toMatchObject({
      explicitEvidenceRecords: 1,
      verifiedEvidenceRecords: 1,
      artifactEvidenceRecords: 1,
      evidenceSupportLevel: "artifact-backed",
      evidenceScore: 95,
    });
    expect(buildAiPlanFollowThroughQuestion(insights)).toContain(
      "最新证据验证方式：Vitest 通过，题解复盘已完成。"
    );
    expect(buildAiPlanFollowThroughQuestion(insights)).toContain(
      "最新证据产物：commit abc123 / algorithm-notes.md"
    );
    expect(buildAiPlanFollowThroughReviewFocus(insights)).toContain(
      "带证据产物 1 条"
    );
    expect(buildAiPlanRefinementGoal(insights)).toContain(
      "证据产物：commit abc123 / algorithm-notes.md"
    );
  });

  it("surfaces latest AI plan evidence support gaps in follow-up suggestions and prompts", () => {
    const insights = buildAiInsightLoopInsights(
      [
        {
          id: 1,
          date: "2026-04-09",
          createdAt: "2026-04-09T08:00:00.000Z",
          title: "AI 周计划",
          recordType: "ai-weekly-plan",
          tags: ["ai", "plan", "week", "algorithm"],
          notes: "围绕算法训练生成计划",
        },
        {
          id: 2,
          date: "2026-04-09",
          createdAt: "2026-04-09T10:00:00.000Z",
          title: "AI 执行证据：完成算法训练",
          recordType: "ai-plan-evidence",
          tags: ["ai", "plan-evidence"],
          notes: buildAiPlanEvidenceNotes(
            {
              evidence_title: "AI 执行证据：完成算法训练",
              evidence_result: "完成算法训练，但还没有补齐验收信息。",
              verification_method: "",
              artifact_ref: "",
            },
            "完成计划内算法训练。"
          ),
        },
      ],
      buckets,
      { now: "2026-04-10T12:00:00.000Z" }
    );

    expect(insights.planFollowThrough).toMatchObject({
      explicitEvidenceRecords: 1,
      verifiedEvidenceRecords: 0,
      artifactEvidenceRecords: 0,
      evidenceSupportLevel: "described",
    });
    expect(insights.suggestedFollowUps.join("\n")).toContain(
      "缺少验证方式和证据产物"
    );
    expect(buildAiPlanFollowThroughQuestion(insights)).toContain(
      "最新证据缺口：缺少验证方式和证据产物"
    );
    expect(buildAiPlanFollowThroughReviewFocus(insights)).toContain(
      "最新证据缺少验证方式和证据产物"
    );
    expect(buildAiPlanRefinementGoal(insights)).toContain(
      "证据缺口：最新执行证据缺少验证方式和证据产物"
    );
  });

  it("marks plan follow-up evidence as weak or partial when records diverge", () => {
    const weakInsights = buildAiInsightLoopInsights(
      [
        {
          id: 1,
          date: "2026-04-09",
          createdAt: "2026-04-09T08:00:00.000Z",
          title: "AI 周计划",
          recordType: "ai-weekly-plan",
          tags: ["ai", "plan", "week", "algorithm"],
          notes: "本周做算法训练",
        },
        {
          id: 2,
          date: "2026-04-09",
          createdAt: "2026-04-09T09:00:00.000Z",
          title: "整理厨房",
          recordType: "life",
          tags: ["home"],
          notes: "和算法计划无关的跟进记录。",
        },
      ],
      buckets,
      { now: "2026-04-10T12:00:00.000Z" }
    );

    expect(weakInsights.planFollowThrough).toMatchObject({
      evidenceQuality: "weak",
      evidenceScore: 45,
      alignedFollowUpRecords: 0,
      unmatchedFollowUpRecords: 1,
      alignmentRate: 0,
    });
    expect(weakInsights.suggestedFollowUps.join("\n")).toContain(
      "暂未匹配到计划标签或类型"
    );

    const partialInsights = buildAiInsightLoopInsights(
      [
        {
          id: 3,
          date: "2026-04-09",
          createdAt: "2026-04-09T08:00:00.000Z",
          title: "AI 周计划",
          recordType: "ai-weekly-plan",
          tags: ["ai", "plan", "week", "project"],
          notes: "本周推进项目",
        },
        {
          id: 4,
          date: "2026-04-09",
          createdAt: "2026-04-09T09:00:00.000Z",
          title: "项目后端推进",
          recordType: "project",
          tags: ["backend"],
          notes: "标题和类型都对齐 project。",
        },
        {
          id: 5,
          date: "2026-04-10",
          createdAt: "2026-04-10T09:00:00.000Z",
          title: "晚间散步",
          recordType: "health",
          tags: ["walk"],
          notes: "不对齐项目计划。",
        },
      ],
      buckets,
      { now: "2026-04-10T12:00:00.000Z" }
    );

    expect(partialInsights.planFollowThrough).toMatchObject({
      evidenceQuality: "partial",
      followUpRecords: 2,
      alignedFollowUpRecords: 1,
      unmatchedFollowUpRecords: 1,
      alignmentRate: 50,
      evidenceScore: 70,
    });
    expect(partialInsights.suggestedFollowUps.join("\n")).toContain(
      "只有部分对齐计划"
    );
  });

  it("marks new plans as waiting and old plans without follow-up as stale", () => {
    expect(
      buildAiInsightLoopInsights(
        [
          {
            id: 1,
            date: "2026-04-10",
            createdAt: "2026-04-10T08:00:00.000Z",
            title: "AI 日计划",
            recordType: "ai-daily-plan",
            tags: ["ai", "plan", "day"],
            notes: "今天计划",
          },
        ],
        buckets,
        { now: "2026-04-10T12:00:00.000Z" }
      ).planFollowThrough.status
    ).toBe("waiting");

    const staleInsights = buildAiInsightLoopInsights(
      [
        {
          id: 2,
          date: "2026-04-09",
          createdAt: "2026-04-09T08:00:00.000Z",
          title: "AI 周计划",
          recordType: "ai-weekly-plan",
          tags: ["ai", "plan", "week"],
          notes: "本周计划",
        },
      ],
      buckets,
      { now: "2026-04-12T12:00:00.000Z" }
    );

    expect(staleInsights.planFollowThrough).toMatchObject({
      status: "stale",
      planAgeDays: 3,
      followUpRecords: 0,
    });
    expect(staleInsights.suggestedFollowUps.join("\n")).toContain(
      "建议做一次偏差/风险检查"
    );
  });

  it("builds AI follow-through prompts for memory questions and review focus", () => {
    const insights = buildAiInsightLoopInsights(
      [
        {
          id: 1,
          date: "2026-04-09",
          createdAt: "2026-04-09T08:00:00.000Z",
          title: "AI 周计划",
          recordType: "ai-weekly-plan",
          tags: ["ai", "plan", "week", "project"],
          notes: "推进项目后端。",
        },
        {
          id: 2,
          date: "2026-04-09",
          createdAt: "2026-04-09T09:00:00.000Z",
          title: "整理生活物品",
          recordType: "life",
          tags: ["home"],
          notes: "弱相关后续记录。",
        },
      ],
      buckets,
      { now: "2026-04-10T12:00:00.000Z" }
    );

    const question = buildAiPlanFollowThroughQuestion(insights);
    const reviewFocus = buildAiPlanFollowThroughReviewFocus(insights);

    expect(question).toContain("请复查我最近 AI 计划的执行证据");
    expect(question).toContain("计划：AI 周计划");
    expect(question).toContain("证据质量：weak");
    expect(question).toContain("计划信号：project");
    expect(question).toContain("今天最小可执行修正动作");
    expect(reviewFocus).toContain("AI 周计划的执行复查");
    expect(reviewFocus).toContain("执行证据较弱");
    expect(reviewFocus).toContain("对齐率 0%");
  });
});
