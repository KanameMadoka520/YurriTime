import type { AutomationRule } from "@shared/automation";
import type { AiMemoryCard } from "@shared/aiMemory";
import { parseAiRunReplayPlan } from "./aiRunReplay";
import type { AiRunRecipe } from "./aiWorkspace";

export type AutomationStarterKind =
  | "alerts"
  | "review"
  | "planning"
  | "workflow"
  | "sleep-recovery"
  | "insight-review";

export type AutomationRouteOverrides = Partial<
  Pick<
    AutomationRule,
    | "label"
    | "reviewPeriod"
    | "focus"
    | "planHorizon"
    | "planGoal"
    | "workflowPeriod"
    | "workflowHorizon"
    | "workflowObjective"
  >
>;

function createId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function nowIso() {
  return new Date().toISOString();
}

function normalizeMemoryAutomationTag(value: string) {
  return value.trim().toLowerCase();
}

const GENERIC_MEMORY_TAGS = new Set(["ai", "record"]);
const REVIEW_MEMORY_TAGS = new Set(["insight", "review", "memory"]);
const WORKFLOW_MEMORY_TAGS = new Set([
  "sleep",
  "workflow",
  "recovery",
  "habit",
  "routine",
]);
const PLANNING_MEMORY_TAGS = new Set(["plan", "goal", "project"]);
const ALERT_MEMORY_TAGS = new Set(["alert", "risk"]);

export function listMemoryAutomationTags(
  card: Pick<AiMemoryCard, "tags">
): string[] {
  const normalizedTags = Array.from(
    new Set(
      card.tags.map(tag => normalizeMemoryAutomationTag(tag)).filter(Boolean)
    )
  );
  const meaningfulTags = normalizedTags.filter(
    tag => !GENERIC_MEMORY_TAGS.has(tag)
  );

  return meaningfulTags.length > 0 ? meaningfulTags : normalizedTags;
}

function createMemoryRuleLabel(
  tag: string,
  card: Pick<AiMemoryCard, "title">,
  suffix: string
) {
  const title =
    card.title.length > 18 ? `${card.title.slice(0, 18)}...` : card.title;
  return `${tag} · ${title} · ${suffix}`;
}

function inferMemoryRuleFeature(
  tag: string,
  card: Pick<AiMemoryCard, "sourceFeature">
) {
  if (WORKFLOW_MEMORY_TAGS.has(tag)) return "workflow" as const;
  if (REVIEW_MEMORY_TAGS.has(tag)) return "review" as const;
  if (PLANNING_MEMORY_TAGS.has(tag)) return "planning" as const;
  if (ALERT_MEMORY_TAGS.has(tag)) return "alerts" as const;

  switch (card.sourceFeature) {
    case "workflow":
      return "workflow" as const;
    case "planning":
      return "planning" as const;
    case "review":
    case "memory-query":
      return "review" as const;
    case "alerts":
      return "alerts" as const;
    default:
      return "alerts" as const;
  }
}

export function createStarterAutomationRule(kind: AutomationStarterKind) {
  const now = nowIso();

  switch (kind) {
    case "review":
      return {
        id: createId("rule"),
        label: "周日周复盘",
        enabled: true,
        feature: "review",
        scheduleType: "weekly",
        time: "20:30",
        weekday: 0,
        conditionType: "none",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: now,
        updatedAt: now,
        lastTriggeredAt: null,
        lastCompletedAt: null,
      } satisfies AutomationRule;
    case "planning":
      return {
        id: createId("rule"),
        label: "周日周规划",
        enabled: true,
        feature: "planning",
        scheduleType: "weekly",
        time: "20:45",
        weekday: 0,
        conditionType: "none",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "根据最近状态，为下一周生成可执行的计划草稿",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: now,
        updatedAt: now,
        lastTriggeredAt: null,
        lastCompletedAt: null,
      } satisfies AutomationRule;
    case "workflow":
      return {
        id: createId("rule"),
        label: "周日晚恢复计划",
        enabled: true,
        feature: "workflow",
        scheduleType: "weekly",
        time: "21:00",
        weekday: 0,
        conditionType: "none",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "根据最近状态，自动生成下一周的恢复型计划",
        createdAt: now,
        updatedAt: now,
        lastTriggeredAt: null,
        lastCompletedAt: null,
      } satisfies AutomationRule;
    case "sleep-recovery":
      return {
        id: createId("rule"),
        label: "睡眠记忆触发恢复工作流",
        enabled: true,
        feature: "workflow",
        scheduleType: "daily",
        time: "21:30",
        weekday: null,
        conditionType: "memory-tag-present",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "sleep",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "day",
        workflowObjective:
          "当 sleep 相关记忆仍在活跃时，生成今晚恢复动作和明天的节奏建议",
        createdAt: now,
        updatedAt: now,
        lastTriggeredAt: null,
        lastCompletedAt: null,
      } satisfies AutomationRule;
    case "insight-review":
      return {
        id: createId("rule"),
        label: "置顶洞察触发周复盘",
        enabled: true,
        feature: "review",
        scheduleType: "weekly",
        time: "20:30",
        weekday: 0,
        conditionType: "pinned-memory-tag-present",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "insight",
        reviewPeriod: "week",
        focus: "围绕置顶 insight 记忆，复查这些结论是否仍成立",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: now,
        updatedAt: now,
        lastTriggeredAt: null,
        lastCompletedAt: null,
      } satisfies AutomationRule;
    case "alerts":
    default:
      return {
        id: createId("rule"),
        label: "每日 AI Alerts",
        enabled: true,
        feature: "alerts",
        scheduleType: "daily",
        time: "21:00",
        weekday: null,
        conditionType: "none",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: now,
        updatedAt: now,
        lastTriggeredAt: null,
        lastCompletedAt: null,
      } satisfies AutomationRule;
  }
}

export function applyAutomationRouteOverrides(
  rule: AutomationRule,
  overrides: AutomationRouteOverrides
) {
  return {
    ...rule,
    label: overrides.label?.trim() || rule.label,
    reviewPeriod: overrides.reviewPeriod ?? rule.reviewPeriod,
    focus: overrides.focus?.trim() || rule.focus,
    planHorizon: overrides.planHorizon ?? rule.planHorizon,
    planGoal: overrides.planGoal?.trim() || rule.planGoal,
    workflowPeriod: overrides.workflowPeriod ?? rule.workflowPeriod,
    workflowHorizon: overrides.workflowHorizon ?? rule.workflowHorizon,
    workflowObjective:
      overrides.workflowObjective?.trim() || rule.workflowObjective,
  } satisfies AutomationRule;
}

export function createAutomationRuleFromMemoryCard(
  card: Pick<
    AiMemoryCard,
    "title" | "summary" | "tags" | "pinned" | "sourceFeature"
  >,
  options?: { tag?: string }
): AutomationRule | null {
  const now = nowIso();
  const fallbackTag = listMemoryAutomationTags(card)[0] ?? "";
  const selectedTag = normalizeMemoryAutomationTag(options?.tag ?? fallbackTag);
  if (!selectedTag) return null;

  const conditionType = card.pinned
    ? "pinned-memory-tag-present"
    : "memory-tag-present";
  const feature = inferMemoryRuleFeature(selectedTag, card);

  switch (feature) {
    case "review":
      return {
        id: createId("rule"),
        label: createMemoryRuleLabel(selectedTag, card, "复查"),
        enabled: true,
        feature: "review",
        scheduleType: "weekly",
        time: "20:30",
        weekday: 0,
        conditionType,
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: selectedTag,
        reviewPeriod: "week",
        focus: `围绕记忆「${card.title}」复查：${card.summary}`,
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: now,
        updatedAt: now,
        lastTriggeredAt: null,
        lastCompletedAt: null,
      };
    case "planning":
      return {
        id: createId("rule"),
        label: createMemoryRuleLabel(selectedTag, card, "计划"),
        enabled: true,
        feature: "planning",
        scheduleType: "weekly",
        time: "20:45",
        weekday: 0,
        conditionType,
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: selectedTag,
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: `围绕记忆「${card.title}」与标签 ${selectedTag}，生成下一周的可执行计划。背景：${card.summary}`,
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: now,
        updatedAt: now,
        lastTriggeredAt: null,
        lastCompletedAt: null,
      };
    case "workflow":
      return {
        id: createId("rule"),
        label: createMemoryRuleLabel(selectedTag, card, "工作流"),
        enabled: true,
        feature: "workflow",
        scheduleType: "daily",
        time: "21:30",
        weekday: null,
        conditionType,
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: selectedTag,
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "day",
        workflowObjective: `围绕记忆「${card.title}」生成下一步动作。背景：${card.summary}`,
        createdAt: now,
        updatedAt: now,
        lastTriggeredAt: null,
        lastCompletedAt: null,
      };
    case "alerts":
    default:
      return {
        id: createId("rule"),
        label: createMemoryRuleLabel(selectedTag, card, "提醒"),
        enabled: true,
        feature: "alerts",
        scheduleType: "daily",
        time: "21:00",
        weekday: null,
        conditionType,
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: selectedTag,
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: now,
        updatedAt: now,
        lastTriggeredAt: null,
        lastCompletedAt: null,
      };
  }
}

export function canCreateAutomationRuleFromRecipe(
  recipe: Pick<AiRunRecipe, "feature" | "inputText">
) {
  const replayPlan = parseAiRunReplayPlan(recipe);
  if (!replayPlan) return false;

  return (
    replayPlan.feature === "alerts" ||
    replayPlan.feature === "review" ||
    replayPlan.feature === "planning" ||
    replayPlan.feature === "workflow"
  );
}

export function createAutomationRuleFromRecipe(
  recipe: Pick<AiRunRecipe, "title" | "feature" | "inputText">
): AutomationRule | null {
  const replayPlan = parseAiRunReplayPlan(recipe);
  const now = nowIso();

  if (!replayPlan) return null;

  switch (replayPlan.feature) {
    case "alerts":
      return {
        id: createId("rule"),
        label: recipe.title,
        enabled: true,
        feature: "alerts",
        scheduleType: "daily",
        time: "21:00",
        weekday: null,
        conditionType: "none",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: now,
        updatedAt: now,
        lastTriggeredAt: null,
        lastCompletedAt: null,
      };
    case "review":
      return {
        id: createId("rule"),
        label: recipe.title,
        enabled: true,
        feature: "review",
        scheduleType: "weekly",
        time: "20:30",
        weekday: 0,
        conditionType: "none",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: replayPlan.reviewPeriod,
        focus: replayPlan.reviewFocus,
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: now,
        updatedAt: now,
        lastTriggeredAt: null,
        lastCompletedAt: null,
      };
    case "planning":
      return {
        id: createId("rule"),
        label: recipe.title,
        enabled: true,
        feature: "planning",
        scheduleType: "weekly",
        time: "20:45",
        weekday: 0,
        conditionType: "none",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: replayPlan.planHorizon,
        planGoal: replayPlan.planGoal,
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: "",
        createdAt: now,
        updatedAt: now,
        lastTriggeredAt: null,
        lastCompletedAt: null,
      };
    case "workflow":
      return {
        id: createId("rule"),
        label: recipe.title,
        enabled: true,
        feature: "workflow",
        scheduleType: "weekly",
        time: "21:00",
        weekday: 0,
        conditionType: "none",
        conditionThreshold: 1,
        conditionWindow: "today",
        conditionTag: "",
        reviewPeriod: "week",
        focus: "",
        planHorizon: "week",
        planGoal: "",
        workflowPeriod: replayPlan.workflowPeriod,
        workflowHorizon: replayPlan.workflowHorizon,
        workflowObjective: replayPlan.workflowObjective,
        createdAt: now,
        updatedAt: now,
        lastTriggeredAt: null,
        lastCompletedAt: null,
      };
    default:
      return null;
  }
}
