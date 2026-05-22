import { describe, expect, it } from "vitest";
import type { LearningPlanSnapshot } from "@shared/ai";
import { buildStructuredCustomRecordNotes } from "./customRecordTemplates";
import {
  buildAiLearningPlanStepEvidenceSummary,
  filterAiLearningPlanStepEvidenceItems,
  normalizeAiLearningPlanEvidenceRecordTags,
  type AiLearningPlanEvidenceRecord,
} from "./aiLearningPlanEvidence";

const aiPlanEvidenceTemplate = {
  id: "starter_ai_plan_evidence",
  name: "AI 计划执行证据",
  description: "",
  recordType: "ai-plan-evidence",
  defaultTitle: "AI 执行证据",
  defaultUnit: "%",
  defaultTags: ["ai", "plan-evidence", "evidence"],
  fields: [],
};

const plan: LearningPlanSnapshot = {
  id: "plan_1",
  sourceDraftId: "draft_1",
  title: "恢复型学习计划",
  objective: "稳定下一周学习节奏",
  summary: "先恢复睡眠，再重建上午深度工作。",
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
      id: "step_supported",
      title: "上午算法训练",
      objective: "优先安排上午深度工作",
      mode: "practice",
      plannedDate: "2026-05-01",
      plannedMinutes: 90,
      successSignal: "完成 2 题",
      dependencies: [],
      evidenceRecordTypes: ["problem"],
      notes: "",
    },
    {
      id: "step_missing_verification",
      title: "项目测试收口",
      objective: "把项目测试跑通",
      mode: "project",
      plannedDate: "2026-05-02",
      plannedMinutes: 60,
      successSignal: "测试通过",
      dependencies: [],
      evidenceRecordTypes: ["project"],
      notes: "",
    },
    {
      id: "step_missing_artifact",
      title: "错题复盘",
      objective: "复盘最近错题",
      mode: "review",
      plannedDate: "2026-05-03",
      plannedMinutes: 45,
      successSignal: "完成复盘笔记",
      dependencies: [],
      evidenceRecordTypes: ["review"],
      notes: "",
    },
    {
      id: "step_not_started",
      title: "睡眠恢复",
      objective: "降低晚间补救",
      mode: "rest",
      plannedDate: "2026-05-04",
      plannedMinutes: 30,
      successSignal: "23:30 前入睡",
      dependencies: [],
      evidenceRecordTypes: ["sleep"],
      notes: "",
    },
  ],
  version: 1,
  status: "active",
  previousPlanId: null,
  supersededByPlanId: null,
  activatedAt: "2026-05-01T09:20:00.000Z",
  archivedAt: null,
  rolledBackAt: null,
  createdAt: "2026-05-01T09:20:00.000Z",
  updatedAt: "2026-05-01T09:20:00.000Z",
};

function structuredNotes(
  values: Record<string, string>,
  stepId: string,
  plainNotes = "完成计划步骤。"
) {
  return buildStructuredCustomRecordNotes(
    aiPlanEvidenceTemplate,
    values,
    [`步骤ID：${stepId}`, plainNotes].join("\n")
  );
}

const records: AiLearningPlanEvidenceRecord[] = [
  {
    id: 1,
    date: "2026-05-01",
    createdAt: "2026-05-01T11:00:00.000Z",
    title: "执行证据：上午算法训练",
    recordType: "ai-plan-evidence",
    value: 90,
    unit: "%",
    tags: ["ai", "plan-evidence", "step_supported"],
    notes: structuredNotes(
      {
        verification_method: "题目提交记录和人工复盘均已确认。",
        artifact_ref: "records/problem/2026-05-01",
      },
      "step_supported"
    ),
  },
  {
    id: 2,
    date: "2026-05-02",
    createdAt: "2026-05-02T12:00:00.000Z",
    title: "执行证据：项目测试收口",
    recordType: "ai-plan-evidence",
    value: 60,
    unit: "%",
    tags: "ai, plan-evidence, step_missing_verification",
    notes: structuredNotes(
      {
        artifact_ref: "commit abc123",
      },
      "step_missing_verification"
    ),
  },
  {
    id: 3,
    date: "2026-05-03",
    createdAt: "2026-05-03T13:00:00.000Z",
    title: "执行证据：错题复盘",
    recordType: "ai-plan-evidence",
    value: 70,
    unit: "%",
    tags: ["ai", "plan-evidence", "step_missing_artifact"],
    notes: structuredNotes(
      {
        verification_method: "人工复盘完成。",
      },
      "step_missing_artifact"
    ),
  },
];

describe("aiLearningPlanEvidence", () => {
  it("summarizes active plan step evidence status and links", () => {
    const summary = buildAiLearningPlanStepEvidenceSummary(plan, records);

    expect(summary?.totalSteps).toBe(4);
    expect(summary?.supportedSteps).toBe(1);
    expect(summary?.missingVerificationSteps).toBe(1);
    expect(summary?.missingArtifactSteps).toBe(1);
    expect(summary?.notStartedSteps).toBe(1);
    expect(summary?.gapSteps).toBe(3);

    expect(summary?.items.map(item => [item.step.id, item.status])).toEqual([
      ["step_supported", "supported"],
      ["step_missing_verification", "missing-verification"],
      ["step_missing_artifact", "missing-artifact"],
      ["step_not_started", "not-started"],
    ]);

    const notStarted = summary?.items.find(
      item => item.step.id === "step_not_started"
    );
    expect(notStarted?.fillHref).toContain("templateId=starter_ai_plan_evidence");
    expect(decodeURIComponent(notStarted?.fillHref ?? "")).toContain(
      "步骤ID：step_not_started"
    );
    expect(notStarted?.aiHelpHref).toContain("action=inbox-preview");
    expect(decodeURIComponent(notStarted?.aiHelpHref ?? "")).toContain(
      "睡眠恢复"
    );
  });

  it("filters evidence items by status, step id and search text", () => {
    const summary = buildAiLearningPlanStepEvidenceSummary(plan, records);
    expect(summary).not.toBeNull();
    const items = summary?.items ?? [];

    expect(
      filterAiLearningPlanStepEvidenceItems(items, {
        status: "missing-artifact",
      }).map(item => item.step.id)
    ).toEqual(["step_missing_artifact"]);

    expect(
      filterAiLearningPlanStepEvidenceItems(items, {
        stepId: "step_supported",
      }).map(item => item.step.id)
    ).toEqual(["step_supported"]);

    expect(
      filterAiLearningPlanStepEvidenceItems(items, {
        search: "睡眠",
      }).map(item => item.step.id)
    ).toEqual(["step_not_started"]);
  });

  it("normalizes record tags from arrays, delimited text and JSON text", () => {
    expect(normalizeAiLearningPlanEvidenceRecordTags([" ai ", ""])).toEqual([
      "ai",
    ]);
    expect(
      normalizeAiLearningPlanEvidenceRecordTags("ai, plan-evidence，step_1")
    ).toEqual(["ai", "plan-evidence", "step_1"]);
    expect(
      normalizeAiLearningPlanEvidenceRecordTags('["ai","plan-evidence"]')
    ).toEqual(["ai", "plan-evidence"]);
  });
});
