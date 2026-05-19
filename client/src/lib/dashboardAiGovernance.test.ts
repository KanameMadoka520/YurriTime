import { describe, expect, it } from "vitest";
import type { AiRunRecord } from "@shared/ai";
import {
  buildDashboardAiGovernanceActionQueueSummary,
  buildDashboardAiGovernanceReviewHref,
  buildDashboardAiGovernanceActionPlanRecordHref,
  buildDashboardAiGovernanceProviderHealthBaseline,
  buildDashboardAiGovernanceSnapshotTrend,
  buildDashboardAiGovernanceSnapshotRecordHref,
  buildDashboardAiGovernanceSummary,
  buildDashboardAiGovernanceProviderHealth,
  buildDashboardAiProviderHealthReviewHref,
  formatDashboardAiGovernanceCsv,
  formatDashboardAiGovernanceJson,
  formatDashboardAiGovernanceMarkdown,
  buildDashboardAiProviderHealthRecordHref,
  listDashboardAiGovernanceSnapshots,
} from "./dashboardAiGovernance";
import {
  getDefaultAiWorkspaceAssets,
  type AiWorkspaceAssets,
} from "./aiWorkspace";

const provider: AiRunRecord["provider"] = {
  providerType: "openai-responses",
  providerLabel: "OpenAI",
  baseUrl: "https://api.openai.com/v1",
  model: "gpt-4.1-mini",
  configFingerprint: "test",
};

function createRun(overrides: Partial<AiRunRecord>): AiRunRecord {
  return {
    id: "run_default",
    feature: "review",
    status: "completed",
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-01T09:10:00.000Z",
    confirmedAt: null,
    undoneAt: null,
    inputText: "复盘",
    summary: "复盘完成",
    warnings: [],
    followUpQuestions: [],
    artifacts: [],
    operations: [],
    appliedOperations: [],
    responseText: null,
    error: null,
    provider,
    ...overrides,
  };
}

function createAssets(): AiWorkspaceAssets {
  const assets = getDefaultAiWorkspaceAssets();
  return {
    ...assets,
    promptPresets: [
      {
        id: "prompt_1",
        title: "周复盘提示词",
        target: "review-focus",
        content: "复盘本周",
        createdAt: "2026-04-01T08:00:00.000Z",
        sourceFeature: "review",
      },
      {
        id: "prompt_2",
        title: "周复盘提示词",
        target: "review-focus",
        content: "复盘本周项目",
        createdAt: "2026-04-02T08:00:00.000Z",
        sourceFeature: "review",
      },
    ],
    memoryCards: [
      {
        id: "memory_1",
        title: "睡眠风险",
        summary: "连续两周睡眠波动。",
        content: "晚间训练后睡眠更差。",
        tags: [],
        sourceFeature: "review",
        sourceRunId: "run_review_1",
        sourceRecordId: null,
        createdAt: "2026-03-01T08:00:00.000Z",
        updatedAt: "2026-03-01T08:00:00.000Z",
        lastReviewedAt: null,
        reviewCount: 0,
        timelineEvents: [],
        pinned: true,
        archived: false,
      },
    ],
  };
}

describe("dashboardAiGovernance", () => {
  it("summarizes provider health by interface and model", () => {
    const health = buildDashboardAiGovernanceProviderHealth([
      createRun({
        id: "run_openai_failed",
        status: "failed",
        error: "供应商超时",
      }),
      createRun({
        id: "run_openai_warning",
        status: "completed",
        warnings: ["JSON 修复后可用"],
      }),
      createRun({
        id: "run_ollama_success",
        status: "completed",
        provider: {
          providerType: "ollama-chat",
          providerLabel: "Ollama",
          baseUrl: "http://localhost:11434",
          model: "qwen2.5",
          configFingerprint: "ollama",
        },
      }),
    ]);

    expect(health[0]).toMatchObject({
      label: "OpenAI",
      model: "gpt-4.1-mini",
      totalCount: 2,
      failedCount: 1,
      warningCount: 2,
      healthLevel: "watch",
      latestError: "JSON 修复后可用",
    });
    expect(health[1]).toMatchObject({
      label: "Ollama",
      healthLevel: "stable",
      successRate: 1,
    });
  });

  it("builds snapshot trend from saved governance custom records", () => {
    const snapshots = listDashboardAiGovernanceSnapshots([
      {
        id: 1,
        date: "2026-05-02",
        createdAt: "2026-05-02T08:00:00.000Z",
        title: "AI 治理快照 2026-05-02",
        recordType: "ai-governance-snapshot",
        value: 70,
        unit: "score",
        tags: ["ai", "governance", "watch"],
        notes: "",
      },
      {
        id: 2,
        date: "2026-05-03",
        createdAt: "2026-05-03T08:00:00.000Z",
        title: "AI 治理快照 2026-05-03",
        recordType: "ai-governance-snapshot",
        value: null,
        unit: "score",
        tags: ["ai", "governance", "stable"],
        notes: "AI 治理评分：82/100（运行稳定）",
      },
      {
        id: 3,
        date: "2026-05-04",
        createdAt: "2026-05-04T08:00:00.000Z",
        title: "普通记录",
        recordType: "journal",
        value: 99,
        unit: "score",
        tags: [],
        notes: "",
      },
    ]);
    const trend = buildDashboardAiGovernanceSnapshotTrend(
      snapshots.map(snapshot => ({
        id: snapshot.id,
        date: snapshot.date,
        createdAt: new Date(snapshot.timestamp).toISOString(),
        title: snapshot.title,
        recordType: "ai-governance-snapshot",
        value: snapshot.score,
        unit: "score",
        tags: snapshot.level ? [snapshot.level] : [],
        notes: "",
      }))
    );

    expect(snapshots.map(snapshot => snapshot.id)).toEqual([2, 1]);
    expect(snapshots[0]).toMatchObject({
      score: 82,
      level: "stable",
      href: "/records?recordId=2",
    });
    expect(trend.latest?.score).toBe(82);
    expect(trend.previous?.score).toBe(70);
    expect(trend.averageScore).toBe(76);
    expect(trend.scoreDelta).toBe(12);
    expect(trend.direction).toBe("up");
  });

  it("builds a governance summary from runs, approval risks and assets", () => {
    const summary = buildDashboardAiGovernanceSummary({
      runs: [
        createRun({
          id: "run_failed",
          status: "failed",
          error: "模型 JSON 解析失败",
        }),
        createRun({
          id: "run_failed_2",
          status: "failed",
          error: "供应商超时",
          updatedAt: "2026-05-01T09:20:00.000Z",
        }),
        createRun({
          id: "run_high_risk_preview",
          feature: "workflow",
          status: "preview_ready",
          updatedAt: "2026-05-01T08:00:00.000Z",
          warnings: ["会批量新增记录", "请确认日期范围"],
          followUpQuestions: ["是否覆盖已有计划？"],
          operations: [
            {
              kind: "addScheduleBlock",
              data: {
                title: "复盘",
                category: "project",
                dayOfWeek: 1,
                startHour: 9,
                startMinute: 0,
                endHour: 10,
                endMinute: 0,
              },
            },
            {
              kind: "setDailyGoal",
              data: {
                date: "2026-05-01",
                targetProblems: 3,
              },
            },
          ],
        }),
      ],
      workspaceAssets: createAssets(),
      providerRoutingPreferences: {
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
      providerRoutingProfiles: [
        {
          id: "local",
          baseUrl: "http://127.0.0.1:11434/v1",
          providerLabel: "Local",
          model: "qwen2.5:14b-instruct",
        },
        {
          id: "cloud",
          baseUrl: "https://api.openai.com/v1",
          providerLabel: "Cloud",
          model: "gpt-4o-mini",
        },
      ],
      planEvidenceGapQueue: {
        total: 4,
        highRiskTotal: 2,
        staleTotal: 1,
        overdueTotal: 1,
        debtScore: 70,
        debtLevel: "high",
        debtLabel: "高债务",
        aiTriageHref: "/search?q=%E8%AF%81%E6%8D%AE%E7%BC%BA%E5%8F%A3",
        dailyWorklistHref: "/ai?draftText=%E4%BB%8A%E6%97%A5%E6%B8%85%E5%8D%95",
        sprintHref: "/ai?draftText=15%E5%88%86%E9%92%9F%E5%86%B2%E5%88%BA",
        quickWinHref: "/ai?draftText=%E5%BF%AB%E9%80%9F%E8%A1%A5%E8%AF%81%E6%8D%AE",
        confirmationQuestionsHref:
          "/ai?draftText=%E5%BE%85%E7%A1%AE%E8%AE%A4%E6%B8%85%E5%8D%95",
        nextItem: {
          title: "补齐自动化验收证据",
          rankReason: "高风险：缺少验证方式和证据产物",
          fillHref: "/records?templateId=starter_ai_plan_evidence",
          nextActionLabel: "补验证和产物",
          effortLabel: "15分钟冲刺",
          confirmationLabel: "必须确认",
          supportBadges: ["缺验证", "缺产物"],
        },
      },
      governanceSnapshotRecords: [
        {
          id: 10,
          date: "2026-05-03",
          createdAt: "2026-05-03T08:00:00.000Z",
          title: "AI 治理快照 2026-05-03",
          recordType: "ai-governance-snapshot",
          value: 55,
          unit: "score",
          tags: ["ai", "governance", "watch"],
          notes: "",
        },
      ],
      generatedAt: "2026-05-04T08:00:00.000Z",
      now: "2026-05-04T08:00:00.000Z",
    });

    expect(summary.level).toBe("critical");
    expect(summary.failedRuns).toBe(2);
    expect(summary.pendingApprovals).toBe(1);
    expect(summary.highRiskApprovals).toBe(1);
    expect(summary.staleApprovals).toBe(1);
    expect(summary.duplicateAssetGroups).toBe(1);
    expect(summary.staleMemoryCards).toBe(1);
    expect(summary.untaggedMemoryCards).toBe(1);
    expect(summary.planEvidenceDebtScore).toBe(70);
    expect(summary.planEvidenceDebt).toMatchObject({
      quickWinHref: expect.stringContaining("/ai?"),
      sprintHref: expect.stringContaining("/ai?"),
      nextItem: expect.objectContaining({
        title: "补齐自动化验收证据",
        nextActionLabel: "补验证和产物",
      }),
    });
    expect(summary.workspaceAssetRepairPack).toMatchObject({
      inventoryReviewHref: expect.stringContaining("/ai?"),
      duplicateGroups: [
        expect.objectContaining({
          label: "提示词",
          title: "周复盘提示词",
          count: 2,
        }),
      ],
      staleMemoryCards: [
        expect.objectContaining({
          title: "睡眠风险",
        }),
      ],
      untaggedMemoryCards: [
        expect.objectContaining({
          title: "睡眠风险",
        }),
      ],
    });
    expect(summary.snapshotTrend.latest?.score).toBe(55);
    expect(summary.providerHealth[0]).toMatchObject({
      label: "OpenAI",
      healthLevel: "critical",
      failedCount: 2,
    });
    expect(summary.providerHealthBaseline).toBeNull();
    expect(summary.providerRoutingDiagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          scope: "records",
          isUnassigned: true,
          suggestedProfileLabel: "Local",
        }),
        expect.objectContaining({
          scope: "review",
          hasHighFailureRatio: true,
          suggestedProfileLabel: "Local",
        }),
      ])
    );
    expect(summary.actionQueue.map(item => item.id)).toEqual(
      expect.arrayContaining([
        "action-approvals-high-risk",
        "action-failed-runs",
        "action-routing-patch",
        "action-plan-evidence-next",
        "action-workspace-assets",
      ])
    );
    expect(summary.issueQueue.map(item => item.source)).toEqual(
      expect.arrayContaining(["provider", "approval", "run", "asset", "memory"])
    );
    expect(summary.issueQueue[0]).toMatchObject({
      source: "provider",
      severity: "critical",
    });
    expect(summary.recommendations.map(item => item.id)).toContain(
      "high-risk-approvals"
    );
    expect(summary.recommendations.map(item => item.id)).toContain(
      "plan-evidence-debt"
    );
  });

  it("builds provider health deltas against the latest saved baseline report", () => {
    const baseline = buildDashboardAiGovernanceProviderHealthBaseline({
      providerHealth: [
        {
          key: "openai-responses::OpenAI::gpt-4.1-mini",
          label: "OpenAI",
          providerType: "openai-responses",
          model: "gpt-4.1-mini",
          totalCount: 5,
          successCount: 2,
          failedCount: 2,
          previewReadyCount: 1,
          warningCount: 2,
          successRate: 0.4,
          healthLevel: "critical",
          latestError: "供应商超时",
          latestUpdatedAt: "2026-05-04T08:00:00.000Z",
        },
      ],
      records: [
        {
          id: 90,
          date: "2026-05-03",
          createdAt: "2026-05-03T08:00:00.000Z",
          title: "AI Provider 健康报告 2026-05-03",
          recordType: "ai-provider-health-report",
          value: 1,
          unit: "providers",
          tags: ["ai", "provider", "watch"],
          notes:
            "Provider 健康：\n1. OpenAI / gpt-4.1-mini：需观察\n   - 总运行：5；成功率：60%；失败：2；警告：1；待审批：1",
        },
      ],
    });

    expect(baseline?.baselineRecord).toMatchObject({
      id: 90,
      title: "AI Provider 健康报告 2026-05-03",
    });
    expect(baseline?.changedCount).toBe(1);
    expect(baseline?.regressionCount).toBe(1);
    expect(baseline?.improvementCount).toBe(0);
    expect(baseline?.items[0]).toMatchObject({
      baselineLevel: "watch",
      currentLevel: "critical",
      successRateDelta: -20,
      failedCountDelta: 0,
      warningCountDelta: 1,
      previewReadyCountDelta: 0,
      direction: "down",
    });
  });

  it("folds pending learning governance actions into dashboard governance queues", () => {
    const summary = buildDashboardAiGovernanceSummary({
      runs: [],
      workspaceAssets: getDefaultAiWorkspaceAssets(),
      learningCenterState: {
        latestDraftId: "draft_1",
        drafts: [
          {
            id: "draft_1",
            title: "恢复型学习计划",
            objective: "稳定节奏",
            summary: "先恢复睡眠，再重建上午深度工作。",
            horizon: "week",
            reviewWindow: "week",
            window: {
              startDate: "2026-05-04",
              endDate: "2026-05-10",
              timezone: "Etc/UTC",
            },
            assumptions: [],
            successMetrics: [],
            steps: [
              {
                id: "step_1",
                title: "上午算法训练",
                objective: "恢复上午深度工作",
                mode: "practice",
                plannedDate: "2026-05-05",
                plannedMinutes: 90,
                successSignal: "完成 2 题",
                dependencies: [],
                evidenceRecordTypes: ["problem"],
                notes: "",
              },
            ],
            state: "approved",
            revision: 1,
            idempotencyKey: "learning-generate-1",
            source: "ai",
            sourceDraftId: null,
            review: {
              summary: "夜间效率波动偏大。",
              wins: [],
              gaps: [],
              signals: [],
            },
            riskIds: [],
            memoryAssetIds: [],
            automationRecommendationIds: [],
            governanceActionIds: ["gov_draft", "gov_risk", "gov_automation"],
            agentEnvelopeIds: ["agent_failed_1"],
            approvedAt: "2026-05-04T08:00:00.000Z",
            executedAt: null,
            rejectedAt: null,
            undoneAt: null,
            createdAt: "2026-05-04T08:00:00.000Z",
            updatedAt: "2026-05-04T08:00:01.000Z",
          },
        ],
        risks: [],
        memoryAssets: [],
        automationRecommendations: [],
        governanceActions: [
          {
            id: "gov_draft",
            type: "approve-draft",
            status: "pending",
            resourceType: "draft",
            resourceId: "draft_1",
            draftId: "draft_1",
            planId: null,
            title: "审批学习计划草稿",
            summary: "草稿已通过结构化校验。",
            requiresApproval: true,
            createdAt: "2026-05-04T08:00:00.000Z",
            updatedAt: "2026-05-04T08:00:00.000Z",
            approvedAt: null,
            executedAt: null,
            undoneAt: null,
          },
          {
            id: "gov_risk",
            type: "review-risk",
            status: "pending",
            resourceType: "risk",
            resourceId: "risk_1",
            draftId: "draft_1",
            planId: null,
            title: "高风险复核",
            summary: "确认风险缓解措施。",
            requiresApproval: false,
            createdAt: "2026-05-04T08:00:00.000Z",
            updatedAt: "2026-05-04T08:00:00.000Z",
            approvedAt: null,
            executedAt: null,
            undoneAt: null,
          },
          {
            id: "gov_automation",
            type: "review-automation",
            status: "pending",
            resourceType: "automation",
            resourceId: "rec_1",
            draftId: "draft_1",
            planId: "plan_1",
            title: "审查自动化建议",
            summary: "确认是否写入 automation rules。",
            requiresApproval: false,
            createdAt: "2026-05-04T08:00:00.000Z",
            updatedAt: "2026-05-04T08:00:00.000Z",
            approvedAt: null,
            executedAt: null,
            undoneAt: null,
          },
        ],
        agentEnvelopes: [
          {
            id: "agent_failed_1",
            traceId: "trace_1",
            workflowId: "workflow_1",
            agent: {
              id: "learning-risk-assessor",
              role: "risk-assessor",
              responsibility: "风险识别",
              inputSchema: "learningRiskAgentInputV1",
              outputSchema: "learningRiskAgentOutputV1",
              errorSchema: "learningAgentErrorV1",
              validationRuleIds: [],
              logFields: [],
            },
            action: "assess-risk",
            status: "failed",
            inputSchema: "learningRiskAgentInputV1",
            inputPayload: {},
            outputSchema: null,
            outputPayload: null,
            validation: {
              passed: false,
              issues: [],
            },
            error: {
              code: "learning-agent-failed",
              message: "validation failed",
              retryable: false,
              details: null,
            },
            log: {
              idempotencyKey: "learning-generate-1",
              routeScope: "alerts",
              startedAt: "2026-05-04T08:00:00.000Z",
              completedAt: "2026-05-04T08:00:01.000Z",
              durationMs: 1000,
              provider: null,
            },
            createdAt: "2026-05-04T08:00:00.000Z",
          },
        ],
        auditLog: [
          {
            id: "audit_1",
            type: "draft-created",
            actor: "system",
            entityType: "draft",
            entityId: "draft_1",
            idempotencyKey: "learning-generate-1",
            summary: "已生成学习计划草稿",
            snapshot: { stepCount: 1 },
            createdAt: "2026-05-04T08:00:01.000Z",
            undoneAt: null,
          },
        ],
        receipts: [
          {
            idempotencyKey: "learning-generate-1",
            action: "generate-draft",
            resourceType: "draft",
            resourceId: "draft_1",
            responseSnapshot: { draft: { id: "draft_1" } },
            createdAt: "2026-05-04T08:00:01.000Z",
          },
        ],
      },
      generatedAt: "2026-05-04T08:00:00.000Z",
      now: "2026-05-04T08:00:00.000Z",
    });

    expect(summary.actionQueue.map(item => item.id)).toEqual(
      expect.arrayContaining([
        "action-learning-draft-approvals",
        "action-learning-risk-reviews",
        "action-learning-automation-reviews",
      ])
    );
    expect(
      summary.actionQueue.find(
        item => item.id === "action-learning-risk-reviews"
      )?.href
    ).toContain("section=ai-learning-plan-center");
    expect(
      summary.actionQueue.find(
        item => item.id === "action-learning-risk-reviews"
      )?.href
    ).toContain("learningGovernanceActionId=gov_risk");
    expect(summary.actionQueue.map(item => item.id)).toEqual(
      expect.arrayContaining(["action-learning-agent-failures"])
    );
    expect(
      summary.actionQueue.find(
        item => item.id === "action-learning-agent-failures"
      )?.href
    ).toContain("learningAgentEnvelopeId=agent_failed_1");
    expect(summary.issueQueue.map(item => item.id)).toEqual(
      expect.arrayContaining([
        "issue-learning-draft-approvals",
        "issue-learning-risk-reviews",
        "issue-learning-automation-reviews",
      ])
    );
    expect(summary.recommendations.map(item => item.id)).toContain(
      "learning-governance-pending"
    );
    expect(summary.recommendations.map(item => item.id)).toEqual(
      expect.arrayContaining([
        "failed-learning-agent-envelopes",
        "latest-learning-draft",
        "latest-learning-audit",
        "latest-learning-receipt",
      ])
    );
    expect(
      summary.recommendations.find(item => item.id === "latest-learning-draft")
        ?.href
    ).toContain("learningDraftId=draft_1");
    expect(
      summary.recommendations.find(item => item.id === "latest-learning-audit")
        ?.href
    ).toContain("learningAuditEventId=audit_1");
    expect(
      summary.recommendations.find(item => item.id === "latest-learning-receipt")
        ?.href
    ).toContain("learningReceiptKey=learning-generate-1");
    expect(summary.learningObservability.latestDraft?.href).toContain(
      "learningView=drafts"
    );
    expect(summary.learningObservability.latestDraft?.href).toContain(
      "learningDraftId=draft_1"
    );
    expect(summary.learningObservability.latestAuditEvent?.href).toContain(
      "learningAuditEventId=audit_1"
    );
    expect(
      summary.learningObservability.firstPendingGovernanceAction?.href
    ).toContain("learningGovernanceActionId=gov_draft");
    expect(
      summary.learningObservability.firstFailedAgentEnvelope?.href
    ).toContain("learningAgentEnvelopeId=agent_failed_1");
    expect(summary.criticalIssueCount).toBe(1);
  });

  it("treats learning observability-only data as real governance data", () => {
    const summary = buildDashboardAiGovernanceSummary({
      runs: [],
      workspaceAssets: getDefaultAiWorkspaceAssets(),
      learningCenterState: {
        latestDraftId: "draft_1",
        drafts: [
          {
            id: "draft_1",
            title: "恢复型学习计划",
            objective: "稳定节奏",
            summary: "先恢复睡眠，再重建上午深度工作。",
            horizon: "week",
            reviewWindow: "week",
            window: {
              startDate: "2026-05-04",
              endDate: "2026-05-10",
              timezone: "Etc/UTC",
            },
            assumptions: [],
            successMetrics: [],
            steps: [
              {
                id: "step_1",
                title: "上午算法训练",
                objective: "恢复上午深度工作",
                mode: "practice",
                plannedDate: "2026-05-05",
                plannedMinutes: 90,
                successSignal: "完成 2 题",
                dependencies: [],
                evidenceRecordTypes: ["problem"],
                notes: "",
              },
            ],
            state: "approved",
            revision: 1,
            idempotencyKey: "learning-generate-1",
            source: "ai",
            sourceDraftId: null,
            review: {
              summary: "夜间效率波动偏大。",
              wins: [],
              gaps: [],
              signals: [],
            },
            riskIds: [],
            memoryAssetIds: [],
            automationRecommendationIds: [],
            governanceActionIds: [],
            agentEnvelopeIds: [],
            approvedAt: "2026-05-04T08:00:00.000Z",
            executedAt: null,
            rejectedAt: null,
            undoneAt: null,
            createdAt: "2026-05-04T08:00:00.000Z",
            updatedAt: "2026-05-04T08:00:01.000Z",
          },
        ],
        risks: [],
        memoryAssets: [],
        automationRecommendations: [],
        governanceActions: [],
        agentEnvelopes: [],
        auditLog: [
          {
            id: "audit_1",
            type: "draft-created",
            actor: "system",
            entityType: "draft",
            entityId: "draft_1",
            idempotencyKey: "learning-generate-1",
            summary: "已生成学习计划草稿",
            snapshot: { stepCount: 1 },
            createdAt: "2026-05-04T08:00:01.000Z",
            undoneAt: null,
          },
        ],
        receipts: [
          {
            idempotencyKey: "learning-generate-1",
            action: "generate-draft",
            resourceType: "draft",
            resourceId: "draft_1",
            responseSnapshot: { draft: { id: "draft_1" } },
            createdAt: "2026-05-04T08:00:01.000Z",
          },
        ],
      },
      generatedAt: "2026-05-04T08:00:00.000Z",
      now: "2026-05-04T08:00:00.000Z",
    });

    expect(summary.level).toBe("stable");
    expect(summary.score).toBe(100);
    expect(summary.recommendations.map(item => item.id)).toContain(
      "latest-learning-draft"
    );
    expect(summary.recommendations.map(item => item.id)).not.toContain(
      "bootstrap-ai-governance"
    );
  });

  it("prefers most recent learning observability items instead of raw array order", () => {
    const summary = buildDashboardAiGovernanceSummary({
      runs: [],
      workspaceAssets: getDefaultAiWorkspaceAssets(),
      learningCenterState: {
        latestDraftId: null,
        drafts: [
          {
            id: "draft_old",
            title: "旧学习计划",
            objective: "旧目标",
            summary: "较旧草稿",
            horizon: "week",
            reviewWindow: "week",
            window: {
              startDate: "2026-05-01",
              endDate: "2026-05-07",
              timezone: "Etc/UTC",
            },
            assumptions: [],
            successMetrics: [],
            steps: [
              {
                id: "step_old",
                title: "旧步骤",
                objective: "旧步骤目标",
                mode: "practice",
                plannedDate: "2026-05-01",
                plannedMinutes: 60,
                successSignal: "完成 1 题",
                dependencies: [],
                evidenceRecordTypes: ["problem"],
                notes: "",
              },
            ],
            state: "draft",
            revision: 1,
            idempotencyKey: "old",
            source: "ai",
            sourceDraftId: null,
            review: {
              summary: "旧复盘",
              wins: [],
              gaps: [],
              signals: [],
            },
            riskIds: [],
            memoryAssetIds: [],
            automationRecommendationIds: [],
            governanceActionIds: [],
            agentEnvelopeIds: [],
            approvedAt: null,
            executedAt: null,
            rejectedAt: null,
            undoneAt: null,
            createdAt: "2026-05-01T08:00:00.000Z",
            updatedAt: "2026-05-01T08:00:00.000Z",
          },
          {
            id: "draft_new",
            title: "新学习计划",
            objective: "新目标",
            summary: "较新草稿",
            horizon: "week",
            reviewWindow: "week",
            window: {
              startDate: "2026-05-04",
              endDate: "2026-05-10",
              timezone: "Etc/UTC",
            },
            assumptions: [],
            successMetrics: [],
            steps: [
              {
                id: "step_new",
                title: "新步骤",
                objective: "新步骤目标",
                mode: "practice",
                plannedDate: "2026-05-04",
                plannedMinutes: 90,
                successSignal: "完成 2 题",
                dependencies: [],
                evidenceRecordTypes: ["problem"],
                notes: "",
              },
            ],
            state: "approved",
            revision: 2,
            idempotencyKey: "new",
            source: "ai",
            sourceDraftId: null,
            review: {
              summary: "新复盘",
              wins: [],
              gaps: [],
              signals: [],
            },
            riskIds: [],
            memoryAssetIds: [],
            automationRecommendationIds: [],
            governanceActionIds: [],
            agentEnvelopeIds: [],
            approvedAt: "2026-05-04T09:00:00.000Z",
            executedAt: null,
            rejectedAt: null,
            undoneAt: null,
            createdAt: "2026-05-04T08:00:00.000Z",
            updatedAt: "2026-05-04T09:00:00.000Z",
          },
        ],
        risks: [],
        memoryAssets: [],
        automationRecommendations: [],
        governanceActions: [
          {
            id: "gov_old",
            type: "review-risk",
            status: "pending",
            resourceType: "risk",
            resourceId: "risk_old",
            draftId: "draft_old",
            planId: null,
            title: "旧治理动作",
            summary: "较旧治理动作",
            requiresApproval: true,
            createdAt: "2026-05-01T08:00:00.000Z",
            updatedAt: "2026-05-01T08:00:00.000Z",
            approvedAt: null,
            executedAt: null,
            undoneAt: null,
          },
          {
            id: "gov_new",
            type: "review-risk",
            status: "pending",
            resourceType: "risk",
            resourceId: "risk_new",
            draftId: "draft_new",
            planId: null,
            title: "新治理动作",
            summary: "较新治理动作",
            requiresApproval: true,
            createdAt: "2026-05-04T08:00:00.000Z",
            updatedAt: "2026-05-04T09:00:00.000Z",
            approvedAt: null,
            executedAt: null,
            undoneAt: null,
          },
        ],
        agentEnvelopes: [
          {
            id: "agent_old",
            traceId: "trace_old",
            workflowId: "workflow_old",
            agent: {
              id: "learning-risk-assessor",
              role: "risk-assessor",
              responsibility: "风险识别",
              inputSchema: "learningRiskAgentInputV1",
              outputSchema: "learningRiskAgentOutputV1",
              errorSchema: "learningAgentErrorV1",
              validationRuleIds: [],
              logFields: [],
            },
            action: "assess-risk",
            status: "failed",
            inputSchema: "learningRiskAgentInputV1",
            inputPayload: {},
            outputSchema: null,
            outputPayload: null,
            validation: { passed: false, issues: [] },
            error: {
              code: "learning-agent-failed",
              message: "old failed",
              retryable: false,
              details: null,
            },
            log: {
              idempotencyKey: "old",
              routeScope: "alerts",
              startedAt: "2026-05-01T08:00:00.000Z",
              completedAt: "2026-05-01T08:00:01.000Z",
              durationMs: 1000,
              provider: null,
            },
            createdAt: "2026-05-01T08:00:00.000Z",
          },
          {
            id: "agent_new",
            traceId: "trace_new",
            workflowId: "workflow_new",
            agent: {
              id: "learning-memory-curator",
              role: "memory-curator",
              responsibility: "记忆沉淀",
              inputSchema: "learningMemoryAgentInputV1",
              outputSchema: "learningMemoryAgentOutputV1",
              errorSchema: "learningAgentErrorV1",
              validationRuleIds: [],
              logFields: [],
            },
            action: "curate-memory",
            status: "failed",
            inputSchema: "learningMemoryAgentInputV1",
            inputPayload: {},
            outputSchema: null,
            outputPayload: null,
            validation: { passed: false, issues: [] },
            error: {
              code: "learning-agent-failed",
              message: "new failed",
              retryable: false,
              details: null,
            },
            log: {
              idempotencyKey: "new",
              routeScope: "memory",
              startedAt: "2026-05-04T08:00:00.000Z",
              completedAt: "2026-05-04T08:00:01.000Z",
              durationMs: 1000,
              provider: null,
            },
            createdAt: "2026-05-04T08:00:00.000Z",
          },
        ],
        auditLog: [
          {
            id: "audit_old",
            type: "draft-created",
            actor: "system",
            entityType: "draft",
            entityId: "draft_old",
            idempotencyKey: "old",
            summary: "较旧审计",
            snapshot: null,
            createdAt: "2026-05-01T08:00:01.000Z",
            undoneAt: null,
          },
          {
            id: "audit_new",
            type: "draft-approved",
            actor: "system",
            entityType: "draft",
            entityId: "draft_new",
            idempotencyKey: "new",
            summary: "较新审计",
            snapshot: null,
            createdAt: "2026-05-04T08:00:01.000Z",
            undoneAt: null,
          },
        ],
        receipts: [
          {
            idempotencyKey: "receipt_old",
            action: "generate-draft",
            resourceType: "draft",
            resourceId: "draft_old",
            responseSnapshot: { draft: { id: "draft_old" } },
            createdAt: "2026-05-01T08:00:01.000Z",
          },
          {
            idempotencyKey: "receipt_new",
            action: "approve-draft",
            resourceType: "draft",
            resourceId: "draft_new",
            responseSnapshot: { draft: { id: "draft_new" } },
            createdAt: "2026-05-04T08:00:01.000Z",
          },
        ],
      },
      generatedAt: "2026-05-04T08:00:00.000Z",
      now: "2026-05-04T08:00:00.000Z",
    });

    expect(summary.learningObservability.latestDraft?.id).toBe("draft_new");
    expect(summary.learningObservability.latestAuditEvent?.id).toBe("audit_new");
    expect(summary.learningObservability.latestReceipt?.key).toBe("receipt_new");
    expect(summary.learningObservability.firstPendingGovernanceAction?.id).toBe(
      "gov_new"
    );
    expect(summary.learningObservability.firstFailedAgentEnvelope?.id).toBe(
      "agent_new"
    );
  });

  it("formats exports and builds an approval-first AI governance href", () => {
    const summary = buildDashboardAiGovernanceSummary({
      runs: [
        createRun({
          id: "run_failed",
          status: "failed",
          error: "供应商超时",
        }),
      ],
      workspaceAssets: createAssets(),
      providerRoutingPreferences: {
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
      providerRoutingProfiles: [
        {
          id: "local",
          baseUrl: "http://127.0.0.1:11434/v1",
          providerLabel: "Local",
          model: "qwen2.5:14b-instruct",
        },
        {
          id: "cloud",
          baseUrl: "https://api.openai.com/v1",
          providerLabel: "Cloud",
          model: "gpt-4o-mini",
        },
      ],
      governanceSnapshotRecords: [
        {
          id: 90,
          date: "2026-05-03",
          createdAt: "2026-05-03T08:00:00.000Z",
          title: "AI Provider 健康报告 2026-05-03",
          recordType: "ai-provider-health-report",
          value: 1,
          unit: "providers",
          tags: ["ai", "provider", "watch"],
          notes:
            "Provider 健康：\n1. OpenAI / gpt-4.1-mini：需观察\n   - 总运行：5；成功率：60%；失败：2；警告：1；待审批：1",
        },
      ],
      generatedAt: "2026-05-04T08:00:00.000Z",
      now: "2026-05-04T08:00:00.000Z",
      planEvidenceGapQueue: {
        total: 3,
        highRiskTotal: 1,
        staleTotal: 1,
        overdueTotal: 1,
        debtScore: 48,
        debtLevel: "medium",
        debtLabel: "中等证据债务",
        aiTriageHref: "/ai?draftText=triage",
        dailyWorklistHref: "/ai?draftText=daily",
        sprintHref: "/ai?draftText=sprint",
        quickWinHref: "/ai?draftText=quick",
        confirmationQuestionsHref: "/ai?draftText=confirm",
        nextItem: {
          title: "补齐自动化验收证据",
          rankReason: "高风险：缺少验证方式和证据产物",
          fillHref: "/records?templateId=starter_ai_plan_evidence",
          nextActionLabel: "补验证和产物",
          effortLabel: "15分钟冲刺",
          confirmationLabel: "必须确认",
          supportBadges: ["缺验证", "缺产物"],
        },
      },
    });
    const actionQueueSummary = buildDashboardAiGovernanceActionQueueSummary(
      summary.actionQueue
    );
    const contextualVisibleActions =
      summary.actionQueue.length > 2
        ? summary.actionQueue.slice(0, summary.actionQueue.length - 2)
        : summary.actionQueue.slice(0, 1);
    const contextualDismissedActions =
      summary.actionQueue.length > 1
        ? [summary.actionQueue[summary.actionQueue.length - 2]!]
        : [];
    const contextualCompletedActions =
      summary.actionQueue.length > 0
        ? [summary.actionQueue[summary.actionQueue.length - 1]!]
        : [];
    const contextualSummary = {
      ...summary,
      actionQueue: contextualVisibleActions,
    };
    const contextualActionState = {
      visibleActions: contextualSummary.actionQueue,
      dismissedActions: contextualDismissedActions,
      completedActions: contextualCompletedActions,
    };
    const markdown = formatDashboardAiGovernanceMarkdown(summary);
    const csv = formatDashboardAiGovernanceCsv(summary);
    const json = JSON.parse(formatDashboardAiGovernanceJson(summary)) as {
      type: string;
      version: number;
      summary: { score: number; failedRuns: number };
    };
    const contextualMarkdown = formatDashboardAiGovernanceMarkdown(
      contextualSummary,
      contextualActionState
    );
    const contextualCsv = formatDashboardAiGovernanceCsv(
      contextualSummary,
      contextualActionState
    );
    const contextualJson = JSON.parse(
      formatDashboardAiGovernanceJson(contextualSummary, contextualActionState)
    ) as {
      actionState: {
        visibleActions: Array<{ id: string }>;
        dismissedActions: Array<{ id: string }>;
        completedActions: Array<{ id: string }>;
      };
    };
    const href = new URL(
      buildDashboardAiGovernanceReviewHref(summary),
      "https://example.test"
    );
    const contextualHref = new URL(
      buildDashboardAiGovernanceReviewHref(
        contextualSummary,
        contextualActionState
      ),
      "https://example.test"
    );
    const recordHref = new URL(
      buildDashboardAiGovernanceSnapshotRecordHref(summary),
      "https://example.test"
    );
    const actionPlanHref = new URL(
      buildDashboardAiGovernanceActionPlanRecordHref(summary),
      "https://example.test"
    );
    const contextualActionPlanHref = new URL(
      buildDashboardAiGovernanceActionPlanRecordHref(
        contextualSummary,
        contextualActionState
      ),
      "https://example.test"
    );
    const providerHealthHref = new URL(
      buildDashboardAiProviderHealthRecordHref(summary),
      "https://example.test"
    );
    const providerReviewHref = new URL(
      buildDashboardAiProviderHealthReviewHref(summary),
      "https://example.test"
    );

    expect(markdown).toContain("# YurriTime Dashboard AI 治理概览");
    expect(markdown).toContain("失败运行：1");
    expect(markdown).toContain("Provider 健康");
    expect(markdown).toContain("Provider 基线对比");
    expect(markdown).toContain("Provider 路由诊断");
    expect(markdown).toContain("学习审计事件：0");
    expect(markdown).toContain("学习失败 Agent：0");
    expect(markdown).toContain("学习幂等回执：0");
    expect(markdown).toContain("AI 资产修复包");
    expect(markdown).toContain("治理行动队列");
    expect(markdown).toContain("执行摘要");
    expect(markdown).toContain(
      `人工确认 ${actionQueueSummary.manualReviewCount}`
    );
    expect(markdown).toContain("重名资产：提示词 · 周复盘提示词 × 2");
    expect(markdown).toContain("下一条：补齐自动化验收证据");
    expect(markdown).toContain("缺口标签：缺验证 / 缺产物");
    expect(markdown).toContain("处置队列");
    expect(contextualMarkdown).toContain("已暂隐行动");
    expect(contextualMarkdown).toContain("已处理行动");
    expect(contextualMarkdown).toContain("整理 AI 工作区资产");
    expect(csv.split("\n")[0]).toBe("metric,value");
    expect(csv).toContain("failedRuns,1");
    expect(csv).toContain(`issueQueueCount,${summary.issueQueue.length}`);
    expect(csv).toContain(`actionQueueCount,${summary.actionQueue.length}`);
    expect(csv).toContain(
      `actionQueueManualReviewCount,${actionQueueSummary.manualReviewCount}`
    );
    expect(csv).toContain(
      `actionQueueQuickCount,${actionQueueSummary.quickCount}`
    );
    expect(csv).toContain("providerCount,1");
    expect(csv).toContain("learningAuditEventCount,0");
    expect(csv).toContain("learningFailedAgentEnvelopeCount,0");
    expect(csv).toContain("learningReceiptCount,0");
    expect(csv).toContain("workspaceAssetRepairInventoryReviewHref");
    expect(csv).toContain("providerRoutingDiagnosticCount");
    expect(csv).toContain("planEvidenceDebtQuickWinHref");
    expect(csv).toContain("providerBaselineChangedCount");
    expect(contextualCsv).toContain(
      `dismissedActionQueueCount,${contextualDismissedActions.length}`
    );
    expect(contextualCsv).toContain(
      `completedActionQueueCount,${contextualCompletedActions.length}`
    );
    expect(contextualCsv).toContain(
      `dismissedAction:${contextualDismissedActions[0]?.id ?? ""}`
    );
    expect(json).toMatchObject({
      type: "yurritime-dashboard-ai-governance-summary",
      version: 1,
      summary: {
        score: summary.score,
        failedRuns: 1,
      },
    });
    expect(contextualJson.actionState.visibleActions).toHaveLength(
      contextualVisibleActions.length
    );
    expect(contextualJson.actionState.dismissedActions).toHaveLength(
      contextualDismissedActions.length
    );
    expect(contextualJson.actionState.completedActions).toHaveLength(
      contextualCompletedActions.length
    );
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("action")).toBe("inbox-preview");
    expect(href.searchParams.get("autoRun")).toBe("1");
    expect(href.searchParams.get("draftText")).toContain("治理评分");
    expect(href.searchParams.get("draftText")).toContain("失败：1");
    expect(href.searchParams.get("draftText")).toContain("当前治理行动队列");
    expect(href.searchParams.get("draftText")).toContain("治理行动执行摘要");
    expect(href.searchParams.get("draftText")).toContain(
      String(summary.actionQueue[0]?.title ?? "")
    );
    expect(contextualHref.searchParams.get("draftText")).toContain(
      "当前已暂隐行动"
    );
    expect(contextualHref.searchParams.get("draftText")).toContain(
      "当前已处理行动"
    );
    expect(recordHref.pathname).toBe("/records");
    expect(recordHref.searchParams.get("new")).toBe("1");
    expect(recordHref.searchParams.get("templateId")).toBe(
      "starter_ai_governance_snapshot"
    );
    expect(recordHref.searchParams.get("type")).toBe("ai-governance-snapshot");
    expect(recordHref.searchParams.get("value")).toBe(String(summary.score));
    expect(recordHref.searchParams.get("unit")).toBe("score");
    expect(recordHref.searchParams.get("tags")).toContain("governance");
    expect(recordHref.searchParams.get("notes")).toContain("失败运行：1");
    expect(recordHref.searchParams.get("notes")).toContain("检索入口：");
    expect(recordHref.searchParams.get("notes")).toContain(
      "/search?q=AI+%E6%B2%BB%E7%90%86+action_count&section=records"
    );
    expect(recordHref.searchParams.get("field.snapshot_title")).toContain(
      "AI 治理快照"
    );
    expect(recordHref.searchParams.get("field.governance_score")).toBe(
      String(summary.score)
    );
    expect(recordHref.searchParams.get("field.action_count")).toBe(
      String(summary.actionQueue.length)
    );
    expect(recordHref.searchParams.get("field.dismissed_action_count")).toBe(
      "0"
    );
    expect(recordHref.searchParams.get("field.completed_action_count")).toBe(
      "0"
    );
    expect(actionPlanHref.pathname).toBe("/records");
    expect(actionPlanHref.searchParams.get("new")).toBe("1");
    expect(actionPlanHref.searchParams.get("templateId")).toBe(
      "starter_ai_governance_action_plan"
    );
    expect(actionPlanHref.searchParams.get("type")).toBe(
      "ai-governance-action-plan"
    );
    expect(actionPlanHref.searchParams.get("value")).toBe(
      String(summary.actionQueue.length)
    );
    expect(actionPlanHref.searchParams.get("unit")).toBe("items");
    expect(actionPlanHref.searchParams.get("notes")).toContain("治理行动队列");
    expect(actionPlanHref.searchParams.get("notes")).toContain("执行摘要");
    expect(actionPlanHref.searchParams.get("notes")).toContain("检索入口：");
    expect(actionPlanHref.searchParams.get("notes")).toContain("风险处置背景");
    expect(actionPlanHref.searchParams.get("field.plan_title")).toContain(
      "AI 治理处置计划"
    );
    expect(actionPlanHref.searchParams.get("field.issue_count")).toBe(
      String(summary.actionQueue.length)
    );
    expect(actionPlanHref.searchParams.get("field.action_items")).toContain(
      String(summary.actionQueue[0]?.title ?? "")
    );
    expect(contextualActionPlanHref.searchParams.get("notes")).toContain(
      "已暂隐行动"
    );
    expect(contextualActionPlanHref.searchParams.get("notes")).toContain(
      "已处理行动"
    );
    expect(providerHealthHref.pathname).toBe("/records");
    expect(providerHealthHref.searchParams.get("new")).toBe("1");
    expect(providerHealthHref.searchParams.get("templateId")).toBe(
      "starter_ai_provider_health_report"
    );
    expect(providerHealthHref.searchParams.get("type")).toBe(
      "ai-provider-health-report"
    );
    expect(providerHealthHref.searchParams.get("unit")).toBe("providers");
    expect(providerHealthHref.searchParams.get("notes")).toContain(
      "Provider 健康"
    );
    expect(providerHealthHref.searchParams.get("field.report_title")).toContain(
      "AI Provider 健康报告"
    );
    expect(providerReviewHref.pathname).toBe("/ai");
    expect(providerReviewHref.searchParams.get("action")).toBe("inbox-preview");
    expect(providerReviewHref.searchParams.get("autoRun")).toBe("1");
    expect(providerReviewHref.searchParams.get("draftText")).toContain(
      "Provider 健康矩阵"
    );
  });
});
