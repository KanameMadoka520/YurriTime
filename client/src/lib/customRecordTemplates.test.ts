import { describe, expect, it } from "vitest";
import {
  buildCustomRecordTemplatePackage,
  buildCustomRecordPayloadFromTemplate,
  createDefaultTemplate,
  createDefaultTemplateField,
  createTemplateFieldPreset,
  createUniqueTemplateFieldKey,
  formatCustomRecordTemplateCategoryLabel,
  getStarterCustomRecordTemplates,
  inferCustomRecordTemplateCategory,
  mergeImportedCustomRecordTemplates,
  matchesCustomRecordTemplateQuery,
  parseCustomRecordTemplatePackage,
  parseCustomRecordTemplates,
  parseStructuredCustomRecordNotes,
} from "./customRecordTemplates";

describe("customRecordTemplates", () => {
  it("creates editable draft templates and fields before validation", () => {
    const template = createDefaultTemplate();
    const field = createDefaultTemplateField();

    expect(template.name).toBe("");
    expect(template.recordType).toBe("");
    expect(template.fields).toEqual([]);
    expect(field.label).toBe("");
    expect(field.key).toBe("");
    expect(field.type).toBe("text");
  });

  it("creates template field presets with unique keys", () => {
    const titleField = createTemplateFieldPreset("title");
    const statusField = createTemplateFieldPreset("status");
    const repeatedStatusField = createTemplateFieldPreset("status", [
      statusField,
    ]);

    expect(titleField).toMatchObject({
      key: "title",
      label: "标题",
      type: "text",
      slot: "title",
      required: true,
    });
    expect(statusField).toMatchObject({
      key: "status",
      label: "状态",
      type: "select",
      slot: "tags",
      defaultValue: "todo",
      options: ["todo", "doing", "done", "blocked"],
    });
    expect(repeatedStatusField.key).toBe("status_2");
    expect(
      createUniqueTemplateFieldKey(
        [{ key: "status" }, { key: "status_2" }],
        "status"
      )
    ).toBe("status_3");
  });

  it("validates templates that use repeated field presets", () => {
    const statusField = createTemplateFieldPreset("status");
    const template = {
      ...createDefaultTemplate(),
      id: "template_preset",
      name: "快捷字段模板",
      recordType: "preset",
      fields: [
        createTemplateFieldPreset("title"),
        statusField,
        createTemplateFieldPreset("status", [statusField]),
      ],
    };

    expect(() =>
      parseCustomRecordTemplates(JSON.stringify([template]))
    ).not.toThrow();
  });

  it("includes broad starter templates beyond algorithm-focused records", () => {
    const starterIds = getStarterCustomRecordTemplates().map(
      template => template.id
    );

    expect(starterIds).toEqual(
      expect.arrayContaining([
        "starter_reading_note",
        "starter_mood_checkin",
        "starter_habit_check",
        "starter_learning_session",
        "starter_meeting_note",
        "starter_health_check",
        "starter_medication",
        "starter_recovery_log",
        "starter_ai_plan_refinement",
        "starter_ai_plan_evidence",
        "starter_ai_plan_followup_review",
        "starter_ai_governance_snapshot",
        "starter_ai_governance_action_plan",
        "starter_ai_provider_health_report",
        "starter_travel_log",
        "starter_idea_capture",
        "starter_incident_review",
      ])
    );
  });

  it("classifies and searches templates by general-purpose record scenarios", () => {
    const templates = getStarterCustomRecordTemplates();
    const reading = templates.find(item => item.id === "starter_reading_note");
    const aiEvidence = templates.find(
      item => item.id === "starter_ai_plan_evidence"
    );
    const aiGovernance = templates.find(
      item => item.id === "starter_ai_governance_snapshot"
    );
    const expense = templates.find(item => item.id === "starter_expense");

    expect(reading).toBeTruthy();
    expect(aiEvidence).toBeTruthy();
    expect(aiGovernance).toBeTruthy();
    expect(expense).toBeTruthy();

    expect(inferCustomRecordTemplateCategory(reading!)).toBe("learning");
    expect(formatCustomRecordTemplateCategoryLabel("learning")).toBe("学习");
    expect(inferCustomRecordTemplateCategory(aiEvidence!)).toBe("ai");
    expect(inferCustomRecordTemplateCategory(aiGovernance!)).toBe("ai");
    expect(inferCustomRecordTemplateCategory(expense!)).toBe("finance");

    expect(matchesCustomRecordTemplateQuery(reading!, "论文 摘录")).toBe(true);
    expect(matchesCustomRecordTemplateQuery(expense!, "财务 金额")).toBe(true);
    expect(matchesCustomRecordTemplateQuery(aiEvidence!, "AI 证据 产物")).toBe(
      true
    );
    expect(
      matchesCustomRecordTemplateQuery(aiGovernance!, "AI 治理 评分")
    ).toBe(true);
    expect(matchesCustomRecordTemplateQuery(reading!, "运动")).toBe(false);
  });

  it("builds a custom record payload from template fields", () => {
    const template = getStarterCustomRecordTemplates().find(
      item => item.id === "starter_expense"
    );
    expect(template).toBeTruthy();
    const payload = buildCustomRecordPayloadFromTemplate({
      template: template!,
      date: "2026-04-12",
      values: {
        item: "午饭",
        amount: 28,
        category: "meal",
        comment: "和同学一起吃",
      },
      userNotes: "食堂二楼",
    });

    expect(payload).toMatchObject({
      date: "2026-04-12",
      recordType: "expense",
      title: "午饭",
      value: 28,
      unit: "yuan",
    });
    expect(payload.tags).toContain("meal");
  });

  it("builds AI plan evidence records with status and signal tags", () => {
    const template = getStarterCustomRecordTemplates().find(
      item => item.id === "starter_ai_plan_evidence"
    );
    expect(template).toBeTruthy();

    const payload = buildCustomRecordPayloadFromTemplate({
      template: template!,
      date: "2026-04-27",
      values: {
        evidence_title: "完成算法计划证据",
        source_plan: "AI 日计划",
        evidence_status: "done",
        evidence_score: 85,
        plan_signals: ["algorithm", "project"],
        evidence_result: "完成两道计划内算法题，并补齐项目测试。",
        verification_method: "Vitest 通过，项目页面验收完成。",
        artifact_ref: "commit abc123 / project-report.md",
        next_gap: "还需要补一条复盘记录。",
      },
      userNotes: "来自趋势页补记入口。",
    });

    expect(payload).toMatchObject({
      date: "2026-04-27",
      recordType: "ai-plan-evidence",
      title: "完成算法计划证据",
      value: 85,
      unit: "%",
    });
    expect(payload.tags).toEqual(
      expect.arrayContaining([
        "ai",
        "plan-evidence",
        "evidence",
        "done",
        "algorithm",
        "project",
      ])
    );

    const parsed = parseStructuredCustomRecordNotes(payload.notes);
    expect(parsed.meta?.templateId).toBe("starter_ai_plan_evidence");
    expect(parsed.meta?.fieldValues.verification_method).toBe(
      "Vitest 通过，项目页面验收完成。"
    );
    expect(parsed.meta?.fieldValues.artifact_ref).toBe(
      "commit abc123 / project-report.md"
    );
    expect(parsed.plainNotes).toContain("来自趋势页补记入口");
  });

  it("builds AI governance and provider health records from starter templates", () => {
    const governanceSnapshotTemplate = getStarterCustomRecordTemplates().find(
      item => item.id === "starter_ai_governance_snapshot"
    );
    const governanceTemplate = getStarterCustomRecordTemplates().find(
      item => item.id === "starter_ai_governance_action_plan"
    );
    const providerTemplate = getStarterCustomRecordTemplates().find(
      item => item.id === "starter_ai_provider_health_report"
    );
    expect(governanceSnapshotTemplate).toBeTruthy();
    expect(governanceSnapshotTemplate?.fields.map(field => field.key)).toEqual(
      expect.arrayContaining([
        "action_count",
        "dismissed_action_count",
        "completed_action_count",
      ])
    );
    expect(governanceTemplate).toBeTruthy();
    expect(providerTemplate).toBeTruthy();

    const governancePayload = buildCustomRecordPayloadFromTemplate({
      template: governanceTemplate!,
      date: "2026-05-05",
      values: {
        plan_title: "处理高风险审批",
        issue_count: 3,
        priority: "critical",
        action_items: "1. 审批 workflow 草稿\n2. 复盘失败运行",
        acceptance_criteria: "审批队列清空，失败原因已记录。",
      },
      userNotes: "来自 Dashboard AI 治理概览。",
    });
    const providerPayload = buildCustomRecordPayloadFromTemplate({
      template: providerTemplate!,
      date: "2026-05-05",
      values: {
        report_title: "Provider 健康报告",
        unstable_providers: 1,
        provider_status: "watch",
        health_summary: "OpenAI 失败 1 次，Ollama 稳定。",
        baseline_context: "切换模型前基线。",
      },
      userNotes: "用于模型切换前后对比。",
    });

    expect(governancePayload).toMatchObject({
      recordType: "ai-governance-action-plan",
      title: "处理高风险审批",
      value: 3,
      unit: "items",
    });
    expect(governancePayload.tags).toEqual(
      expect.arrayContaining(["ai", "governance", "action-plan", "critical"])
    );
    expect(providerPayload).toMatchObject({
      recordType: "ai-provider-health-report",
      title: "Provider 健康报告",
      value: 1,
      unit: "providers",
    });
    expect(providerPayload.tags).toEqual(
      expect.arrayContaining([
        "ai",
        "provider",
        "governance",
        "health",
        "watch",
      ])
    );
  });

  it("stores and reads structured notes metadata", () => {
    const template = getStarterCustomRecordTemplates().find(
      item => item.id === "starter_workout"
    );
    expect(template).toBeTruthy();
    const payload = buildCustomRecordPayloadFromTemplate({
      template: template!,
      date: "2026-04-12",
      values: {
        workout_name: "夜跑",
        distance: 5,
        duration_minutes: 42,
        intensity: "medium",
      },
      userNotes: "状态不错",
    });

    const parsed = parseStructuredCustomRecordNotes(payload.notes);
    expect(parsed.plainNotes).toContain("状态不错");
    expect(parsed.meta?.templateId).toBe(template!.id);
    expect(parsed.meta?.fieldValues.duration_minutes).toBe(42);
  });

  it("merges missing starter templates into persisted template settings", () => {
    const parsed = parseCustomRecordTemplates(
      JSON.stringify([
        {
          id: "user_only_template",
          name: "自定义模板",
          description: "",
          recordType: "custom",
          defaultTitle: "自定义模板",
          defaultUnit: "",
          defaultTags: [],
          fields: [],
        },
      ])
    );

    expect(parsed.some(template => template.id === "user_only_template")).toBe(
      true
    );
    expect(
      parsed.some(template => template.id === "starter_ai_weekly_review")
    ).toBe(true);
  });

  it("builds and parses a template package", () => {
    const templates = getStarterCustomRecordTemplates();
    const templatePackage = buildCustomRecordTemplatePackage(
      templates,
      "2026-04-15T17:00:00.000Z"
    );
    const parsed = parseCustomRecordTemplatePackage(
      JSON.stringify(templatePackage)
    );

    expect(parsed.version).toBe(1);
    expect(parsed.source).toBe("YurriTime");
    expect(parsed.exportedAt).toBe("2026-04-15T17:00:00.000Z");
    expect(parsed.templates).toEqual(templates);
  });

  it("accepts legacy raw template arrays during package import", () => {
    const parsed = parseCustomRecordTemplatePackage(
      JSON.stringify([
        {
          id: "user_only_template",
          name: "体检记录",
          description: "记录检查指标",
          recordType: "health-check",
          defaultTitle: "体检记录",
          defaultUnit: "",
          defaultTags: ["health"],
          fields: [],
        },
      ])
    );

    expect(
      parsed.templates.some(template => template.id === "user_only_template")
    ).toBe(true);
    expect(
      parsed.templates.some(
        template => template.id === "starter_ai_monthly_review"
      )
    ).toBe(false);
  });

  it("merges imported templates by replacing duplicates and keeping unmatched current templates", () => {
    const currentTemplates = parseCustomRecordTemplates(
      JSON.stringify([
        {
          id: "shared_template",
          name: "旧版模板",
          description: "",
          recordType: "reading",
          defaultTitle: "旧版",
          defaultUnit: "pages",
          defaultTags: [],
          fields: [],
        },
        {
          id: "current_only_template",
          name: "仅当前存在",
          description: "",
          recordType: "habit",
          defaultTitle: "习惯",
          defaultUnit: "",
          defaultTags: [],
          fields: [],
        },
      ])
    );
    const importedTemplates = parseCustomRecordTemplates(
      JSON.stringify([
        {
          id: "shared_template",
          name: "新版模板",
          description: "导入后应覆盖旧版",
          recordType: "reading",
          defaultTitle: "新版",
          defaultUnit: "chapter",
          defaultTags: ["reading"],
          fields: [],
        },
      ])
    );

    const merged = mergeImportedCustomRecordTemplates({
      currentTemplates,
      importedTemplates,
      mode: "merge",
    });

    expect(
      merged.find(template => template.id === "shared_template")?.name
    ).toBe("新版模板");
    expect(
      merged.some(template => template.id === "current_only_template")
    ).toBe(true);
  });

  it("keeps current starter customizations when merging a legacy raw-array import", () => {
    const currentTemplates = parseCustomRecordTemplates(
      JSON.stringify([
        {
          id: "starter_expense",
          name: "我的开销流水",
          description: "保留本地自定义 starter",
          recordType: "expense",
          defaultTitle: "我的支出记录",
          defaultUnit: "cny",
          defaultTags: ["finance", "local"],
          fields: [],
        },
      ])
    );
    const importedPackage = parseCustomRecordTemplatePackage(
      JSON.stringify([
        {
          id: "user_only_template",
          name: "旅行清单",
          description: "",
          recordType: "travel",
          defaultTitle: "旅行记录",
          defaultUnit: "",
          defaultTags: ["travel"],
          fields: [],
        },
      ])
    );

    const merged = mergeImportedCustomRecordTemplates({
      currentTemplates,
      importedTemplates: importedPackage.templates,
      mode: "merge",
    });

    expect(
      merged.find(template => template.id === "starter_expense")?.name
    ).toBe("我的开销流水");
    expect(merged.some(template => template.id === "user_only_template")).toBe(
      true
    );
  });

  it("replaces current templates with imported templates and restores missing starter defaults", () => {
    const starterExpense = getStarterCustomRecordTemplates().find(
      template => template.id === "starter_expense"
    );
    expect(starterExpense).toBeTruthy();

    const currentTemplates = parseCustomRecordTemplates(
      JSON.stringify([
        {
          id: "starter_expense",
          name: "我的开销流水",
          description: "当前实例里改过的 starter 模板",
          recordType: "expense",
          defaultTitle: "我的支出记录",
          defaultUnit: "cny",
          defaultTags: ["finance", "local"],
          fields: [],
        },
        {
          id: "current_only_template",
          name: "当前独有模板",
          description: "",
          recordType: "habit",
          defaultTitle: "习惯",
          defaultUnit: "",
          defaultTags: [],
          fields: [],
        },
      ])
    );
    const importedPackage = parseCustomRecordTemplatePackage(
      JSON.stringify({
        version: 1,
        source: "YurriTime",
        exportedAt: "2026-04-20T09:00:00.000Z",
        templates: [
          {
            id: "imported_only_template",
            name: "导入模板",
            description: "replace 后应保留",
            recordType: "reading",
            defaultTitle: "阅读记录",
            defaultUnit: "pages",
            defaultTags: ["reading"],
            fields: [],
          },
        ],
      })
    );

    const replaced = mergeImportedCustomRecordTemplates({
      currentTemplates,
      importedTemplates: importedPackage.templates,
      mode: "replace",
    });

    expect(
      replaced.some(template => template.id === "current_only_template")
    ).toBe(false);
    expect(
      replaced.some(template => template.id === "imported_only_template")
    ).toBe(true);
    expect(
      replaced.find(template => template.id === "starter_expense")
    ).toMatchObject({
      name: starterExpense?.name,
      defaultUnit: starterExpense?.defaultUnit,
      defaultTags: starterExpense?.defaultTags,
    });
  });

  it("rejects duplicate template ids in imported packages", () => {
    expect(() =>
      parseCustomRecordTemplatePackage(
        JSON.stringify({
          version: 1,
          source: "YurriTime",
          exportedAt: "2026-04-15T17:00:00.000Z",
          templates: [
            {
              id: "duplicate_template",
              name: "模板 A",
              description: "",
              recordType: "project",
              defaultTitle: "",
              defaultUnit: "",
              defaultTags: [],
              fields: [],
            },
            {
              id: "duplicate_template",
              name: "模板 B",
              description: "",
              recordType: "reading",
              defaultTitle: "",
              defaultUnit: "",
              defaultTags: [],
              fields: [],
            },
          ],
        })
      )
    ).toThrow(/重复模板 ID/);
  });

  it("rejects duplicate field keys inside a template package", () => {
    expect(() =>
      parseCustomRecordTemplatePackage(
        JSON.stringify({
          version: 1,
          source: "YurriTime",
          exportedAt: "2026-04-15T17:00:00.000Z",
          templates: [
            {
              id: "template_with_duplicate_fields",
              name: "重复字段模板",
              description: "",
              recordType: "project",
              defaultTitle: "",
              defaultUnit: "",
              defaultTags: [],
              fields: [
                {
                  id: "field_1",
                  key: "status",
                  label: "状态一",
                  type: "text",
                  slot: "meta",
                  required: false,
                  placeholder: "",
                  defaultValue: "",
                  options: [],
                },
                {
                  id: "field_2",
                  key: "status",
                  label: "状态二",
                  type: "text",
                  slot: "meta",
                  required: false,
                  placeholder: "",
                  defaultValue: "",
                  options: [],
                },
              ],
            },
          ],
        })
      )
    ).toThrow(/重复字段 key/);
  });
});
