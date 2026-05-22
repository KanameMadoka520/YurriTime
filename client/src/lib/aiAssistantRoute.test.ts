import { describe, expect, it } from "vitest";
import {
  buildAiAssistantHref,
  parseAiAssistantRoute,
} from "./aiAssistantRoute";

function getHrefSearch(href: string) {
  return new URL(href, "https://example.test").search;
}

function getHrefParams(href: string) {
  return new URL(href, "https://example.test").searchParams;
}

describe("aiAssistantRoute", () => {
  it("parses supported deep-link params into assistant intent", () => {
    const intent = parseAiAssistantRoute(
      "?section=ai-memory-file&fileId=12&memoryQuestion=%E6%88%91%E6%9C%80%E8%BF%91%E7%9A%84%E6%B3%A2%E5%8A%A8%E6%98%AF%E4%BB%80%E4%B9%88%EF%BC%9F&workflowPeriod=week&workflowHorizon=week&workflowObjective=%E8%B0%83%E6%95%B4%E8%8A%82%E5%A5%8F&automationStarter=review&automationSourceKind=project&automationSourceRecordId=21&automationSourceRuleKind=workflow&action=memory-query&autoRun=1"
    );

    expect(intent).toMatchObject({
      sectionId: "ai-memory-file",
      fileId: "12",
      memoryQuestion: "我最近的波动是什么？",
      workflowPeriod: "week",
      workflowHorizon: "week",
      workflowObjective: "调整节奏",
      automationLabel: "",
      automationStarter: "review",
      automationSourceKind: "project",
      automationSourceRecordId: 21,
      automationSourceRuleKind: "workflow",
      action: "memory-query",
      autoRun: true,
      consumed: true,
    });
  });

  it("parses automation provenance params independently when only part of the tuple is present", () => {
    expect(
      parseAiAssistantRoute(
        "?automationStarter=planning&automationSourceKind=project"
      )
    ).toMatchObject({
      automationStarter: "planning",
      automationSourceKind: "project",
      automationSourceRecordId: null,
      automationSourceRuleKind: null,
      consumed: true,
    });

    expect(
      parseAiAssistantRoute(
        "?automationStarter=workflow&automationSourceRecordId=21"
      )
    ).toMatchObject({
      automationStarter: "workflow",
      automationSourceKind: null,
      automationSourceRecordId: 21,
      automationSourceRuleKind: null,
      consumed: true,
    });

    expect(
      parseAiAssistantRoute(
        "?automationStarter=workflow&automationSourceRuleKind=workflow"
      )
    ).toMatchObject({
      automationStarter: "workflow",
      automationSourceKind: null,
      automationSourceRecordId: null,
      automationSourceRuleKind: "workflow",
      consumed: true,
    });
  });

  it("ignores invalid automation provenance values while preserving valid members", () => {
    expect(
      parseAiAssistantRoute(
        "?automationStarter=planning&automationSourceKind=team&automationSourceRecordId=21&automationSourceRuleKind=shipit"
      )
    ).toMatchObject({
      automationStarter: "planning",
      automationSourceKind: null,
      automationSourceRecordId: 21,
      automationSourceRuleKind: null,
      consumed: true,
    });

    expect(
      parseAiAssistantRoute(
        "?automationSourceKind=team&automationSourceRecordId=0&automationSourceRuleKind=shipit"
      )
    ).toMatchObject({
      automationSourceKind: null,
      automationSourceRecordId: null,
      automationSourceRuleKind: null,
      consumed: false,
    });
  });

  it("ignores invalid params and builds clean hrefs", () => {
    const intent = parseAiAssistantRoute(
      "?section=invalid&fileId=0&reviewPeriod=year"
    );

    expect(intent).toMatchObject({
      sectionId: null,
      fileId: null,
      reviewPeriod: null,
      consumed: false,
    });

    expect(
      buildAiAssistantHref({
        action: "alerts",
        automationStarter: "alerts",
        automationLabel: "  项目工作流规则  ",
        automationSourceKind: "project",
        automationSourceRecordId: 21,
        automationSourceRuleKind: "workflow",
        fileId: "bad-value",
        reviewFocus: "  睡眠恢复  ",
        autoRun: true,
      })
    ).toBe(
      "/ai?section=ai-alerts-workflow&reviewFocus=%E7%9D%A1%E7%9C%A0%E6%81%A2%E5%A4%8D&automationLabel=%E9%A1%B9%E7%9B%AE%E5%B7%A5%E4%BD%9C%E6%B5%81%E8%A7%84%E5%88%99&automationStarter=alerts&action=alerts&autoRun=1"
    );
  });

  it("normalizes valid file ids and drops non-positive file ids", () => {
    expect(parseAiAssistantRoute("?fileId=000").fileId).toBeNull();
    expect(parseAiAssistantRoute("?fileId=012").fileId).toBe("12");

    expect(
      buildAiAssistantHref({
        fileId: 0,
        action: "file-analysis",
        autoRun: true,
      })
    ).toBe("/ai?section=ai-memory-file&action=file-analysis&autoRun=1");

    expect(
      buildAiAssistantHref({
        fileId: "012",
        action: "file-analysis",
        autoRun: true,
      })
    ).toBe(
      "/ai?fileId=12&section=ai-memory-file&action=file-analysis&autoRun=1"
    );
  });

  it("supports AI workspace asset section deep links", () => {
    const href = buildAiAssistantHref({
      sectionId: "ai-workspace-assets",
    });

    expect(href).toBe("/ai?section=ai-workspace-assets");
    expect(parseAiAssistantRoute(getHrefSearch(href))).toMatchObject({
      sectionId: "ai-workspace-assets",
      consumed: true,
    });
  });

  it("supports learning center deep links with focused draft/action/receipt targets", () => {
    const href = buildAiAssistantHref({
      sectionId: "ai-learning-plan-center",
      learningView: "governance",
      learningPlanStepId: "step_1",
      learningEvidenceStatusFilter: "missing-artifact",
      learningDraftId: "draft_1",
      learningGovernanceActionId: "gov_1",
      learningAuditEventId: "audit_1",
      learningReceiptKey: "learning-generate-1",
      learningObservabilitySearch: "validation failed",
      learningDraftStateFilter: "approved",
      learningGovernanceStatusFilter: "pending",
      learningAuditEventFilter: "draft-created",
      learningAgentStatusFilter: "failed",
      learningReceiptActionFilter: "generate-draft",
    });

    expect(href).toBe(
      "/ai?section=ai-learning-plan-center&learningView=governance&learningPlanStepId=step_1&learningEvidenceStatusFilter=missing-artifact&learningDraftId=draft_1&learningGovernanceActionId=gov_1&learningAuditEventId=audit_1&learningReceiptKey=learning-generate-1&learningObservabilitySearch=validation+failed&learningDraftStateFilter=approved&learningGovernanceStatusFilter=pending&learningAuditEventFilter=draft-created&learningAgentStatusFilter=failed&learningReceiptActionFilter=generate-draft"
    );
    expect(parseAiAssistantRoute(getHrefSearch(href))).toMatchObject({
      sectionId: "ai-learning-plan-center",
      learningView: "governance",
      learningPlanStepId: "step_1",
      learningEvidenceStatusFilter: "missing-artifact",
      learningDraftId: "draft_1",
      learningGovernanceActionId: "gov_1",
      learningAuditEventId: "audit_1",
      learningReceiptKey: "learning-generate-1",
      learningObservabilitySearch: "validation failed",
      learningDraftStateFilter: "approved",
      learningGovernanceStatusFilter: "pending",
      learningAuditEventFilter: "draft-created",
      learningAgentStatusFilter: "failed",
      learningReceiptActionFilter: "generate-draft",
      consumed: true,
    });
  });

  it("parses and builds run log filter params for deep links", () => {
    const href = buildAiAssistantHref({
      sectionId: "ai-run-log",
      runLogSearch: "timeout",
      runLogProviderType: "openai-responses",
      runLogFeature: "planning",
      runLogStatus: "failed",
      runLogRouteScope: "planning",
      runLogScope: "has-error",
    });
    const params = getHrefParams(href);

    expect(params.get("section")).toBe("ai-run-log");
    expect(params.get("runLogSearch")).toBe("timeout");
    expect(params.get("runLogProviderType")).toBe("openai-responses");
    expect(params.get("runLogFeature")).toBe("planning");
    expect(params.get("runLogStatus")).toBe("failed");
    expect(params.get("runLogRouteScope")).toBe("planning");
    expect(params.get("runLogScope")).toBe("has-error");

    expect(parseAiAssistantRoute(getHrefSearch(href))).toMatchObject({
      sectionId: "ai-run-log",
      runLogSearch: "timeout",
      runLogProviderType: "openai-responses",
      runLogFeature: "planning",
      runLogStatus: "failed",
      runLogRouteScope: "planning",
      runLogScope: "has-error",
      consumed: true,
    });
  });

  it("drops all-valued run log filters when building hrefs", () => {
    const href = buildAiAssistantHref({
      sectionId: "ai-run-log",
      runLogSearch: "",
      runLogProviderType: "all",
      runLogFeature: "all",
      runLogStatus: "all",
      runLogRouteScope: "all",
      runLogScope: "all",
    });
    const params = getHrefParams(href);

    expect(params.get("section")).toBe("ai-run-log");
    expect(params.has("runLogProviderType")).toBe(false);
    expect(params.has("runLogFeature")).toBe(false);
    expect(params.has("runLogStatus")).toBe(false);
    expect(params.has("runLogRouteScope")).toBe(false);
    expect(params.has("runLogScope")).toBe(false);
  });

  it("drops invalid run log filter params during parsing", () => {
    expect(
      parseAiAssistantRoute(
        "?section=ai-run-log&runLogProviderType=bad&runLogFeature=oops&runLogStatus=wat&runLogRouteScope=invalid"
      )
    ).toMatchObject({
      sectionId: "ai-run-log",
      runLogProviderType: null,
      runLogFeature: null,
      runLogStatus: null,
      runLogRouteScope: null,
      runLogScope: null,
      consumed: true,
    });
  });

  it("builds partial automation provenance deep links without inventing missing fields", () => {
    const href = buildAiAssistantHref({
      automationStarter: "planning",
      automationSourceKind: "project",
      action: "planning",
      autoRun: true,
    });
    const params = getHrefParams(href);

    expect(params.get("section")).toBe("ai-review-planning");
    expect(params.get("automationStarter")).toBe("planning");
    expect(params.get("automationSourceKind")).toBe("project");
    expect(params.has("automationSourceRecordId")).toBe(false);
    expect(params.has("automationSourceRuleKind")).toBe(false);

    expect(parseAiAssistantRoute(getHrefSearch(href))).toMatchObject({
      sectionId: "ai-review-planning",
      automationStarter: "planning",
      automationSourceKind: "project",
      automationSourceRecordId: null,
      automationSourceRuleKind: null,
      action: "planning",
      autoRun: true,
      consumed: true,
    });
  });

  it("drops invalid automation provenance record ids when building hrefs", () => {
    const href = buildAiAssistantHref({
      automationStarter: "workflow",
      automationSourceKind: "project",
      automationSourceRecordId: 0,
      automationSourceRuleKind: "workflow",
      action: "workflow",
    });
    const params = getHrefParams(href);

    expect(params.get("automationSourceKind")).toBe("project");
    expect(params.has("automationSourceRecordId")).toBe(false);
    expect(params.get("automationSourceRuleKind")).toBe("workflow");

    expect(parseAiAssistantRoute(getHrefSearch(href))).toMatchObject({
      automationStarter: "workflow",
      automationSourceKind: "project",
      automationSourceRecordId: null,
      automationSourceRuleKind: "workflow",
      action: "workflow",
      consumed: true,
    });
  });

  it("drops invalid project provenance combinations when the starter kind is incompatible", () => {
    const href = buildAiAssistantHref({
      automationStarter: "review",
      automationSourceKind: "project",
      automationSourceRecordId: 21,
      automationSourceRuleKind: "workflow",
      action: "review",
    });
    const params = getHrefParams(href);

    expect(params.get("automationStarter")).toBe("review");
    expect(params.has("automationSourceKind")).toBe(false);
    expect(params.has("automationSourceRecordId")).toBe(false);
    expect(params.has("automationSourceRuleKind")).toBe(false);
  });

  it("parses and builds automation drill-down filters for subsection deep links", () => {
    const href = buildAiAssistantHref({
      sectionId: "ai-automation-jobs",
      automationRuleView: "failures",
      runId: "run_job_21",
      automationRuleId: "rule_job_21",
      automationJobId: "job_21",
      automationJobStatus: "failed",
      automationJobSource: "project",
      automationSearch: "  项目目标页  ",
    });
    const params = getHrefParams(href);

    expect(params.get("section")).toBe("ai-automation-jobs");
    expect(params.get("automationRuleView")).toBe("failures");
    expect(params.get("runId")).toBe("run_job_21");
    expect(params.get("automationRuleId")).toBe("rule_job_21");
    expect(params.get("automationJobId")).toBe("job_21");
    expect(params.get("automationJobStatus")).toBe("failed");
    expect(params.get("automationJobSource")).toBe("project");
    expect(params.get("automationSearch")).toBe("项目目标页");

    expect(parseAiAssistantRoute(getHrefSearch(href))).toMatchObject({
      runId: "run_job_21",
      sectionId: "ai-automation-jobs",
      automationRuleView: "failures",
      automationRuleId: "rule_job_21",
      automationJobId: "job_21",
      automationJobStatus: "failed",
      automationJobSource: "project",
      automationSearch: "项目目标页",
      consumed: true,
    });
  });

  it("builds project-scoped automation drill-down filters without requiring a starter", () => {
    const href = buildAiAssistantHref({
      sectionId: "ai-automation-panel",
      automationSourceKind: "project",
      automationSourceRecordId: 21,
      automationSourceRuleKind: "workflow",
    });
    const params = getHrefParams(href);

    expect(params.get("section")).toBe("ai-automation-panel");
    expect(params.get("automationSourceKind")).toBe("project");
    expect(params.get("automationSourceRecordId")).toBe("21");
    expect(params.get("automationSourceRuleKind")).toBe("workflow");

    expect(parseAiAssistantRoute(getHrefSearch(href))).toMatchObject({
      sectionId: "ai-automation-panel",
      automationSourceKind: "project",
      automationSourceRecordId: 21,
      automationSourceRuleKind: "workflow",
      consumed: true,
    });
  });

  it("ignores invalid automation drill-down filters while preserving valid ones", () => {
    expect(
      parseAiAssistantRoute(
        "?section=ai-automation-evaluations&automationRuleView=queue&automationEvaluationScope=later&automationEvaluationId=eval_1&automationJobStatus=failed&automationJobSource=team&automationSearch=%20%20"
      )
    ).toMatchObject({
      sectionId: "ai-automation-evaluations",
      automationRuleView: null,
      automationEvaluationId: "eval_1",
      automationEvaluationScope: null,
      automationJobStatus: "failed",
      automationJobSource: null,
      automationSearch: "",
      consumed: true,
    });
  });
});
