import { describe, expect, it } from "vitest";
import {
  getStarterCustomRecordTemplates,
  type CustomRecordTemplate,
} from "./customRecordTemplates";
import {
  scoreCustomRecordTemplateQuality,
  summarizeCustomRecordTemplateQuality,
} from "./customRecordTemplateQuality";

describe("customRecordTemplateQuality", () => {
  it("scores well-formed starter templates as usable or stable", () => {
    const reading = getStarterCustomRecordTemplates().find(
      template => template.id === "starter_reading_note"
    );
    expect(reading).toBeTruthy();

    const report = scoreCustomRecordTemplateQuality(reading!);
    expect(report.score).toBeGreaterThanOrEqual(85);
    expect(report.label).toBe("稳健");
    expect(report.issues).toEqual([]);
    expect(report.strengths).toEqual(
      expect.arrayContaining(["标题来源明确", "包含可复盘字段"])
    );
  });

  it("surfaces concrete issues for weak templates", () => {
    const weakTemplate: CustomRecordTemplate = {
      id: "weak",
      name: "弱模板",
      description: "",
      recordType: "misc",
      defaultTitle: "",
      defaultUnit: "",
      defaultTags: [],
      fields: [],
    };

    const report = scoreCustomRecordTemplateQuality(weakTemplate);
    expect(report.score).toBeLessThan(70);
    expect(report.label).toBe("脆弱");
    expect(report.issues.map(issue => issue.id)).toEqual(
      expect.arrayContaining([
        "no-fields",
        "missing-title-source",
        "missing-default-tags",
      ])
    );
  });

  it("summarizes attention count and critical issues across templates", () => {
    const weakSelectTemplate: CustomRecordTemplate = {
      id: "weak-select",
      name: "缺选项模板",
      description: "",
      recordType: "project",
      defaultTitle: "",
      defaultUnit: "",
      defaultTags: [],
      fields: [
        {
          id: "status",
          key: "status",
          label: "状态",
          type: "select",
          slot: "tags",
          required: false,
          placeholder: "",
          defaultValue: "",
          options: [],
        },
      ],
    };

    const summary = summarizeCustomRecordTemplateQuality([
      getStarterCustomRecordTemplates()[0],
      weakSelectTemplate,
    ]);

    expect(summary.averageScore).toBeGreaterThan(0);
    expect(summary.attentionCount).toBe(1);
    expect(summary.criticalIssueCount).toBeGreaterThanOrEqual(1);
    expect(summary.lowestReport?.templateId).toBe("weak-select");
  });
});
