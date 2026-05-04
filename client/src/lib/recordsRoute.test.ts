import { describe, expect, it } from "vitest";
import {
  buildCustomRecordsHref,
  parseCustomRecordRouteId,
  parseCustomRecordsRoute,
} from "./recordsRoute";

describe("recordsRoute", () => {
  it("builds clean custom records hrefs", () => {
    expect(buildCustomRecordsHref()).toBe("/records");
    expect(
      buildCustomRecordsHref({
        recordId: 21,
      })
    ).toBe("/records?recordId=21");
    expect(
      buildCustomRecordsHref({
        recordId: 21,
        highlightField: "next_step",
      })
    ).toBe("/records?recordId=21&highlightField=next_step");
    expect(
      buildCustomRecordsHref({
        createNew: true,
        type: "project",
        title: "项目目标页",
        value: 70,
        unit: "score",
        tags: ["ai", "plan-evidence"],
        notes: "补充执行证据",
      })
    ).toBe(
      "/records?new=1&type=project&title=%E9%A1%B9%E7%9B%AE%E7%9B%AE%E6%A0%87%E9%A1%B5&value=70&unit=score&tags=ai%2C+plan-evidence&notes=%E8%A1%A5%E5%85%85%E6%89%A7%E8%A1%8C%E8%AF%81%E6%8D%AE"
    );
    expect(
      buildCustomRecordsHref({
        templateId: "starter_ai_plan_evidence",
        templateValues: {
          evidence_title: "执行证据：AI 日计划",
          source_plan: "AI 日计划（2026-04-27）",
          evidence_score: 80,
          plan_signals: ["算法", "project"],
        },
        notes: "按计划补记执行证据",
      })
    ).toBe(
      "/records?templateId=starter_ai_plan_evidence&notes=%E6%8C%89%E8%AE%A1%E5%88%92%E8%A1%A5%E8%AE%B0%E6%89%A7%E8%A1%8C%E8%AF%81%E6%8D%AE&field.evidence_title=%E6%89%A7%E8%A1%8C%E8%AF%81%E6%8D%AE%EF%BC%9AAI+%E6%97%A5%E8%AE%A1%E5%88%92&field.source_plan=AI+%E6%97%A5%E8%AE%A1%E5%88%92%EF%BC%882026-04-27%EF%BC%89&field.evidence_score=80&field.plan_signals=%E7%AE%97%E6%B3%95%2Cproject"
    );
  });

  it("parses custom records route state", () => {
    expect(parseCustomRecordRouteId("21")).toBe(21);
    expect(parseCustomRecordRouteId("0")).toBeNull();
    expect(
      parseCustomRecordsRoute(
        "?new=1&type=project&title=%E9%A1%B9%E7%9B%AE&value=88&unit=score&tags=ai%2Cplan-evidence&notes=%E8%AF%81%E6%8D%AE&recordId=21&highlightField=next_step"
      )
    ).toMatchObject({
      createNew: true,
      type: "project",
      title: "项目",
      value: "88",
      unit: "score",
      tags: "ai,plan-evidence",
      notes: "证据",
      templateValues: {},
      recordId: 21,
      highlightField: "next_step",
    });
    expect(
      parseCustomRecordsRoute(
        "?templateId=starter_ai_plan_evidence&field.evidence_title=%E8%AF%81%E6%8D%AE&field.evidence_score=80&field.plan_signals=ai%2Cproject&notes=%E5%A4%87%E6%B3%A8"
      )
    ).toMatchObject({
      templateId: "starter_ai_plan_evidence",
      notes: "备注",
      templateValues: {
        evidence_title: "证据",
        evidence_score: "80",
        plan_signals: "ai,project",
      },
    });
    expect(
      parseCustomRecordsRoute("?recordId=21&fieldKey=impact")
    ).toMatchObject({
      recordId: 21,
      highlightField: "impact",
    });
  });
});
