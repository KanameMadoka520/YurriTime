import { describe, expect, it } from "vitest";
import { buildStructuredCustomRecordNotes } from "./customRecordTemplates";
import {
  buildAiPlanEvidenceGapFillHref,
  buildAiPlanEvidenceGapQueue,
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
    const queue = buildAiPlanEvidenceGapQueue([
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
    ]);

    expect(queue.total).toBe(2);
    expect(queue.missingVerification).toBe(1);
    expect(queue.missingArtifact).toBe(2);
    expect(queue.items.map(item => item.id)).toEqual([3, 2]);
    expect(queue.nextItem?.id).toBe(3);
    expect(queue.items[0]).toMatchObject({
      title: "双缺口证据",
      priority: "critical",
      priorityLabel: "最高优先级",
      priorityScore: 30,
      supportGapText: "验证方式和证据产物",
      supportBadges: ["缺验证", "缺产物"],
      recordHref: "/records?recordId=3",
    });
    expect(queue.items[0].fillHref).toContain(
      "templateId=starter_ai_plan_evidence"
    );
    expect(queue.items[0].fillHref).toContain("field.next_gap=");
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
});
