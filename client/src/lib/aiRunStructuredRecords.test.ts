import { describe, expect, it } from "vitest";
import type { AiRunRecord } from "@shared/ai";
import {
  canCreateCustomRecordFromAiRun,
  createCustomRecordPayloadFromAiRun,
  getAiRunSourceIdFromStructuredRecord,
  getAiRunStructuredRecordLabel,
  listCapturedAiRunStructuredRecordIds,
} from "./aiRunStructuredRecords";
import { parseStructuredCustomRecordNotes } from "./customRecordTemplates";

const provider: AiRunRecord["provider"] = {
  providerType: "openai-chat-completions",
  providerLabel: "OpenAI",
  baseUrl: "https://api.openai.com/v1",
  model: "gpt-4o-mini",
  configFingerprint: "test",
};

function createRun(overrides: Partial<AiRunRecord>): AiRunRecord {
  return {
    id: "run_test",
    feature: "review",
    status: "completed",
    createdAt: "2026-05-01T09:30:00.000Z",
    updatedAt: "2026-05-01T09:31:00.000Z",
    confirmedAt: null,
    undoneAt: null,
    inputText: "week:",
    summary: "",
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

describe("aiRunStructuredRecords", () => {
  it("creates a structured weekly review custom record from an AI run", () => {
    const run = createRun({
      id: "run_review_week",
      inputText: "week:睡眠波动",
      summary: "最近一周睡眠有两次明显下探。",
      responseText: "结论：晚间训练后睡眠波动更明显。\n建议：提前结束训练。",
    });

    const payload = createCustomRecordPayloadFromAiRun(run);
    const parsedNotes = parseStructuredCustomRecordNotes(payload?.notes);

    expect(canCreateCustomRecordFromAiRun(run)).toBe(true);
    expect(getAiRunStructuredRecordLabel(run)).toBe("保存为周复盘记录");
    expect(payload).toMatchObject({
      date: "2026-05-01",
      recordType: "ai-weekly-review",
      title: "AI 周复盘 2026-05-01",
      value: null,
    });
    expect(payload?.tags).toEqual(
      expect.arrayContaining(["ai", "review", "week", "睡眠波动"])
    );
    expect(parsedNotes.meta).toMatchObject({
      templateId: "starter_ai_weekly_review",
      fieldValues: {
        focus: "睡眠波动",
        source_run_id: "run_review_week",
      },
    });
    expect(parsedNotes.plainNotes).toContain("AI 输出");
    expect(parsedNotes.plainNotes).toContain("晚间训练后睡眠波动");
  });

  it("maps monthly review runs to the monthly review template", () => {
    const payload = createCustomRecordPayloadFromAiRun(
      createRun({
        id: "run_review_month",
        inputText: "month:项目推进",
        responseText: "本月主线推进稳定，但复盘密度偏低。",
      })
    );

    const parsedNotes = parseStructuredCustomRecordNotes(payload?.notes);

    expect(payload).toMatchObject({
      recordType: "ai-monthly-review",
      title: "AI 月复盘 2026-05-01",
    });
    expect(parsedNotes.meta?.templateId).toBe("starter_ai_monthly_review");
    expect(parsedNotes.meta?.fieldValues.focus).toBe("项目推进");
  });

  it("creates a structured daily plan record from a planning preview run", () => {
    const run = createRun({
      id: "run_plan_day",
      feature: "planning",
      status: "preview_ready",
      inputText: "day:补齐复盘并整理明天任务",
      summary: "生成 2 个待确认动作。",
      warnings: ["计划会新增自定义记录，请确认后再写入。"],
      operations: [
        {
          kind: "addCustomRecord",
          data: {
            date: "2026-05-01",
            recordType: "project",
            title: "执行偏差复盘",
            value: null,
            unit: "",
            tags: ["review"],
            notes: "今天先做偏差记录。",
          },
        },
        {
          kind: "setDailyGoal",
          data: {
            date: "2026-05-02",
            targetProblems: 2,
          },
        },
      ],
      responseText: JSON.stringify({
        summary: "生成 2 个待确认动作。",
        operations: [],
      }),
    });

    const payload = createCustomRecordPayloadFromAiRun(run);
    const parsedNotes = parseStructuredCustomRecordNotes(payload?.notes);

    expect(payload).toMatchObject({
      date: "2026-05-01",
      recordType: "ai-daily-plan",
      title: "AI 日计划 2026-05-01",
    });
    expect(payload?.tags).toEqual(
      expect.arrayContaining(["ai", "plan", "day", "补齐复盘并整理明天任务"])
    );
    expect(parsedNotes.meta).toMatchObject({
      templateId: "starter_ai_daily_plan",
      fieldValues: {
        goal: "补齐复盘并整理明天任务",
        source_run_id: "run_plan_day",
      },
    });
    expect(parsedNotes.plainNotes).toContain("草稿操作");
    expect(parsedNotes.plainNotes).toContain("自定义记录 · 执行偏差复盘");
    expect(parsedNotes.plainNotes).not.toContain('"operations"');
  });

  it("creates a structured AI plan refinement record from follow-up planning runs", () => {
    const run = createRun({
      id: "run_plan_refinement",
      feature: "planning",
      status: "preview_ready",
      inputText:
        "week:根据最近 AI 计划复查结果，修正下一步计划并补齐执行证据。",
      summary: "生成 1 个修正计划草稿。",
      operations: [
        {
          kind: "addCustomRecord",
          data: {
            date: "2026-05-01",
            recordType: "project",
            title: "补齐执行证据",
            value: null,
            unit: "",
            tags: ["project", "evidence"],
            notes: "把复查后的修正动作落实到项目记录。",
          },
        },
      ],
      responseText: JSON.stringify({
        summary: "生成 1 个修正计划草稿。",
        operations: [],
      }),
    });

    const payload = createCustomRecordPayloadFromAiRun(run);
    const parsedNotes = parseStructuredCustomRecordNotes(payload?.notes);

    expect(getAiRunStructuredRecordLabel(run)).toBe("保存为修正计划记录");
    expect(payload).toMatchObject({
      date: "2026-05-01",
      recordType: "ai-plan-refinement",
      title: "AI 修正计划 2026-05-01",
      value: null,
    });
    expect(payload?.tags).toEqual(
      expect.arrayContaining([
        "ai",
        "plan",
        "refinement",
        "week",
        "根据最近 AI 计划复查结果，修正下一步计划并补齐执行证据。",
      ])
    );
    expect(parsedNotes.meta).toMatchObject({
      templateId: "starter_ai_plan_refinement",
      fieldValues: {
        goal: "根据最近 AI 计划复查结果，修正下一步计划并补齐执行证据。",
        horizon: "week",
        refinement_reason: "AI 计划复查",
        refinement_context:
          "根据最近 AI 计划复查结果，修正下一步计划并补齐执行证据。",
        source_run_id: "run_plan_refinement",
      },
    });
    expect(parsedNotes.plainNotes).toContain("草稿操作");
    expect(parsedNotes.plainNotes).toContain("补齐执行证据");
  });

  it("keeps multiline AI plan refinement context out of tags", () => {
    const run = createRun({
      id: "run_plan_refinement_context",
      feature: "planning",
      status: "preview_ready",
      inputText: [
        "week:根据最近 AI 计划复查结果，修正下一步计划并补齐执行证据。",
        "最新计划：AI 周计划（2026-05-01）",
        "最新执行证据：AI 执行证据：完成后端整理（2026-05-02）",
        "执行状态：active；证据质量：partial；评分：70；对齐率：67%。",
      ].join("\n"),
      responseText: "生成修正计划。",
    });

    const payload = createCustomRecordPayloadFromAiRun(run);
    const parsedNotes = parseStructuredCustomRecordNotes(payload?.notes);

    expect(payload?.tags).toEqual(
      expect.arrayContaining([
        "ai",
        "plan",
        "refinement",
        "week",
        "根据最近 AI 计划复查结果，修正下一步计划并补齐执行证据。",
      ])
    );
    expect(payload?.tags.every(tag => !tag.includes("\n"))).toBe(true);
    expect(parsedNotes.meta?.fieldValues).toMatchObject({
      goal: "根据最近 AI 计划复查结果，修正下一步计划并补齐执行证据。",
      refinement_context: expect.stringContaining("最新执行证据"),
      source_run_id: "run_plan_refinement_context",
    });
  });

  it("creates a structured AI plan follow-up review from a memory query run", () => {
    const run = createRun({
      id: "run_plan_followup_review",
      feature: "memory-query",
      inputText: [
        "请复查我最近 AI 计划的执行证据，判断计划是否真的被推进，并给出下一步修正建议。",
        "计划：AI 周计划 2026-05-01（2026-05-01）",
        "执行状态：active",
        "证据质量：partial，评分 70，对齐率 50%。",
        "后续记录：2 条，其中对齐 1 条，未匹配 1 条。",
        "计划信号：project、backend",
        "匹配信号：project",
        "最新跟进：后端整理 · project · 2026-05-01",
        "请输出：1）哪些证据支持计划确实推进；2）哪些记录可能只是旁路活动；3）今天最小可执行修正动作；4）接下来应该补充哪些记录来提高证据质量。",
      ].join("\n"),
      summary: "计划执行证据部分对齐，后端推进有效但旁路活动偏多。",
      responseText:
        "1）后端整理支持项目推进。\n2）部分生活记录不直接支持计划。\n3）今天先补一条后端验证记录。",
    });

    const payload = createCustomRecordPayloadFromAiRun(run);
    const parsedNotes = parseStructuredCustomRecordNotes(payload?.notes);

    expect(canCreateCustomRecordFromAiRun(run)).toBe(true);
    expect(getAiRunStructuredRecordLabel(run)).toBe("保存为计划复查记录");
    expect(payload).toMatchObject({
      date: "2026-05-01",
      recordType: "ai-plan-followup-review",
      title: "AI 计划复查 2026-05-01",
      value: 50,
      unit: "%",
    });
    expect(payload?.tags).toEqual(
      expect.arrayContaining([
        "ai",
        "review",
        "plan-followup",
        "active",
        "partial",
        "project",
        "backend",
      ])
    );
    expect(parsedNotes.meta).toMatchObject({
      templateId: "starter_ai_plan_followup_review",
      fieldValues: {
        source_plan: "AI 周计划 2026-05-01",
        plan_status: "active",
        evidence_quality: "partial",
        evidence_score: 70,
        alignment_rate: 50,
        follow_up_records: 2,
        aligned_records: 1,
        unmatched_records: 1,
        plan_signals: ["project", "backend"],
        matching_signals: ["project"],
        source_run_id: "run_plan_followup_review",
      },
    });
    expect(parsedNotes.plainNotes).toContain("AI 输出");
    expect(parsedNotes.plainNotes).toContain("后端验证记录");
  });

  it("creates a structured AI plan follow-up review from explicit evidence review questions", () => {
    const run = createRun({
      id: "run_explicit_evidence_review",
      feature: "memory-query",
      inputText: [
        "请复查我最近 AI 计划后的显式执行证据，判断这些证据是否足以说明计划被推进，并给出下一步修正。",
        "最近计划：AI 周计划 2026-05-01 · ai-weekly-plan · 2026-05-01",
        "最新执行证据：AI 执行证据：完成后端整理 · ai-plan-evidence · 2026-05-02",
        "后续记录：3 条；显式执行证据：1 条；对齐率：67%。",
        "计划信号：project、backend",
        "请输出：1）证据是否覆盖计划信号；2）还缺哪些证据；3）今天最小修正动作；4）是否需要转成新修正计划。",
      ].join("\n"),
      summary:
        "显式执行证据覆盖了 project/backend 的主要方向，但仍缺验证记录。",
      responseText:
        "1）证据基本覆盖计划信号。\n2）还缺测试验证。\n3）今天补一条验证记录。\n4）需要转成修正计划。",
    });

    const payload = createCustomRecordPayloadFromAiRun(run);
    const parsedNotes = parseStructuredCustomRecordNotes(payload?.notes);

    expect(canCreateCustomRecordFromAiRun(run)).toBe(true);
    expect(getAiRunStructuredRecordLabel(run)).toBe("保存为计划复查记录");
    expect(payload).toMatchObject({
      recordType: "ai-plan-followup-review",
      title: "AI 计划复查 2026-05-01",
      value: 67,
      unit: "%",
    });
    expect(payload?.tags).toEqual(
      expect.arrayContaining([
        "ai",
        "review",
        "plan-followup",
        "active",
        "partial",
        "project",
        "backend",
      ])
    );
    expect(parsedNotes.meta).toMatchObject({
      templateId: "starter_ai_plan_followup_review",
      fieldValues: {
        source_plan: "AI 周计划 2026-05-01",
        plan_status: "active",
        evidence_quality: "partial",
        alignment_rate: 67,
        follow_up_records: 3,
        plan_signals: ["project", "backend"],
        matching_signals: ["project", "backend"],
        source_run_id: "run_explicit_evidence_review",
      },
    });
    expect(parsedNotes.plainNotes).toContain("需要转成修正计划");
  });

  it("rejects unsupported or empty runs", () => {
    expect(
      createCustomRecordPayloadFromAiRun(
        createRun({
          feature: "memory-query",
          inputText: "最近状态如何？",
          responseText: "状态稳定。",
        })
      )
    ).toBeNull();

    expect(
      canCreateCustomRecordFromAiRun(
        createRun({
          id: "empty_review",
          inputText: "week:",
          responseText: null,
          summary: "",
        })
      )
    ).toBe(false);
  });

  it("extracts captured source run ids from structured custom records", () => {
    const payload = createCustomRecordPayloadFromAiRun(
      createRun({
        id: "run_review_saved",
        inputText: "week:节奏",
        responseText: "本周节奏较稳定。",
      })
    );

    expect(getAiRunSourceIdFromStructuredRecord(payload!)).toBe(
      "run_review_saved"
    );
    expect(
      listCapturedAiRunStructuredRecordIds([
        payload!,
        { notes: "普通非结构化记录" },
      ]).has("run_review_saved")
    ).toBe(true);
  });
});
