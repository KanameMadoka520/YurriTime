import { describe, expect, it } from "vitest";
import { buildStructuredCustomRecordNotes } from "./customRecordTemplates";
import {
  extractAiPlanEvidenceSupportFromNotes,
  formatAiPlanEvidenceSupportFieldValue,
  formatAiPlanEvidenceSupportGaps,
  getAiPlanEvidenceSupportBadges,
  getAiPlanEvidenceSupportGaps,
  hasCompleteAiPlanEvidenceSupport,
} from "./aiPlanEvidenceSupport";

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

describe("aiPlanEvidenceSupport", () => {
  it("extracts verification and artifact fields from structured notes", () => {
    const notes = buildStructuredCustomRecordNotes(
      aiPlanEvidenceTemplate,
      {
        verification_method: "Vitest 通过，人工复盘完成。",
        artifact_ref: "commit abc123 / evidence-report.md",
      },
      "完成计划内动作。"
    );

    expect(extractAiPlanEvidenceSupportFromNotes(notes)).toEqual({
      verificationMethod: "Vitest 通过，人工复盘完成。",
      artifactRef: "commit abc123 / evidence-report.md",
    });
  });

  it("formats mixed field values and detects missing support gaps", () => {
    expect(
      formatAiPlanEvidenceSupportFieldValue([" Vitest  ", "", "日志"])
    ).toBe("Vitest、日志");

    const support = {
      verificationMethod: "Vitest 通过",
      artifactRef: "",
    };

    expect(hasCompleteAiPlanEvidenceSupport(support)).toBe(false);
    expect(getAiPlanEvidenceSupportGaps(support)).toEqual(["证据产物"]);
    expect(formatAiPlanEvidenceSupportGaps(["验证方式", "证据产物"])).toBe(
      "验证方式和证据产物"
    );
    expect(getAiPlanEvidenceSupportBadges(support)).toEqual([
      "带验证",
      "缺产物",
    ]);
  });
});
