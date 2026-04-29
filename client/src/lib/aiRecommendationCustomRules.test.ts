import { describe, expect, it, vi } from "vitest";
import {
  AI_PLAYBOOK_CUSTOM_RECOMMENDATION_RULE_TEMPLATES,
  deleteAiPlaybookCustomRecommendationRule,
  evaluateAiPlaybookCustomRecommendationRule,
  formatAiPlaybookCustomRecommendationRuleConditions,
  listAiPlaybookCustomRecommendationRuleEvaluations,
  mergeAiPlaybookCustomRecommendationRules,
  parseAiPlaybookCustomRecommendationRules,
  previewAiPlaybookCustomRecommendationRulesImport,
  serializeAiPlaybookCustomRecommendationRules,
  toggleAiPlaybookCustomRecommendationRule,
  upsertAiPlaybookCustomRecommendationRule,
} from "./aiRecommendationCustomRules";

const NOW = "2026-04-30T10:00:00.000Z";
const LATER = "2026-04-30T11:00:00.000Z";
const VALID_IDS = ["quick-ai-memory", "quick-project-plan"];

describe("aiRecommendationCustomRules", () => {
  it("parses only valid custom recommendation rules", () => {
    const raw = JSON.stringify([
      {
        id: "rule-1",
        actionId: "quick-ai-memory",
        label: "  复盘优先  ",
        score: 33.8,
        enabled: true,
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: "rule-invalid-action",
        actionId: "missing-action",
        label: "bad",
        score: 80,
        enabled: true,
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: "rule-invalid-date",
        actionId: "quick-project-plan",
        label: "bad date",
        score: 80,
        enabled: true,
        createdAt: "not-a-date",
        updatedAt: NOW,
      },
    ]);

    expect(
      parseAiPlaybookCustomRecommendationRules(raw, { validIds: VALID_IDS })
    ).toEqual([
      {
        id: "rule-1",
        actionId: "quick-ai-memory",
        label: "复盘优先",
        score: 34,
        enabled: true,
        createdAt: NOW,
        updatedAt: NOW,
      },
    ]);
  });

  it("upserts, serializes, toggles, and deletes rules safely", () => {
    vi.spyOn(crypto, "randomUUID").mockReturnValue(
      "12345678-1234-4234-9234-123456789abc"
    );

    const created = upsertAiPlaybookCustomRecommendationRule(
      [],
      {
        actionId: "quick-project-plan",
        label: "项目优先",
        score: 200,
      },
      { validIds: VALID_IDS, now: NOW }
    );

    expect(created).toEqual([
      {
        id: "custom-rule-molbbr40-12345678",
        actionId: "quick-project-plan",
        label: "项目优先",
        score: 120,
        enabled: true,
        createdAt: NOW,
        updatedAt: NOW,
      },
    ]);
    expect(
      serializeAiPlaybookCustomRecommendationRules(created, {
        validIds: VALID_IDS,
      })
    ).toBe(JSON.stringify(created));

    const updated = upsertAiPlaybookCustomRecommendationRule(
      created,
      {
        id: created[0].id,
        actionId: "quick-ai-memory",
        label: "趋势问答",
        score: "42",
        enabled: false,
      },
      { validIds: VALID_IDS, now: LATER }
    );

    expect(updated[0]).toMatchObject({
      id: created[0].id,
      actionId: "quick-ai-memory",
      label: "趋势问答",
      score: 42,
      enabled: false,
      createdAt: NOW,
      updatedAt: LATER,
    });

    expect(
      toggleAiPlaybookCustomRecommendationRule(updated, created[0].id, {
        validIds: VALID_IDS,
        now: LATER,
      })[0]
    ).toMatchObject({ enabled: true, updatedAt: LATER });
    expect(
      deleteAiPlaybookCustomRecommendationRule(updated, created[0].id, {
        validIds: VALID_IDS,
      })
    ).toEqual([]);
  });

  it("ignores upserts for unknown action ids", () => {
    expect(
      upsertAiPlaybookCustomRecommendationRule(
        [],
        {
          actionId: "missing-action",
          label: "bad",
          score: 40,
        },
        { validIds: VALID_IDS, now: NOW }
      )
    ).toEqual([]);
  });

  it("normalizes weekday and record-type conditions", () => {
    const raw = JSON.stringify([
      {
        id: "rule-conditioned",
        actionId: "quick-project-plan",
        label: "项目条件",
        score: 64,
        enabled: true,
        conditions: {
          weekdays: [1, "5", 9, 1],
          recordTypes: [" project ", "health", "project", ""],
          minRecentRecords: "2",
        },
        createdAt: NOW,
        updatedAt: NOW,
      },
    ]);

    expect(
      parseAiPlaybookCustomRecommendationRules(raw, { validIds: VALID_IDS })
    ).toEqual([
      {
        id: "rule-conditioned",
        actionId: "quick-project-plan",
        label: "项目条件",
        score: 64,
        enabled: true,
        conditions: {
          weekdays: [1, 5],
          recordTypes: ["project", "health"],
          minRecentRecords: 2,
        },
        createdAt: NOW,
        updatedAt: NOW,
      },
    ]);
    expect(
      formatAiPlaybookCustomRecommendationRuleConditions({
        weekdays: [1, 5],
        recordTypes: ["project"],
        minRecentRecords: 2,
      })
    ).toBe("星期：周一、周五；记录类型：project；最近 7 天至少 2 条记录");
  });

  it("evaluates conditioned rules against current weekday and recent records", () => {
    const rule = {
      id: "rule-project",
      actionId: "quick-project-plan",
      label: "项目记录触发",
      score: 88,
      enabled: true,
      conditions: { weekdays: [1], recordTypes: ["project"], minRecentRecords: 2 },
      createdAt: NOW,
      updatedAt: NOW,
    };

    expect(
      evaluateAiPlaybookCustomRecommendationRule(rule, {
        now: "2026-04-20T10:00:00.000Z",
        customRecords: [
          { date: "2026-04-20", recordType: "project" },
          { date: "2026-04-19", recordType: "project" },
        ],
      })
    ).toMatchObject({
      active: true,
      matchedRecentRecordCount: 2,
      reason: "条件满足：星期：周一；记录类型：project；最近 7 天至少 2 条记录。",
    });
    expect(
      evaluateAiPlaybookCustomRecommendationRule(rule, {
        now: "2026-04-21T10:00:00.000Z",
        customRecords: [
          { date: "2026-04-21", recordType: "project" },
          { date: "2026-04-20", recordType: "project" },
        ],
      }).reason
    ).toContain("不符合条件");
    expect(
      listAiPlaybookCustomRecommendationRuleEvaluations([rule], {
        now: "2026-04-20T10:00:00.000Z",
        customRecords: [{ date: "2026-04-20", recordType: "project" }],
      })[0]
    ).toMatchObject({
      active: false,
      matchedRecentRecordCount: 1,
    });
  });

  it("previews imports, merges rules, and exposes starter templates", () => {
    const existing = parseAiPlaybookCustomRecommendationRules(
      JSON.stringify([
        {
          id: "rule-existing",
          actionId: "quick-ai-memory",
          label: "趋势优先",
          score: 40,
          enabled: true,
          createdAt: NOW,
          updatedAt: NOW,
        },
      ]),
      { validIds: VALID_IDS }
    );
    const incoming = parseAiPlaybookCustomRecommendationRules(
      JSON.stringify([
        {
          id: "rule-imported",
          actionId: "quick-project-plan",
          label: "项目优先",
          score: 70,
          enabled: true,
          createdAt: NOW,
          updatedAt: NOW,
        },
      ]),
      { validIds: VALID_IDS }
    );
    const preview = previewAiPlaybookCustomRecommendationRulesImport(
      JSON.stringify(incoming),
      { validIds: VALID_IDS }
    );

    expect(preview).toMatchObject({
      status: "valid",
      rules: incoming,
    });
    expect(
      previewAiPlaybookCustomRecommendationRulesImport("{bad", {
        validIds: VALID_IDS,
      }).status
    ).toBe("invalid");
    expect(
      mergeAiPlaybookCustomRecommendationRules(existing, incoming, {
        validIds: VALID_IDS,
      }).map(rule => rule.id)
    ).toEqual(["rule-imported", "rule-existing"]);
    expect(
      AI_PLAYBOOK_CUSTOM_RECOMMENDATION_RULE_TEMPLATES.map(
        template => template.id
      )
    ).toEqual(["monday-project-plan", "friday-review", "project-records-plan"]);
  });
});
