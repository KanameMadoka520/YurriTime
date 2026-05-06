import { describe, expect, it } from "vitest";
import { buildStructuredCustomRecordNotes } from "./customRecordTemplates";
import {
  buildAiPlanEvidenceGapDailyWorklistHref,
  buildAiPlanEvidenceGapConfirmationQuestionsHref,
  buildAiPlanEvidenceGapQuickWinHref,
  buildAiPlanEvidenceGapSprintHref,
  buildAiPlanEvidenceGapQueuePlanHref,
  buildAiPlanEvidenceGapAiHelpHref,
  buildAiPlanEvidenceGapFillHref,
  buildAiPlanEvidenceGapQueue,
  expandAiPlanEvidenceGapQuery,
  formatAiPlanEvidenceGapDailyChecklistMarkdown,
  formatAiPlanEvidenceGapConfirmationQuestionsMarkdown,
  formatAiPlanEvidenceGapQuickWinMarkdown,
  formatAiPlanEvidenceGapQueueMarkdown,
  formatAiPlanEvidenceGapSprintMarkdown,
  getAiPlanEvidenceGapHealthAdvice,
  getAiPlanEvidenceGapHighRiskItems,
  getAiPlanEvidenceGapOverdueItems,
  getAiPlanEvidenceGapStaleItems,
  getAiPlanEvidenceGapDailyWorklistItems,
  getAiPlanEvidenceGapConfirmationQuestionItems,
  getAiPlanEvidenceGapQuickWinItems,
  getAiPlanEvidenceGapSprintItems,
  sumAiPlanEvidenceGapEffortMinutes,
} from "./aiPlanEvidenceGaps";

const template = {
  id: "starter_ai_plan_evidence",
  name: "AI 计划执行证据",
  description: "",
  recordType: "ai-plan-evidence",
  defaultTitle: "AI 执行证据",
  defaultUnit: "%",
  defaultTags: ["ai", "plan-evidence"],
  fields: [],
};

describe("aiPlanEvidenceGaps", () => {
  it("builds a sorted queue with support gap counts and fill links", () => {
    const queue = buildAiPlanEvidenceGapQueue(
      [
        {
          id: 1,
          date: "2026-04-20",
          createdAt: "2026-04-20T08:00:00.000Z",
          title: "完整证据",
          recordType: "ai-plan-evidence",
          value: 90,
          unit: "%",
          tags: ["ai"],
          notes: buildStructuredCustomRecordNotes(
            template,
            {
              verification_method: "Vitest 通过",
              artifact_ref: "commit abc123",
            },
            ""
          ),
        },
        {
          id: 2,
          date: "2026-04-21",
          createdAt: "2026-04-21T08:00:00.000Z",
          title: "缺产物证据",
          recordType: "ai-plan-evidence",
          value: 70,
          unit: "%",
          tags: ["ai"],
          notes: buildStructuredCustomRecordNotes(
            template,
            {
              verification_method: "人工验收",
              artifact_ref: "",
            },
            ""
          ),
        },
        {
          id: 3,
          date: "2026-04-22",
          createdAt: "2026-04-22T08:00:00.000Z",
          title: "双缺口证据",
          recordType: "ai-plan-evidence",
          value: null,
          unit: "%",
          tags: ["ai"],
          notes: buildStructuredCustomRecordNotes(
            template,
            {
              verification_method: "",
              artifact_ref: "",
            },
            ""
          ),
        },
      ],
      { now: "2026-04-30T12:00:00.000Z" }
    );

    expect(queue.total).toBe(2);
    expect(queue.missingVerification).toBe(1);
    expect(queue.missingArtifact).toBe(2);
    expect(queue.todayTotal).toBe(0);
    expect(queue.recentTotal).toBe(0);
    expect(queue.staleTotal).toBe(2);
    expect(queue.overdueTotal).toBe(2);
    expect(queue.criticalOverdueTotal).toBe(0);
    expect(queue.highRiskTotal).toBe(2);
    expect(queue.needsConfirmationTotal).toBe(2);
    expect(queue.mustConfirmTotal).toBe(1);
    expect(queue.directFillTotal).toBe(0);
    expect(queue.quickWinTotal).toBe(0);
    expect(queue.quickWinMinutes).toBe(0);
    expect(queue.debtScore).toBe(80);
    expect(queue.debtLevel).toBe("critical");
    expect(queue.debtLabel).toBe("严重证据债务");
    expect(queue.debtSummary).toContain("高风险 2 条");
    expect(queue.debtSummary).toContain("待确认 2 条");
    expect(queue.slaSummary).toContain("已超期 2 条");
    expect(queue.oldestAgeDays).toBe(9);
    expect(queue.oldestItem?.id).toBe(2);
    expect(queue.items.map(item => item.id)).toEqual([3, 2]);
    expect(queue.nextItem?.id).toBe(3);
    expect(queue.items[0]).toMatchObject({
      title: "双缺口证据",
      priority: "critical",
      priorityLabel: "最高优先级",
      priorityScore: 30,
      ageDays: 8,
      ageLabel: "积压 8 天",
      isStale: true,
      slaLevel: "overdue",
      slaLabel: "已超期",
      ageBucket: "stale",
      ageBucketLabel: "长期积压",
      riskScore: 45,
      riskLevel: "critical",
      riskLabel: "极高风险",
      rankReason:
        "最高优先级：缺少验证方式和证据产物；极高风险 45 分；积压 8 天；长期积压",
      rankReasonParts: [
        "最高优先级：缺少验证方式和证据产物",
        "极高风险 45 分",
        "积压 8 天",
        "长期积压",
      ],
      supportGapText: "验证方式和证据产物",
      supportBadges: ["缺验证", "缺产物"],
      nextActionKind: "fill-both",
      nextActionLabel: "补验证和产物",
      effortMinutes: 15,
      effortLabel: "15分钟冲刺",
      confirmationLevel: "high",
      confirmationLabel: "必须确认",
      recordHref: "/records?recordId=3",
    });
    expect(queue.items[0].confirmationReason).toContain("不能从描述中安全推断");
    expect(queue.items[0].confirmationQuestions).toContain(
      "这条执行证据实际使用了哪种验证方式？"
    );
    expect(queue.items[0].confirmationQuestionText).toContain(
      "是否存在可回溯产物"
    );
    expect(queue.items[0].verificationRecipe).toContain(
      "补一条可复核的验证方式"
    );
    expect(queue.items[0].artifactRecipe).toContain("补一个真实可回溯产物");
    expect(queue.items[0].minimumDoneText).toContain("不得编造不存在");
    expect(queue.items[0].fillHref).toContain(
      "templateId=starter_ai_plan_evidence"
    );
    expect(queue.items[0].fillHref).toContain("field.next_gap=");
    expect(queue.items[0].aiHelpHref).toContain("/ai?");
    expect(queue.items[0].aiHelpHref).toContain("action=inbox-preview");
    expect(queue.items[0].aiHelpHref).toContain("autoRun=1");

    const triageHref = new URL(
      queue.aiTriageHref ?? "/",
      "https://example.test"
    );
    expect(triageHref.pathname).toBe("/ai");
    expect(triageHref.searchParams.get("action")).toBe("inbox-preview");
    expect(triageHref.searchParams.get("autoRun")).toBe("1");
    expect(triageHref.searchParams.get("draftText")).toContain(
      "队列范围：全部 2 条"
    );
    expect(triageHref.searchParams.get("draftText")).toContain(
      "长期积压：2 条"
    );
    expect(triageHref.searchParams.get("draftText")).toContain(
      "证据债务：严重证据债务（80/100）"
    );
    expect(triageHref.searchParams.get("draftText")).toContain("待确认：2 条");
    expect(triageHref.searchParams.get("draftText")).toContain(
      "必须确认：1 条"
    );
    expect(triageHref.searchParams.get("draftText")).toContain("1. 双缺口证据");
    expect(triageHref.searchParams.get("draftText")).toContain(
      "风险：极高风险（45 分）"
    );
    expect(triageHref.searchParams.get("draftText")).toContain(
      "确认：必须确认"
    );
    expect(triageHref.searchParams.get("draftText")).toContain("验证配方：");
    expect(triageHref.searchParams.get("draftText")).toContain("最小完成：");
    expect(triageHref.searchParams.get("draftText")).toContain(
      "排序理由：最高优先级：缺少验证方式和证据产物"
    );
    expect(triageHref.searchParams.get("draftText")).toContain("2. 缺产物证据");
    expect(triageHref.searchParams.get("draftText")).toContain("不要凭空编造");

    expect(
      getAiPlanEvidenceGapHighRiskItems(queue).map(item => item.id)
    ).toEqual([3, 2]);
    expect(
      getAiPlanEvidenceGapStaleItems(queue, { oldestFirst: true }).map(
        item => item.id
      )
    ).toEqual([2, 3]);
    expect(
      getAiPlanEvidenceGapOverdueItems(queue, { criticalFirst: true }).map(
        item => item.id
      )
    ).toEqual([2, 3]);
    expect(
      getAiPlanEvidenceGapDailyWorklistItems(queue).map(item => item.id)
    ).toEqual([3, 2]);
    expect(
      getAiPlanEvidenceGapConfirmationQuestionItems(queue).map(item => item.id)
    ).toEqual([3, 2]);
    expect(getAiPlanEvidenceGapSprintItems(queue).map(item => item.id)).toEqual(
      [3]
    );
    expect(
      sumAiPlanEvidenceGapEffortMinutes(getAiPlanEvidenceGapSprintItems(queue))
    ).toBe(15);

    const highRiskHref = new URL(
      buildAiPlanEvidenceGapQueuePlanHref({
        queue,
        scope: "high-risk",
      }) ?? "/",
      "https://example.test"
    );
    expect(highRiskHref.pathname).toBe("/ai");
    expect(highRiskHref.searchParams.get("draftText")).toContain(
      "高风险优先补证据计划"
    );
    expect(highRiskHref.searchParams.get("draftText")).toContain(
      "队列范围：高风险 2/2 条"
    );

    const staleHref = new URL(
      buildAiPlanEvidenceGapQueuePlanHref({
        queue,
        scope: "stale",
      }) ?? "/",
      "https://example.test"
    );
    expect(staleHref.pathname).toBe("/ai");
    expect(staleHref.searchParams.get("draftText")).toContain(
      "长期积压清理计划"
    );
    expect(staleHref.searchParams.get("draftText")).toContain(
      "队列范围：长期积压 2/2 条"
    );
    const staleDraftText = staleHref.searchParams.get("draftText") ?? "";
    expect(staleDraftText.indexOf("缺产物证据")).toBeLessThan(
      staleDraftText.indexOf("双缺口证据")
    );

    const dailyHref = new URL(
      queue.dailyWorklistHref ??
        buildAiPlanEvidenceGapDailyWorklistHref(queue) ??
        "/",
      "https://example.test"
    );
    expect(dailyHref.pathname).toBe("/ai");
    expect(dailyHref.searchParams.get("draftText")).toContain(
      "今日清单：优先 2/2 条"
    );
    expect(dailyHref.searchParams.get("draftText")).toContain(
      "SLA：今日新增 0 条"
    );
    expect(dailyHref.searchParams.get("draftText")).toContain("SLA：已超期");
    expect(dailyHref.searchParams.get("draftText")).toContain("确认：必须确认");
    expect(dailyHref.searchParams.get("draftText")).toContain("最小完成：");

    const sprintHref = new URL(
      queue.sprintHref ?? buildAiPlanEvidenceGapSprintHref(queue) ?? "/",
      "https://example.test"
    );
    expect(sprintHref.pathname).toBe("/ai");
    expect(sprintHref.searchParams.get("draftText")).toContain(
      "15 分钟内可完成的冲刺计划"
    );
    expect(sprintHref.searchParams.get("draftText")).toContain(
      "预计总计 15 分钟"
    );
    expect(sprintHref.searchParams.get("draftText")).toContain(
      "下一步：补验证和产物"
    );
    expect(sprintHref.searchParams.get("draftText")).toContain(
      "确认：必须确认"
    );
    expect(sprintHref.searchParams.get("draftText")).toContain("产物配方：");

    const confirmationHref = new URL(
      queue.confirmationQuestionsHref ??
        buildAiPlanEvidenceGapConfirmationQuestionsHref(queue) ??
        "/",
      "https://example.test"
    );
    expect(confirmationHref.pathname).toBe("/ai");
    expect(confirmationHref.searchParams.get("draftText")).toContain(
      "待确认问题包"
    );
    expect(confirmationHref.searchParams.get("draftText")).toContain(
      "待确认条目：2/2 条"
    );
    expect(confirmationHref.searchParams.get("draftText")).toContain(
      "问题：这条执行证据实际使用了哪种验证方式？"
    );
    expect(confirmationHref.searchParams.get("draftText")).toContain(
      "不要凭空编造"
    );

    const healthAdvice = getAiPlanEvidenceGapHealthAdvice(queue);
    expect(healthAdvice.map(item => item.id)).toContain("debt");
    expect(healthAdvice.map(item => item.id)).toContain("sla");
    expect(healthAdvice.map(item => item.id)).toContain("high-risk");
    expect(healthAdvice.map(item => item.id)).toContain("stale");
    expect(healthAdvice[0]).toMatchObject({
      severity: "critical",
      title: "证据债务严重",
    });
    const expandedHealthAdvice = getAiPlanEvidenceGapHealthAdvice(queue, {
      maxItems: 6,
    });
    expect(expandedHealthAdvice.map(item => item.id)).toContain(
      "confirmation"
    );
    expect(
      expandedHealthAdvice.find(item => item.id === "confirmation")?.actionHref
    ).toContain("section=evidence-gaps");

    const markdown = formatAiPlanEvidenceGapQueueMarkdown(queue, {
      includeLinks: true,
    });
    expect(markdown).toContain("# YurriTime AI 证据缺口摘要");
    expect(markdown).toContain("- 队列范围：全部 2 条");
    expect(markdown).toContain("- 证据债务：严重证据债务（80/100）");
    expect(markdown).toContain("- 待确认：2 条");
    expect(markdown).toContain("- 必须确认：1 条");
    expect(markdown).toContain("- SLA：今日新增 0 条");
    expect(markdown).toContain("SLA：已超期");
    expect(markdown).toContain("1. 双缺口证据");
    expect(markdown).toContain("确认等级：必须确认");
    expect(markdown).toContain("验证配方：补一条可复核的验证方式");
    expect(markdown).toContain("最小完成标准：完成标准：必须确认");
    expect(markdown).toContain("补齐证据：/records?");

    const dailyMarkdown = formatAiPlanEvidenceGapDailyChecklistMarkdown(queue, {
      includeLinks: true,
    });
    expect(dailyMarkdown).toContain("# YurriTime 今日 AI 补证据清单");
    expect(dailyMarkdown).toContain("- 今日优先处理：2/2 条");
    expect(dailyMarkdown).toContain("确认等级：必须确认");
    expect(dailyMarkdown).toContain("补齐入口：/records?");

    const sprintMarkdown = formatAiPlanEvidenceGapSprintMarkdown(queue, {
      includeLinks: true,
    });
    expect(sprintMarkdown).toContain("# YurriTime 15 分钟 AI 补证据冲刺");
    expect(sprintMarkdown).toContain("- 预计用时：15 分钟");
    expect(sprintMarkdown).toContain("操作说明：先写明这条证据如何验证");
    expect(sprintMarkdown).toContain("最小完成标准：完成标准：必须确认");

    const confirmationMarkdown =
      formatAiPlanEvidenceGapConfirmationQuestionsMarkdown(queue, {
        includeLinks: true,
      });
    expect(confirmationMarkdown).toContain("# YurriTime AI 证据待确认问题包");
    expect(confirmationMarkdown).toContain("- 待确认条目：2/2 条");
    expect(confirmationMarkdown).toContain(
      "待确认问题：这条执行证据实际使用了哪种验证方式？"
    );
    expect(confirmationMarkdown).toContain("补齐入口：/records?");
  });

  it("orders equal-priority gaps by oldest first", () => {
    const queue = buildAiPlanEvidenceGapQueue([
      {
        id: 10,
        date: "2026-04-22",
        createdAt: "2026-04-22T08:00:00.000Z",
        title: "较新的缺产物证据",
        recordType: "ai-plan-evidence",
        value: 70,
        unit: "%",
        tags: ["ai"],
        notes: buildStructuredCustomRecordNotes(
          template,
          {
            verification_method: "人工验收",
            artifact_ref: "",
          },
          ""
        ),
      },
      {
        id: 11,
        date: "2026-04-21",
        createdAt: "2026-04-21T08:00:00.000Z",
        title: "较旧的缺产物证据",
        recordType: "ai-plan-evidence",
        value: 70,
        unit: "%",
        tags: ["ai"],
        notes: buildStructuredCustomRecordNotes(
          template,
          {
            verification_method: "人工验收",
            artifact_ref: "",
          },
          ""
        ),
      },
    ]);

    expect(queue.items.map(item => item.id)).toEqual([11, 10]);
    expect(queue.nextItem).toMatchObject({
      id: 11,
      priority: "artifact",
      priorityLabel: "优先补产物",
    });
  });

  it("filters queue items by gap-related queries while preserving all totals", () => {
    const records = [
      {
        id: 20,
        date: "2026-04-20",
        createdAt: "2026-04-20T08:00:00.000Z",
        title: "只缺验证方式",
        recordType: "ai-plan-evidence",
        value: 70,
        unit: "%",
        tags: ["ai"],
        notes: buildStructuredCustomRecordNotes(
          template,
          {
            verification_method: "",
            artifact_ref: "commit abc123",
          },
          ""
        ),
      },
      {
        id: 21,
        date: "2026-04-21",
        createdAt: "2026-04-21T08:00:00.000Z",
        title: "只缺证据产物",
        recordType: "ai-plan-evidence",
        value: 70,
        unit: "%",
        tags: ["ai"],
        notes: buildStructuredCustomRecordNotes(
          template,
          {
            verification_method: "人工验收",
            artifact_ref: "",
          },
          ""
        ),
      },
    ];

    expect(buildAiPlanEvidenceGapQueue(records, { query: "证据缺口" })).toEqual(
      expect.objectContaining({
        total: 2,
        allTotal: 2,
        isFiltered: false,
      })
    );

    const missingVerificationQueue = buildAiPlanEvidenceGapQueue(records, {
      query: "缺验证",
    });
    expect(missingVerificationQueue).toEqual(
      expect.objectContaining({
        total: 1,
        allTotal: 2,
        missingVerification: 1,
        missingArtifact: 0,
        isFiltered: true,
      })
    );
    expect(missingVerificationQueue.items.map(item => item.id)).toEqual([20]);
    expect(missingVerificationQueue.nextItem?.id).toBe(20);

    const missingArtifactQueue = buildAiPlanEvidenceGapQueue(records, {
      query: "缺产物",
    });
    expect(missingArtifactQueue).toEqual(
      expect.objectContaining({
        total: 1,
        allTotal: 2,
        missingVerification: 0,
        missingArtifact: 1,
        isFiltered: true,
      })
    );
    expect(missingArtifactQueue.items.map(item => item.id)).toEqual([21]);
    expect(missingArtifactQueue.nextItem?.id).toBe(21);
    expect(missingArtifactQueue.aiTriageHref).toBeTruthy();
    expect(
      new URL(
        missingArtifactQueue.aiTriageHref ?? "/",
        "https://example.test"
      ).searchParams.get("draftText")
    ).toContain("队列范围：当前筛选 1/2 条");

    expect(expandAiPlanEvidenceGapQuery("补证据")).toMatchObject({
      canonicalQuery: "证据缺口",
      isGeneric: true,
    });
    expect(buildAiPlanEvidenceGapQueue(records, { query: "补证据" })).toEqual(
      expect.objectContaining({
        total: 2,
        allTotal: 2,
        isFiltered: false,
      })
    );
    expect(
      buildAiPlanEvidenceGapQueue(records, { query: "验证缺失" }).items.map(
        item => item.id
      )
    ).toEqual([20]);
    expect(
      buildAiPlanEvidenceGapQueue(records, { query: "产物缺失" }).items.map(
        item => item.id
      )
    ).toEqual([21]);
    expect(
      buildAiPlanEvidenceGapQueue(records, {
        query: "今日清单",
        now: "2026-04-30T12:00:00.000Z",
      }).items.map(item => item.id)
    ).toEqual([21, 20]);
    expect(
      buildAiPlanEvidenceGapQueue(records, {
        query: "冲刺",
        now: "2026-04-30T12:00:00.000Z",
      }).items.map(item => item.id)
    ).toEqual([21, 20]);
    expect(
      buildAiPlanEvidenceGapQueue(records, {
        query: "超期",
        now: "2026-04-30T12:00:00.000Z",
      }).items.map(item => item.id)
    ).toEqual([21, 20]);
    expect(
      buildAiPlanEvidenceGapQueue(records, {
        query: "待确认",
        now: "2026-04-30T12:00:00.000Z",
      }).items.map(item => item.id)
    ).toEqual([21, 20]);
    expect(
      buildAiPlanEvidenceGapQueue(records, {
        query: "可直接补",
        now: "2026-04-20T12:00:00.000Z",
      }).items.map(item => item.id)
    ).toEqual([20]);
    const quickWinQueue = buildAiPlanEvidenceGapQueue(records, {
      query: "快赢补证据",
      now: "2026-04-20T12:00:00.000Z",
    });
    expect(quickWinQueue).toEqual(
      expect.objectContaining({
        total: 1,
        quickWinTotal: 1,
        quickWinMinutes: 5,
        directFillTotal: 1,
        isFiltered: true,
      })
    );
    expect(quickWinQueue.items.map(item => item.id)).toEqual([20]);
    expect(getAiPlanEvidenceGapQuickWinItems(quickWinQueue)).toHaveLength(1);
    expect(quickWinQueue.quickWinHref).toBeTruthy();

    const quickWinHref = new URL(
      quickWinQueue.quickWinHref ??
        buildAiPlanEvidenceGapQuickWinHref(quickWinQueue) ??
        "/",
      "https://example.test"
    );
    expect(quickWinHref.pathname).toBe("/ai");
    expect(quickWinHref.searchParams.get("draftText")).toContain(
      "低风险快赢补证据清单"
    );
    expect(quickWinHref.searchParams.get("draftText")).toContain(
      "快赢条目：1/1 条"
    );
    expect(quickWinHref.searchParams.get("draftText")).toContain(
      "只缺验证方式"
    );

    const quickWinMarkdown = formatAiPlanEvidenceGapQuickWinMarkdown(
      quickWinQueue,
      {
        includeLinks: true,
      }
    );
    expect(quickWinMarkdown).toContain("# YurriTime AI 证据快赢清单");
    expect(quickWinMarkdown).toContain("- 快赢条目：1/1 条");
    expect(quickWinMarkdown).toContain("补齐入口：/records?");
    expect(
      buildAiPlanEvidenceGapQueue(records, {
        query: "补齐配方",
      }).items.map(item => item.id)
    ).toEqual([21, 20]);
  });

  it("returns null fill hrefs for complete or non-evidence records", () => {
    expect(
      buildAiPlanEvidenceGapFillHref({
        id: 1,
        date: "2026-04-20",
        title: "普通记录",
        recordType: "note",
        value: null,
        unit: "",
        tags: [],
        notes: "",
      })
    ).toBeNull();

    expect(
      buildAiPlanEvidenceGapFillHref({
        id: 2,
        date: "2026-04-20",
        title: "完整证据",
        recordType: "ai-plan-evidence",
        value: null,
        unit: "%",
        tags: [],
        notes: buildStructuredCustomRecordNotes(
          template,
          {
            verification_method: "人工验收",
            artifact_ref: "commit abc123",
          },
          ""
        ),
      })
    ).toBeNull();
  });

  it("builds an AI assistant help href with the missing evidence context", () => {
    const href = new URL(
      buildAiPlanEvidenceGapAiHelpHref({
        id: 3,
        date: "2026-04-22",
        title: "双缺口证据",
        recordType: "ai-plan-evidence",
        value: 35,
        unit: "%",
        tags: ["ai"],
        notes: buildStructuredCustomRecordNotes(
          template,
          {
            verification_method: "",
            artifact_ref: "",
          },
          ""
        ),
      }) ?? "/",
      "https://example.test"
    );

    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("autoRun")).toBe("1");
    expect(href.searchParams.get("section")).toBe("ai-natural-language-draft");
    expect(href.searchParams.get("draftText")).toContain("双缺口证据");
    expect(href.searchParams.get("draftText")).toContain(
      "缺少字段：验证方式和证据产物"
    );
    expect(href.searchParams.get("draftText")).toContain("确认等级：必须确认");
    expect(href.searchParams.get("draftText")).toContain("验证配方：");
    expect(href.searchParams.get("draftText")).toContain("最小完成标准：");
    expect(href.searchParams.get("draftText")).toContain("不要凭空编造");

    expect(
      buildAiPlanEvidenceGapAiHelpHref({
        id: 4,
        date: "2026-04-22",
        title: "完整证据",
        recordType: "ai-plan-evidence",
        value: 100,
        unit: "%",
        tags: ["ai"],
        notes: buildStructuredCustomRecordNotes(
          template,
          {
            verification_method: "人工验收",
            artifact_ref: "commit abc123",
          },
          ""
        ),
      })
    ).toBeNull();
  });
});
