import { describe, expect, it } from "vitest";
import {
  applyAutomationRouteOverrides,
  canCreateAutomationRuleFromRecipe,
  createAutomationRuleFromRecipe,
  createAutomationRuleFromMemoryCard,
  createStarterAutomationRule,
  listMemoryAutomationTags,
} from "./aiAutomationRecipes";

describe("aiAutomationRecipes", () => {
  it("creates a workflow starter rule", () => {
    const rule = createStarterAutomationRule("workflow");

    expect(rule).toMatchObject({
      feature: "workflow",
      scheduleType: "weekly",
      weekday: 0,
      time: "21:00",
      workflowPeriod: "week",
      workflowHorizon: "week",
    });
    expect(rule.workflowObjective).toContain("恢复型计划");
  });

  it("creates memory-tag starter rules", () => {
    const sleepRule = createStarterAutomationRule("sleep-recovery");
    const insightRule = createStarterAutomationRule("insight-review");

    expect(sleepRule).toMatchObject({
      feature: "workflow",
      scheduleType: "daily",
      conditionType: "memory-tag-present",
      conditionTag: "sleep",
    });
    expect(insightRule).toMatchObject({
      feature: "review",
      scheduleType: "weekly",
      conditionType: "pinned-memory-tag-present",
      conditionTag: "insight",
    });
  });

  it("lists meaningful memory tags and creates rules from memory cards", () => {
    const tags = listMemoryAutomationTags({
      tags: ["ai", "sleep", "insight", "sleep"],
    });
    const workflowRule = createAutomationRuleFromMemoryCard(
      {
        title: "睡眠恢复记忆",
        summary: "最近几次晚睡后的恢复明显变差",
        tags,
        pinned: false,
        sourceFeature: "memory-query",
      },
      { tag: "sleep" }
    );
    const reviewRule = createAutomationRuleFromMemoryCard(
      {
        title: "核心洞察",
        summary: "当前训练节奏和睡眠波动高度相关",
        tags: ["insight"],
        pinned: true,
        sourceFeature: "review",
      },
      { tag: "insight" }
    );

    expect(tags).toEqual(["sleep", "insight"]);
    expect(workflowRule).toMatchObject({
      feature: "workflow",
      conditionType: "memory-tag-present",
      conditionTag: "sleep",
      scheduleType: "daily",
    });
    expect(reviewRule).toMatchObject({
      feature: "review",
      conditionType: "pinned-memory-tag-present",
      conditionTag: "insight",
      scheduleType: "weekly",
    });
  });

  it("applies route overrides onto starter automation rules", () => {
    const starter = createStarterAutomationRule("workflow");
    const overridden = applyAutomationRouteOverrides(starter, {
      label: "项目目标页 · 工作流规则",
      workflowPeriod: "month",
      workflowHorizon: "day",
      workflowObjective: "围绕项目目标页收口当前任务",
    });

    expect(overridden).toMatchObject({
      label: "项目目标页 · 工作流规则",
      workflowPeriod: "month",
      workflowHorizon: "day",
      workflowObjective: "围绕项目目标页收口当前任务",
    });
  });

  it("creates a weekly planning rule from a planning recipe", () => {
    const rule = createAutomationRuleFromRecipe({
      title: "AI 规划 · 下周恢复计划",
      feature: "planning",
      inputText: "week:把算法训练恢复到每周 5 天",
    });

    expect(rule).toMatchObject({
      feature: "planning",
      scheduleType: "weekly",
      weekday: 0,
      planHorizon: "week",
      planGoal: "把算法训练恢复到每周 5 天",
    });
  });

  it("creates an alerts rule from an alerts recipe", () => {
    const rule = createAutomationRuleFromRecipe({
      title: "AI Alerts · 夜间提醒",
      feature: "alerts",
      inputText: "alerts",
    });

    expect(rule).toMatchObject({
      feature: "alerts",
      scheduleType: "daily",
      time: "21:00",
    });
  });

  it("rejects non-automatable recipes", () => {
    expect(
      canCreateAutomationRuleFromRecipe({
        feature: "memory-query",
        inputText: "我最近最容易睡不好的原因是什么？",
      })
    ).toBe(false);

    expect(
      createAutomationRuleFromRecipe({
        title: "数据问答",
        feature: "memory-query",
        inputText: "我最近最容易睡不好的原因是什么？",
      })
    ).toBeNull();
  });
});
