import { describe, expect, it } from "vitest";
import {
  buildAiPlanEvidenceTemplateHref,
  getAiPlanEvidencePrefillFromFollowThrough,
} from "./aiPlanEvidenceHref";

describe("aiPlanEvidenceHref", () => {
  it("builds a prefilled AI plan evidence template href", () => {
    const href = buildAiPlanEvidenceTemplateHref({
      plan: {
        title: "AI 周计划",
        date: "2026-05-01",
        tags: ["ai", "plan", "project"],
        summary: "本周优先推进项目闭环。",
      },
      evidenceStatus: "partial",
      evidenceScore: 72.4,
      evidenceResult: "完成项目闭环的第一步。",
      verificationMethod: "Vitest 和类型检查通过。",
      artifactRef: "commit abc123",
      nextGap: "还缺验收记录。",
      noteLines: ["保存前请按真实状态调整。"],
    });
    const params = new URL(href, "http://localhost").searchParams;

    expect(params.get("templateId")).toBe("starter_ai_plan_evidence");
    expect(params.get("field.evidence_title")).toBe("执行证据：AI 周计划");
    expect(params.get("field.source_plan")).toBe("AI 周计划（2026-05-01）");
    expect(params.get("field.evidence_status")).toBe("partial");
    expect(params.get("field.evidence_score")).toBe("72");
    expect(params.get("field.plan_signals")).toBe("project");
    expect(params.get("field.evidence_result")).toBe("完成项目闭环的第一步。");
    expect(params.get("field.verification_method")).toBe(
      "Vitest 和类型检查通过。"
    );
    expect(params.get("field.artifact_ref")).toBe("commit abc123");
    expect(params.get("field.next_gap")).toBe("还缺验收记录。");
    expect(params.get("notes")).toContain("计划摘要：本周优先推进项目闭环。");
    expect(params.get("notes")).toContain("保存前请按真实状态调整。");
  });

  it("derives conservative evidence defaults from follow-through state", () => {
    expect(
      getAiPlanEvidencePrefillFromFollowThrough({
        status: "active",
        evidenceQuality: "strong",
        evidenceScore: 90,
        followUpRecords: 3,
        alignedFollowUpRecords: 3,
        unmatchedFollowUpRecords: 0,
      })
    ).toMatchObject({
      evidenceStatus: "done",
      evidenceScore: 90,
    });

    expect(
      getAiPlanEvidencePrefillFromFollowThrough({
        status: "active",
        evidenceQuality: "partial",
        evidenceScore: 70,
        followUpRecords: 2,
        alignedFollowUpRecords: 1,
        unmatchedFollowUpRecords: 1,
      })
    ).toMatchObject({
      evidenceStatus: "partial",
      evidenceScore: 70,
      nextGap: expect.stringContaining("仍有 1 条未匹配"),
    });

    expect(
      getAiPlanEvidencePrefillFromFollowThrough({
        status: "stale",
        evidenceQuality: "none",
        evidenceScore: 10,
        followUpRecords: 0,
        alignedFollowUpRecords: 0,
        unmatchedFollowUpRecords: 0,
      })
    ).toMatchObject({
      evidenceStatus: "blocked",
      evidenceScore: 10,
      nextGap: expect.stringContaining("没有后续记录"),
    });
  });
});
