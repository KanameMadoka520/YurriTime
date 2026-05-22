import { useEffect, useMemo, useRef, useState } from "react";
import {
  automationConditionTypeSchema,
  type AutomationDiagnostics,
  type AutomationEvaluationRecord,
  type AutomationJobRecord,
  type AutomationRule,
} from "@shared/automation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createStarterAutomationRule } from "@/lib/aiAutomationRecipes";
import { buildAiAssistantHref } from "@/lib/aiAssistantRoute";
import { buildAiRunLogHref } from "@/lib/aiRunLogRoute";
import { formatRunTime } from "@/lib/aiDisplay";
import {
  AlarmClockCheck,
  Bot,
  Play,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Link } from "wouter";
import {
  buildAutomationRuleHealthSummaries,
  buildAutomationOperationsOverview,
  buildAutomationEvaluationOverview,
  buildAutomationJobOverview,
  buildAutomationHistoryState,
  formatAutomationEvaluationConditionConfig,
  formatAutomationEvaluationOutcomeLabel,
  formatAutomationConditionTypeLabel,
  formatAutomationFeatureLabel,
  formatAutomationRuleHealthStateLabel,
  formatAutomationRuleCondition,
  formatAutomationRuleObjective,
  formatAutomationRuleSchedule,
  matchesAutomationJobSearch,
  resolveAutomationEvaluationProjectSource,
  resolveAutomationJobProjectSource,
  resolveAutomationRuleProjectSource,
  supportsAutomationConditionTag,
  supportsAutomationConditionThreshold,
  supportsAutomationConditionWindow,
  type AutomationJobSourceScope,
  type AutomationJobStatusScope,
  type AutomationProjectSource,
  type AutomationRuleHealthState,
} from "@/lib/aiAutomationDisplay";

const WEEKDAY_OPTIONS = [
  { value: 0, label: "周日" },
  { value: 1, label: "周一" },
  { value: 2, label: "周二" },
  { value: 3, label: "周三" },
  { value: 4, label: "周四" },
  { value: 5, label: "周五" },
  { value: 6, label: "周六" },
] as const;

const AUTOMATION_FOCUS_CLEAR_MS = 8_000;

type RuleEditorState = {
  id: string;
  label: string;
  enabled: boolean;
  sourceKind?: AutomationRule["sourceKind"];
  sourceRecordId?: AutomationRule["sourceRecordId"];
  sourceRuleKind?: AutomationRule["sourceRuleKind"];
  feature: AutomationRule["feature"];
  scheduleType: AutomationRule["scheduleType"];
  time: string;
  weekday: number | null;
  conditionType: AutomationRule["conditionType"];
  conditionThreshold: number;
  conditionWindow: AutomationRule["conditionWindow"];
  conditionTag: string;
  reviewPeriod: "week" | "month";
  focus: string;
  planHorizon: "day" | "week";
  planGoal: string;
  workflowPeriod: "week" | "month";
  workflowHorizon: "day" | "week";
  workflowObjective: string;
  createdAt: string;
  updatedAt: string;
  lastTriggeredAt: string | null;
  lastCompletedAt: string | null;
};

type AiAutomationPanelRouteSeed = {
  key: string;
  sectionId?:
    | "ai-automation-panel"
    | "ai-automation-operations"
    | "ai-automation-rules"
    | "ai-automation-evaluations"
    | "ai-automation-jobs";
  ruleView?: "health" | "list" | "failures";
  ruleId?: string;
  jobId?: string;
  evaluationId?: string;
  runId?: string;
  sourceRecordId?: number;
  sourceRuleKind?: "planning" | "workflow";
  evaluationScope?: "all" | "skipped" | "enqueued" | "project";
  jobStatusScope?: AutomationJobStatusScope;
  jobSourceScope?: AutomationJobSourceScope;
  searchQuery?: string;
};

type AiAutomationPanelProps = {
  rules: AutomationRule[];
  jobs: AutomationJobRecord[];
  evaluationEvents: AutomationEvaluationRecord[];
  projectSources: AutomationProjectSource[];
  diagnostics: AutomationDiagnostics | null;
  isSavingRules: boolean;
  isRunningRule: boolean;
  isTicking: boolean;
  editorSeed: {
    key: string;
    rule: AutomationRule;
  } | null;
  routeSeed: AiAutomationPanelRouteSeed | null;
  onSaveRules: (rules: AutomationRule[]) => Promise<unknown> | unknown;
  onRunNow: (ruleId: string) => Promise<unknown> | unknown;
  onTickNow: () => Promise<unknown> | unknown;
  onViewRun: (runId: string) => void;
  onOpenSourceRecord: (recordId: number) => void;
  onConsumeEditorSeed: () => void;
};

type AutomationEvaluationScope = "all" | "skipped" | "enqueued" | "project";
type AutomationRuleFocusView = "health" | "list" | "failures";
type AutomationRuleFocusSection =
  | "ai-automation-operations"
  | "ai-automation-rules"
  | "ai-automation-jobs";
type AutomationDeepLinkSource = "job" | "evaluation" | "rule";
type AutomationDeepLinkContext = {
  key: string;
  source: AutomationDeepLinkSource;
  preferredRuleView: AutomationRuleFocusView | null;
  ruleId: string | null;
  jobId: string | null;
  evaluationId: string | null;
  runId: string | null;
  sourceRecordId: number | null;
  sourceRuleKind: "planning" | "workflow" | null;
  evaluationScope: AutomationEvaluationScope;
  jobStatusScope: AutomationJobStatusScope;
  jobSourceScope: AutomationJobSourceScope;
  searchQuery: string;
};
type AutomationDeepLinkAction = {
  label: string;
  href: string;
  primary?: boolean;
};

function createId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function nowIso() {
  return new Date().toISOString();
}

function createRuleDraft(rule?: AutomationRule): RuleEditorState {
  if (rule) return { ...rule };

  const now = nowIso();
  return {
    id: createId("rule"),
    label: "",
    enabled: true,
    sourceKind: undefined,
    sourceRecordId: undefined,
    sourceRuleKind: undefined,
    feature: "alerts",
    scheduleType: "daily",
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
    workflowObjective: "",
    createdAt: now,
    updatedAt: now,
    lastTriggeredAt: null,
    lastCompletedAt: null,
  };
}

function formatAutomationStatus(status: AutomationJobRecord["status"]) {
  switch (status) {
    case "pending":
      return "待执行";
    case "running":
      return "执行中";
    case "completed":
      return "已完成";
    case "failed":
      return "失败";
  }
}

function getAutomationStatusTone(status: AutomationJobRecord["status"]) {
  switch (status) {
    case "completed":
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300";
    case "running":
      return "bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300";
    case "pending":
      return "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300";
    case "failed":
    default:
      return "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300";
  }
}

function getAutomationRuleHealthTone(state: AutomationRuleHealthState) {
  switch (state) {
    case "attention-failed":
      return "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300";
    case "attention-skipped":
      return "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300";
    case "active-running":
      return "bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300";
    case "active-pending":
      return "bg-violet-100 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300";
    case "ok-enqueued":
    case "ok-completed":
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300";
    case "paused":
      return "bg-slate-100 text-slate-700 dark:bg-slate-900/60 dark:text-slate-300";
    case "idle":
    default:
      return "bg-muted text-muted-foreground";
  }
}

function formatAutomationTriggerSource(
  triggerSource: AutomationJobRecord["triggerSource"]
) {
  return triggerSource === "manual" ? "手动触发" : "定时触发";
}

function formatAutomationEvaluationTimeLabel(
  triggerSource: AutomationJobRecord["triggerSource"]
) {
  return triggerSource === "manual" ? "触发时间" : "计划槽位";
}

function formatAutomationDiagnosticsSourceLabel(
  source: AutomationDiagnostics["snapshot"]["lastTickSource"]
) {
  switch (source) {
    case "embedded-local":
      return "本地内嵌调度";
    case "embedded-server":
      return "服务端内嵌调度";
    case "worker":
      return "独立 Worker";
    case "manual-scan":
      return "手动扫描";
    case "unknown":
    default:
      return "暂无来源";
  }
}

function formatAutomationDiagnosticsStatusLabel(
  status: AutomationDiagnostics["snapshot"]["lastTickStatus"]
) {
  switch (status) {
    case "ok":
      return "最近一次扫描成功";
    case "error":
      return "最近一次扫描失败";
    case "idle":
    default:
      return "尚无扫描记录";
  }
}

function formatAutomationOwnershipStatusLabel(
  runtime: AutomationDiagnostics["runtime"] | null | undefined
) {
  if (!runtime) return "暂无法确认";

  switch (runtime.ownershipStatus) {
    case "self":
      return runtime.ownerSource
        ? `当前实例持有 · ${formatAutomationDiagnosticsSourceLabel(runtime.ownerSource)}`
        : "当前实例持有";
    case "other":
      return runtime.ownerSource
        ? `其他实例持有 · ${formatAutomationDiagnosticsSourceLabel(runtime.ownerSource)}`
        : "其他实例持有";
    case "none":
      return "当前未发现活跃 owner";
    case "unknown":
    default:
      return "暂无法确认";
  }
}

function formatHealthLatestEvaluation(summary: {
  latestEvaluation: AutomationEvaluationRecord | null;
}) {
  if (!summary.latestEvaluation) return "暂无触发评估记录";
  return `${formatAutomationTriggerSource(summary.latestEvaluation.triggerSource)} · ${formatAutomationEvaluationOutcomeLabel(summary.latestEvaluation.outcome)} · ${formatRunTime(summary.latestEvaluation.triggeredAt ?? summary.latestEvaluation.updatedAt)}`;
}

function formatHealthLatestJob(summary: {
  latestJob: AutomationJobRecord | null;
}) {
  if (!summary.latestJob) return "暂无任务记录";
  return `${formatAutomationStatus(summary.latestJob.status)} · ${formatRunTime(summary.latestJob.updatedAt)}`;
}

function normalizeAutomationSearch(value: string) {
  return value.trim().toLowerCase();
}

function matchesAutomationSearch(
  searchQuery: string,
  ...values: Array<string | null | undefined>
) {
  const normalizedQuery = normalizeAutomationSearch(searchQuery);
  if (!normalizedQuery) return true;

  return values.some(value =>
    (value ?? "").toLowerCase().includes(normalizedQuery)
  );
}

function getAutomationFocusCardClassName(isFocused: boolean) {
  return isFocused
    ? "rounded-xl border border-sky-400/70 bg-sky-50/70 p-4 shadow-sm dark:border-sky-700/70 dark:bg-sky-950/20"
    : "rounded-xl border border-border/60 bg-background/40 p-4";
}

function getAutomationFocusSelectors(input: {
  sectionId:
    | "ai-automation-panel"
    | "ai-automation-operations"
    | "ai-automation-rules"
    | "ai-automation-evaluations"
    | "ai-automation-jobs"
    | null;
  ruleView: AutomationRuleFocusView | null;
  jobId: string | null;
  evaluationId: string | null;
  ruleId: string | null;
}) {
  if (input.jobId) return [`[data-focus-job-id="${input.jobId}"]`];
  if (input.evaluationId) {
    return [`[data-focus-evaluation-id="${input.evaluationId}"]`];
  }
  if (!input.ruleId) return [];

  const preferredSections = getAutomationPreferredRuleFocusSections({
    sectionId: input.sectionId,
    ruleView: input.ruleView,
  });

  return preferredSections.map(
    section =>
      `[data-focus-section="${section}"][data-focus-rule-id="${input.ruleId}"]`
  );
}

function getAutomationRuleFocusSectionFromView(
  ruleView: AutomationRuleFocusView | null | undefined
): AutomationRuleFocusSection | null {
  if (ruleView === "health") return "ai-automation-operations";
  if (ruleView === "list") return "ai-automation-rules";
  if (ruleView === "failures") return "ai-automation-jobs";
  return null;
}

function getAutomationPreferredRuleFocusSections(input: {
  sectionId:
    | "ai-automation-panel"
    | "ai-automation-operations"
    | "ai-automation-rules"
    | "ai-automation-evaluations"
    | "ai-automation-jobs"
    | null;
  ruleView: AutomationRuleFocusView | null | undefined;
}) {
  const explicitSection = getAutomationRuleFocusSectionFromView(input.ruleView);
  if (explicitSection) {
    return [
      explicitSection,
      ...(
        [
          "ai-automation-operations",
          "ai-automation-rules",
          "ai-automation-jobs",
        ] as const
      ).filter(section => section !== explicitSection),
    ] satisfies AutomationRuleFocusSection[];
  }

  if (input.sectionId === "ai-automation-jobs") {
    return [
      "ai-automation-jobs",
      "ai-automation-rules",
      "ai-automation-operations",
    ] satisfies AutomationRuleFocusSection[];
  }
  if (input.sectionId === "ai-automation-operations") {
    return [
      "ai-automation-operations",
      "ai-automation-rules",
      "ai-automation-jobs",
    ] satisfies AutomationRuleFocusSection[];
  }
  return [
    "ai-automation-rules",
    "ai-automation-operations",
    "ai-automation-jobs",
  ] satisfies AutomationRuleFocusSection[];
}

function getAutomationPreferredRuleFocusSection(input: {
  sectionId:
    | "ai-automation-panel"
    | "ai-automation-operations"
    | "ai-automation-rules"
    | "ai-automation-evaluations"
    | "ai-automation-jobs"
    | null;
  ruleView: AutomationRuleFocusView | null | undefined;
  ruleId: string | null;
  jobId: string | null;
  evaluationId: string | null;
}): AutomationRuleFocusSection | null {
  if (!input.ruleId || input.jobId || input.evaluationId) return null;

  const explicitSection = getAutomationRuleFocusSectionFromView(input.ruleView);
  if (explicitSection) return explicitSection;
  if (input.sectionId === "ai-automation-jobs") return "ai-automation-jobs";
  if (input.sectionId === "ai-automation-operations") {
    return "ai-automation-operations";
  }
  return "ai-automation-rules";
}

function isFocusedRuleTarget(input: {
  focusedRuleId: string | null;
  focusedRuleSection: AutomationRuleFocusSection | null;
  ruleId: string;
  section: AutomationRuleFocusSection;
}) {
  return (
    input.focusedRuleId === input.ruleId &&
    input.focusedRuleSection === input.section
  );
}

function readAutomationRuleFocusSection(
  element: HTMLElement | null | undefined
): AutomationRuleFocusSection | null {
  const section = element?.dataset.focusSection;
  if (
    section === "ai-automation-operations" ||
    section === "ai-automation-rules" ||
    section === "ai-automation-jobs"
  ) {
    return section;
  }
  return null;
}

function getAutomationFocusHint(input: {
  jobId: string | null;
  evaluationId: string | null;
  ruleId: string | null;
  ruleFallbackNotice: string;
}) {
  if (input.jobId) {
    return "已按深链定位到目标任务，高亮会在短时间后自动消退。";
  }
  if (input.evaluationId) {
    return "已按深链定位到目标评估，高亮会在短时间后自动消退。";
  }
  if (input.ruleId) {
    return input.ruleFallbackNotice
      ? `已按深链定位到目标规则；${input.ruleFallbackNotice}`
      : "已按深链定位到目标规则，高亮会在短时间后自动消退。";
  }
  return "";
}

function formatAutomationRuleFocusSectionLabel(
  section: AutomationRuleFocusSection | null
) {
  switch (section) {
    case "ai-automation-operations":
      return "规则健康";
    case "ai-automation-rules":
      return "规则列表";
    case "ai-automation-jobs":
      return "失败复盘";
    default:
      return "规则列表";
  }
}

function getAutomationRuleFallbackNotice(input: {
  requestedSection: AutomationRuleFocusSection | null;
  resolvedSection: AutomationRuleFocusSection | null;
  ruleId: string | null;
  jobId: string | null;
  evaluationId: string | null;
}) {
  if (
    !input.ruleId ||
    input.jobId ||
    input.evaluationId ||
    !input.requestedSection ||
    !input.resolvedSection ||
    input.requestedSection === input.resolvedSection
  ) {
    return "";
  }

  return `首选“${formatAutomationRuleFocusSectionLabel(
    input.requestedSection
  )}”暂无该规则，已改为定位到“${formatAutomationRuleFocusSectionLabel(
    input.resolvedSection
  )}”。`;
}

function matchesAutomationProjectFilter(
  input: {
    sourceKind?: "project";
    sourceRecordId?: number;
    sourceRuleKind?: "planning" | "workflow";
  },
  filterRecordId: number | null,
  filterRuleKind: "planning" | "workflow" | null
) {
  if (filterRecordId == null) return true;
  if (input.sourceKind !== "project" || input.sourceRecordId !== filterRecordId) {
    return false;
  }
  if (filterRuleKind != null && input.sourceRuleKind !== filterRuleKind) {
    return false;
  }
  return true;
}

function getAutomationDeepLinkContext(
  routeSeed: AiAutomationPanelRouteSeed | null
): AutomationDeepLinkContext | null {
  if (!routeSeed) return null;

  const source: AutomationDeepLinkSource | null =
    routeSeed.jobId
      ? "job"
      : routeSeed.evaluationId
        ? "evaluation"
        : routeSeed.ruleId
          ? "rule"
          : null;
  if (!source) return null;

  return {
    key: routeSeed.key,
    source,
    preferredRuleView: routeSeed.ruleView ?? null,
    ruleId: routeSeed.ruleId ?? null,
    jobId: routeSeed.jobId ?? null,
    evaluationId: routeSeed.evaluationId ?? null,
    runId: routeSeed.runId ?? null,
    sourceRecordId: routeSeed.sourceRecordId ?? null,
    sourceRuleKind: routeSeed.sourceRuleKind ?? null,
    evaluationScope: routeSeed.evaluationScope ?? "all",
    jobStatusScope: routeSeed.jobStatusScope ?? "all",
    jobSourceScope: routeSeed.jobSourceScope ?? "all",
    searchQuery: routeSeed.searchQuery ?? "",
  };
}

function appendAutomationProjectFilter(
  input: Pick<AutomationDeepLinkContext, "sourceRecordId" | "sourceRuleKind">
) {
  if (input.sourceRecordId == null) {
    return {
      automationSourceKind: null,
      automationSourceRecordId: null,
      automationSourceRuleKind: null,
    } as const;
  }

  return {
    automationSourceKind: "project" as const,
    automationSourceRecordId: input.sourceRecordId,
    automationSourceRuleKind: input.sourceRuleKind,
  };
}

function formatAutomationDeepLinkSourceLabel(source: AutomationDeepLinkSource) {
  switch (source) {
    case "job":
      return "任务上下文";
    case "evaluation":
      return "评估上下文";
    case "rule":
    default:
      return "规则上下文";
  }
}

function formatAutomationDeepLinkSummary(source: AutomationDeepLinkSource) {
  switch (source) {
    case "job":
      return "保留当前任务的快捷跳转，可继续切到运行、规则健康与失败复盘。";
    case "evaluation":
      return "保留当前评估的快捷跳转，可继续对照规则健康与后续失败任务。";
    case "rule":
    default:
      return "保留当前规则的快捷跳转，可快速切到规则列表、健康和失败复盘。";
  }
}

function buildAutomationDeepLinkActions(
  context: AutomationDeepLinkContext
): AutomationDeepLinkAction[] {
  const actions: AutomationDeepLinkAction[] = [];
  const projectFilter = appendAutomationProjectFilter(context);

  if (context.source === "job" && context.jobId) {
    actions.push({
      label: "看任务",
      href: buildAiAssistantHref({
        sectionId: "ai-automation-jobs",
        automationRuleId: context.ruleId,
        automationJobId: context.jobId,
        automationJobStatus:
          context.jobStatusScope === "all" ? null : context.jobStatusScope,
        automationJobSource:
          context.jobSourceScope === "all" ? null : context.jobSourceScope,
        automationSearch: context.searchQuery || null,
        ...projectFilter,
      }),
      primary: true,
    });
    if (context.runId) {
      actions.push({
        label: "看运行",
        href: buildAiRunLogHref({
          runId: context.runId,
        }),
      });
    }
  }

  if (context.source === "evaluation" && context.evaluationId) {
    actions.push({
      label: "看评估",
      href: buildAiAssistantHref({
        sectionId: "ai-automation-evaluations",
        automationRuleView: "list",
        automationRuleId: context.ruleId,
        automationEvaluationId: context.evaluationId,
        automationEvaluationScope:
          context.evaluationScope === "all" ? null : context.evaluationScope,
        automationSearch: context.searchQuery || null,
        ...projectFilter,
      }),
      primary: true,
    });
  }

  if (context.source === "rule" && context.ruleId) {
    actions.push({
      label: "看规则",
      href: buildAiAssistantHref({
        sectionId: "ai-automation-rules",
        automationRuleView: "list",
        automationRuleId: context.ruleId,
        ...projectFilter,
      }),
      primary: true,
    });
  }

  if (context.ruleId) {
    if (context.source !== "rule") {
      actions.push({
        label: "看规则",
        href: buildAiAssistantHref({
          sectionId: "ai-automation-rules",
          automationRuleView: "list",
          automationRuleId: context.ruleId,
          ...projectFilter,
        }),
      });
    }
    actions.push(
      {
        label: "看规则健康",
        href: buildAiAssistantHref({
          sectionId: "ai-automation-operations",
          automationRuleView: "health",
          automationRuleId: context.ruleId,
          ...projectFilter,
        }),
      },
      {
        label: "看失败复盘",
        href: buildAiAssistantHref({
          sectionId: "ai-automation-jobs",
          automationRuleView: "failures",
          automationRuleId: context.ruleId,
          automationJobStatus: "failed",
          automationJobSource:
            context.jobSourceScope === "all" ? null : context.jobSourceScope,
          ...projectFilter,
        }),
      }
    );
  }

  return actions;
}

export function AiAutomationPanel({
  rules,
  jobs,
  diagnostics,
  evaluationEvents,
  projectSources,
  isSavingRules,
  isRunningRule,
  isTicking,
  editorSeed,
  routeSeed,
  onSaveRules,
  onRunNow,
  onTickNow,
  onViewRun,
  onOpenSourceRecord,
  onConsumeEditorSeed,
}: AiAutomationPanelProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const lastAutoScrollKeyRef = useRef<string | null>(null);
  const lastLocalFocusKeyRef = useRef<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [draft, setDraft] = useState<RuleEditorState>(createRuleDraft);
  const [ruleScope, setRuleScope] = useState<"all" | "project" | "manual">(
    "all"
  );
  const [jobStatusScope, setJobStatusScope] =
    useState<AutomationJobStatusScope>(() => routeSeed?.jobStatusScope ?? "all");
  const [jobSourceScope, setJobSourceScope] =
    useState<AutomationJobSourceScope>(() => routeSeed?.jobSourceScope ?? "all");
  const [jobSearch, setJobSearch] = useState(() => routeSeed?.searchQuery ?? "");
  const [evaluationScope, setEvaluationScope] = useState<AutomationEvaluationScope>(
    () => routeSeed?.evaluationScope ?? "all"
  );
  const [focusedRuleId, setFocusedRuleId] = useState<string | null>(
    () => routeSeed?.ruleId ?? null
  );
  const [focusedJobId, setFocusedJobId] = useState<string | null>(
    () => routeSeed?.jobId ?? null
  );
  const [focusedEvaluationId, setFocusedEvaluationId] = useState<string | null>(
    () => routeSeed?.evaluationId ?? null
  );
  const [projectSourceFilterId, setProjectSourceFilterId] = useState<
    number | null
  >(() => routeSeed?.sourceRecordId ?? null);
  const [projectSourceRuleKindFilter, setProjectSourceRuleKindFilter] =
    useState<"planning" | "workflow" | null>(() =>
      routeSeed?.sourceRuleKind ?? null
    );
  const [deepLinkContext, setDeepLinkContext] =
    useState<AutomationDeepLinkContext | null>(() =>
      getAutomationDeepLinkContext(routeSeed)
    );
  const [focusedRuleSection, setFocusedRuleSection] =
    useState<AutomationRuleFocusSection | null>(() =>
      getAutomationPreferredRuleFocusSection({
        sectionId: routeSeed?.sectionId ?? null,
        ruleView: routeSeed?.ruleView ?? null,
        ruleId: routeSeed?.ruleId ?? null,
        jobId: routeSeed?.jobId ?? null,
        evaluationId: routeSeed?.evaluationId ?? null,
      })
    );
  const [requestedRuleSection, setRequestedRuleSection] =
    useState<AutomationRuleFocusSection | null>(() =>
      getAutomationPreferredRuleFocusSection({
        sectionId: routeSeed?.sectionId ?? null,
        ruleView: routeSeed?.ruleView ?? null,
        ruleId: routeSeed?.ruleId ?? null,
        jobId: routeSeed?.jobId ?? null,
        evaluationId: routeSeed?.evaluationId ?? null,
      })
    );
  const [localFocusRequestKey, setLocalFocusRequestKey] = useState<string | null>(
    null
  );
  const ruleFallbackNotice = getAutomationRuleFallbackNotice({
    requestedSection: requestedRuleSection,
    resolvedSection: focusedRuleSection,
    ruleId: focusedRuleId,
    jobId: focusedJobId,
    evaluationId: focusedEvaluationId,
  });
  const hasFocusedTarget = Boolean(
    focusedRuleId || focusedJobId || focusedEvaluationId
  );
  const focusedTargetHint = getAutomationFocusHint({
    jobId: focusedJobId,
    evaluationId: focusedEvaluationId,
    ruleId: focusedRuleId,
    ruleFallbackNotice,
  });
  const deepLinkActions = useMemo(
    () =>
      deepLinkContext ? buildAutomationDeepLinkActions(deepLinkContext) : [],
    [deepLinkContext]
  );
  const ruleById = useMemo(
    () => new Map(rules.map(rule => [rule.id, rule] as const)),
    [rules]
  );
  const activeProjectSource = useMemo(() => {
    if (projectSourceFilterId == null) return null;
      const matchedProject = projectSources.find(
        source => source.id === projectSourceFilterId
      );
    return {
      recordId: projectSourceFilterId,
      title:
        matchedProject?.title?.trim() || `项目 #${projectSourceFilterId}`,
    };
  }, [projectSourceFilterId, projectSources]);
  const projectQuickSwitchOptions = useMemo(() => {
    const optionsById = new Map<
      number,
      {
        recordId: number;
        title: string;
        ruleCount: number;
        jobCount: number;
        evaluationCount: number;
      }
    >();

    const upsertOption = (recordId: number, title: string) => {
      const existing = optionsById.get(recordId);
      if (existing) return existing;
      const next = {
        recordId,
        title,
        ruleCount: 0,
        jobCount: 0,
        evaluationCount: 0,
      };
      optionsById.set(recordId, next);
      return next;
    };

    for (const rule of rules) {
      const projectSource = resolveAutomationRuleProjectSource(rule, projectSources);
      if (!projectSource) continue;
      upsertOption(projectSource.recordId, projectSource.title).ruleCount += 1;
    }

    for (const job of jobs) {
      const projectSource = resolveAutomationJobProjectSource(
        job,
        rules,
        projectSources
      );
      if (!projectSource) continue;
      upsertOption(projectSource.recordId, projectSource.title).jobCount += 1;
    }

    for (const event of evaluationEvents) {
      const projectSource = resolveAutomationEvaluationProjectSource(
        event,
        projectSources
      );
      if (!projectSource) continue;
      upsertOption(projectSource.recordId, projectSource.title).evaluationCount += 1;
    }

    return Array.from(optionsById.values()).sort((left, right) =>
      left.title.localeCompare(right.title)
    );
  }, [evaluationEvents, jobs, projectSources, rules]);
  const contextRules = useMemo(
    () =>
      rules.filter(rule =>
        matchesAutomationProjectFilter(
          {
            sourceKind: rule.sourceKind,
            sourceRecordId: rule.sourceRecordId,
            sourceRuleKind: rule.sourceRuleKind,
          },
          projectSourceFilterId,
          projectSourceRuleKindFilter
        )
      ),
    [projectSourceFilterId, projectSourceRuleKindFilter, rules]
  );
  const contextJobs = useMemo(
    () =>
      jobs.filter(job => {
        const matchedRule = ruleById.get(job.ruleId);
        return matchesAutomationProjectFilter(
          {
            sourceKind: job.sourceKind ?? matchedRule?.sourceKind,
            sourceRecordId: job.sourceRecordId ?? matchedRule?.sourceRecordId,
            sourceRuleKind: job.sourceRuleKind ?? matchedRule?.sourceRuleKind,
          },
          projectSourceFilterId,
          projectSourceRuleKindFilter
        );
      }),
    [jobs, projectSourceFilterId, projectSourceRuleKindFilter, ruleById]
  );
  const contextEvaluationEvents = useMemo(
    () =>
      evaluationEvents.filter(event =>
        matchesAutomationProjectFilter(
          {
            sourceKind: event.sourceKind,
            sourceRecordId: event.sourceRecordId,
            sourceRuleKind: event.sourceRuleKind,
          },
          projectSourceFilterId,
          projectSourceRuleKindFilter
        )
      ),
    [
      evaluationEvents,
      projectSourceFilterId,
      projectSourceRuleKindFilter,
    ]
  );

  const sortedRules = useMemo(
    () =>
      [...contextRules].sort(
        (left, right) =>
          Number(right.enabled) - Number(left.enabled) ||
          left.label.localeCompare(right.label)
      ),
    [contextRules]
  );
  const projectRuleCount = useMemo(
    () => sortedRules.filter(rule => rule.sourceKind === "project").length,
    [sortedRules]
  );
  const manualRuleCount = sortedRules.length - projectRuleCount;

  const filteredRules = useMemo(
    () =>
      sortedRules.filter(rule => {
        if (ruleScope === "project") return rule.sourceKind === "project";
        if (ruleScope === "manual") return rule.sourceKind !== "project";
        return true;
      }),
    [ruleScope, sortedRules]
  );
  const jobOverview = useMemo(
    () => buildAutomationJobOverview(contextJobs, contextRules, projectSources),
    [contextJobs, contextRules, projectSources]
  );
  const historyState = useMemo(
    () =>
      buildAutomationHistoryState({
        jobs: contextJobs,
        rules: contextRules,
        projectSources,
        statusScope: jobStatusScope,
        sourceScope: jobSourceScope,
        searchQuery: jobSearch,
      }),
    [
      contextJobs,
      contextRules,
      jobSearch,
      jobSourceScope,
      jobStatusScope,
      projectSources,
    ]
  );
  const evaluationRows = useMemo(
    () =>
      contextEvaluationEvents.map(event => ({
        event,
        projectSource: resolveAutomationEvaluationProjectSource(
          event,
          projectSources
        ),
      })),
    [contextEvaluationEvents, projectSources]
  );
  const evaluationOverview = useMemo(
    () => buildAutomationEvaluationOverview(contextEvaluationEvents, projectSources),
    [contextEvaluationEvents, projectSources]
  );
  const operationsOverview = useMemo(
    () =>
      buildAutomationOperationsOverview({
        rules: contextRules,
        jobs: contextJobs,
        events: contextEvaluationEvents,
        projectSources,
      }),
    [contextEvaluationEvents, contextJobs, contextRules, projectSources]
  );
  const healthSummaries = useMemo(
    () =>
      buildAutomationRuleHealthSummaries(
        filteredRules,
        contextJobs,
        contextEvaluationEvents,
        projectSources
      ),
    [contextEvaluationEvents, contextJobs, filteredRules, projectSources]
  );
  const healthSummaryByRuleId = useMemo(
    () => new Map(healthSummaries.map(summary => [summary.rule.id, summary])),
    [healthSummaries]
  );
  const filteredEvaluationRows = useMemo(() => {
    const scopedRows = evaluationRows
      .filter(row => {
        if (evaluationScope === "project") return row.projectSource != null;
        if (evaluationScope === "enqueued") {
          return row.event.outcome === "enqueued";
        }
        if (evaluationScope === "skipped") {
          return row.event.outcome !== "enqueued";
        }
        return true;
      })
      .filter(row =>
        matchesAutomationSearch(
          jobSearch,
          row.event.label,
          row.event.summary,
          row.event.reasonCode,
          row.projectSource?.title
        )
      );

    if (!focusedEvaluationId) {
      return scopedRows.slice(0, 12);
    }

    const focusedRow = scopedRows.find(row => row.event.id === focusedEvaluationId);
    const visibleRows = scopedRows.slice(0, 12);
    if (!focusedRow || visibleRows.some(row => row.event.id === focusedEvaluationId)) {
      return visibleRows;
    }

    return [focusedRow, ...visibleRows.slice(0, 11)];
  }, [evaluationRows, evaluationScope, focusedEvaluationId, jobSearch]);
  const filteredJobRows = useMemo(() => {
    const visibleRows = historyState.filteredJobRows;
    if (!focusedJobId) {
      return visibleRows;
    }

    const scopedRows = historyState.sourceScopedJobRows
      .filter(row => {
        if (jobStatusScope === "all") return true;
        return row.job.status === jobStatusScope;
      })
      .filter(row =>
        matchesAutomationJobSearch(row.job, jobSearch, row.projectSource)
      );
    const focusedRow = scopedRows.find(row => row.job.id === focusedJobId);
    if (!focusedRow || visibleRows.some(row => row.job.id === focusedJobId)) {
      return visibleRows;
    }

    return [focusedRow, ...visibleRows.slice(0, Math.max(0, visibleRows.length - 1))];
  }, [
    focusedJobId,
    historyState.filteredJobRows,
    historyState.sourceScopedJobRows,
    jobSearch,
    jobStatusScope,
  ]);

  const clearFocusedTargets = () => {
    setFocusedRuleId(null);
    setFocusedRuleSection(null);
    setRequestedRuleSection(null);
    setFocusedJobId(null);
    setFocusedEvaluationId(null);
  };

  const openEditor = (rule?: AutomationRule) => {
    setEditingRuleId(rule?.id ?? null);
    setDraft(createRuleDraft(rule));
    setDialogOpen(true);
  };

  useEffect(() => {
    if (!editorSeed) return;
    setEditingRuleId(null);
    setDraft(createRuleDraft(editorSeed.rule));
    setDialogOpen(true);
    onConsumeEditorSeed();
  }, [editorSeed, onConsumeEditorSeed]);

  useEffect(() => {
    if (!routeSeed) {
      setDeepLinkContext(null);
      setProjectSourceFilterId(null);
      setProjectSourceRuleKindFilter(null);
      return;
    }

    setDeepLinkContext(getAutomationDeepLinkContext(routeSeed));
    setProjectSourceFilterId(routeSeed.sourceRecordId ?? null);
    setProjectSourceRuleKindFilter(routeSeed.sourceRuleKind ?? null);
    setEvaluationScope(routeSeed.evaluationScope ?? "all");
    setJobStatusScope(routeSeed.jobStatusScope ?? "all");
    setJobSourceScope(routeSeed.jobSourceScope ?? "all");
    setJobSearch(routeSeed.searchQuery ?? "");
    setFocusedRuleId(routeSeed.ruleId ?? null);
    setFocusedRuleSection(
      getAutomationPreferredRuleFocusSection({
        sectionId: routeSeed.sectionId ?? null,
        ruleView: routeSeed.ruleView ?? null,
        ruleId: routeSeed.ruleId ?? null,
        jobId: routeSeed.jobId ?? null,
        evaluationId: routeSeed.evaluationId ?? null,
      })
    );
    setRequestedRuleSection(
      getAutomationPreferredRuleFocusSection({
        sectionId: routeSeed.sectionId ?? null,
        ruleView: routeSeed.ruleView ?? null,
        ruleId: routeSeed.ruleId ?? null,
        jobId: routeSeed.jobId ?? null,
        evaluationId: routeSeed.evaluationId ?? null,
      })
    );
    setFocusedJobId(routeSeed.jobId ?? null);
    setFocusedEvaluationId(routeSeed.evaluationId ?? null);
  }, [routeSeed?.key]);

  useEffect(() => {
    if (!hasFocusedTarget) return;

    const timeoutId = window.setTimeout(() => {
      clearFocusedTargets();
    }, AUTOMATION_FOCUS_CLEAR_MS);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [hasFocusedTarget, focusedEvaluationId, focusedJobId, focusedRuleId]);

  useEffect(() => {
    const routeSeedKey = routeSeed?.key ?? null;
    if (!routeSeedKey || lastAutoScrollKeyRef.current === routeSeedKey) {
      return;
    }

    const selectors = getAutomationFocusSelectors({
      sectionId: routeSeed?.sectionId ?? null,
      ruleView: routeSeed?.ruleView ?? null,
      jobId: focusedJobId,
      evaluationId: focusedEvaluationId,
      ruleId: focusedRuleId,
    });
    const focusTarget =
      selectors.length > 0
        ? selectors.reduce<HTMLElement | null>((matchedTarget, selector) => {
            if (matchedTarget) return matchedTarget;
            return panelRef.current?.querySelector<HTMLElement>(selector) ?? null;
          }, null)
        : null;
    if (!focusTarget) return;

    const timeoutId = window.setTimeout(() => {
      focusTarget.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      const matchedRuleSection = readAutomationRuleFocusSection(focusTarget);
      if (matchedRuleSection) {
        setFocusedRuleSection(matchedRuleSection);
      }
      lastAutoScrollKeyRef.current = routeSeedKey;
    }, 180);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [
    filteredEvaluationRows.length,
    filteredRules.length,
    filteredJobRows.length,
    focusedEvaluationId,
    focusedJobId,
    focusedRuleId,
    focusedRuleSection,
    healthSummaries.length,
    routeSeed?.key,
  ]);

  useEffect(() => {
    if (
      !localFocusRequestKey ||
      lastLocalFocusKeyRef.current === localFocusRequestKey
    ) {
      return;
    }

    const selectors = getAutomationFocusSelectors({
      sectionId: focusedRuleSection,
      ruleView: focusedRuleSection === "ai-automation-rules" ? "list" : null,
      jobId: null,
      evaluationId: null,
      ruleId: focusedRuleId,
    });
    const focusTarget =
      selectors.length > 0
        ? selectors.reduce<HTMLElement | null>((matchedTarget, selector) => {
            if (matchedTarget) return matchedTarget;
            return panelRef.current?.querySelector<HTMLElement>(selector) ?? null;
          }, null)
        : null;
    if (!focusTarget) return;

    const timeoutId = window.setTimeout(() => {
      focusTarget.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      lastLocalFocusKeyRef.current = localFocusRequestKey;
    }, 180);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [
    filteredRules.length,
    focusedRuleId,
    focusedRuleSection,
    localFocusRequestKey,
  ]);

  const handleSaveRule = async () => {
    if (!draft.label.trim()) return;
    if (
      supportsAutomationConditionTag(draft.conditionType) &&
      !draft.conditionTag.trim()
    ) {
      toast.error("请填写记忆标签");
      return;
    }

    const resolvedFeature =
      draft.sourceKind === "project" && draft.sourceRuleKind
        ? draft.sourceRuleKind
        : draft.feature;

    const nextRule: AutomationRule = {
      ...draft,
      feature: resolvedFeature,
      label: draft.label.trim(),
      conditionTag: supportsAutomationConditionTag(draft.conditionType)
        ? draft.conditionTag.trim().toLowerCase()
        : "",
      focus: draft.focus.trim(),
      planGoal: draft.planGoal.trim(),
      workflowObjective: draft.workflowObjective.trim(),
      conditionThreshold: supportsAutomationConditionThreshold(
        draft.conditionType
      )
        ? Number.isFinite(draft.conditionThreshold)
          ? draft.conditionThreshold
          : 1
        : 1,
      conditionWindow: supportsAutomationConditionWindow(draft.conditionType)
        ? draft.conditionWindow
        : "today",
      updatedAt: nowIso(),
    };

    const nextRules =
      editingRuleId == null
        ? [...rules, nextRule]
        : rules.map(rule => (rule.id === editingRuleId ? nextRule : rule));

    await onSaveRules(nextRules);
    setFocusedRuleId(nextRule.id);
    setFocusedJobId(null);
    setFocusedEvaluationId(null);
    setFocusedRuleSection("ai-automation-rules");
    setRequestedRuleSection("ai-automation-rules");
    setLocalFocusRequestKey(createId("local_rule_focus"));
    setDialogOpen(false);
    setEditingRuleId(null);
  };

  const handleDeleteRule = async (ruleId: string) => {
    await onSaveRules(rules.filter(rule => rule.id !== ruleId));
  };

  const handleToggleRule = async (rule: AutomationRule) => {
    await onSaveRules(
      rules.map(item =>
        item.id === rule.id
          ? {
              ...item,
              enabled: !item.enabled,
              updatedAt: nowIso(),
            }
          : item
      )
    );
  };

  const handleAddStarter = async (
    kind:
      | "alerts"
      | "review"
      | "planning"
      | "workflow"
      | "sleep-recovery"
      | "insight-review"
  ) => {
    await onSaveRules([...rules, createStarterAutomationRule(kind)]);
  };

  return (
    <div ref={panelRef}>
      <Card className="glass-card border-0">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <AlarmClockCheck size={18} className="text-cyan-500" />
            自动化规则
          </CardTitle>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => void onTickNow()}
              disabled={isTicking}
            >
              <RefreshCw />
              {isTicking ? "扫描中..." : "立即扫描"}
            </Button>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm" onClick={() => openEditor()}>
                  <Plus />
                  新建规则
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-xl">
                <DialogHeader>
                  <DialogTitle>
                    {editingRuleId == null
                      ? "创建自动化规则"
                      : "编辑自动化规则"}
                  </DialogTitle>
                </DialogHeader>
                <form
                  className="space-y-4"
                  data-testid="ai-automation-rule-form"
                  onSubmit={event => {
                    event.preventDefault();
                    void handleSaveRule();
                  }}
                >
                  {draft.sourceKind === "project" &&
                  draft.sourceRecordId != null ? (
                    <div className="rounded-xl border border-cyan-300/70 bg-cyan-50/70 px-3 py-2 text-xs text-cyan-900 dark:border-cyan-700 dark:bg-cyan-950/20 dark:text-cyan-200">
                      这是一条项目生成规则，来源记录 ID 为 {draft.sourceRecordId}。你可以继续调整时间、条件和启用状态；后续从项目页重新批量生成时，会尽量保留这些运行参数。
                    </div>
                  ) : null}

                  <div className="space-y-2">
                    <Label htmlFor="automation-rule-label">规则名称</Label>
                    <Input
                      id="automation-rule-label"
                      value={draft.label}
                      onChange={event =>
                        setDraft(current => ({
                          ...current,
                          label: event.target.value,
                        }))
                      }
                      placeholder="例如：周日晚恢复计划"
                    />
                  </div>

                  <div className="grid gap-3 lg:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="automation-rule-feature">任务类型</Label>
                      <Select
                        value={draft.feature}
                        onValueChange={value =>
                          setDraft(current => ({
                            ...current,
                            feature: value as AutomationRule["feature"],
                          }))
                        }
                        disabled={draft.sourceKind === "project"}
                      >
                        <SelectTrigger id="automation-rule-feature">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {draft.sourceKind === "project" ? (
                            <>
                              {draft.sourceRuleKind === "planning" ? (
                                <SelectItem value="planning">AI 规划</SelectItem>
                              ) : null}
                              {draft.sourceRuleKind === "workflow" ? (
                                <SelectItem value="workflow">
                                  Agent Workflow
                                </SelectItem>
                              ) : null}
                            </>
                          ) : (
                            <>
                              <SelectItem value="alerts">AI Alerts</SelectItem>
                              <SelectItem value="review">AI 复盘</SelectItem>
                              <SelectItem value="planning">AI 规划</SelectItem>
                              <SelectItem value="workflow">
                                Agent Workflow
                              </SelectItem>
                            </>
                          )}
                        </SelectContent>
                      </Select>
                      {draft.sourceKind === "project" ? (
                        <p className="text-xs text-muted-foreground">
                          项目来源规则会固定使用其来源类型，只允许继续调整时间、条件和启用状态。
                        </p>
                      ) : null}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="automation-rule-schedule-type">
                        调度方式
                      </Label>
                      <Select
                        value={draft.scheduleType}
                        onValueChange={value =>
                          setDraft(current => ({
                            ...current,
                            scheduleType:
                              value as AutomationRule["scheduleType"],
                          }))
                        }
                      >
                        <SelectTrigger id="automation-rule-schedule-type">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="daily">每日</SelectItem>
                          <SelectItem value="weekly">每周</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid gap-3 lg:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="automation-rule-time">时间</Label>
                      <Input
                        id="automation-rule-time"
                        type="time"
                        value={draft.time}
                        onChange={event =>
                          setDraft(current => ({
                            ...current,
                            time: event.target.value,
                          }))
                        }
                      />
                    </div>
                    {draft.scheduleType === "weekly" ? (
                      <div className="space-y-2">
                        <Label htmlFor="automation-rule-weekday">星期</Label>
                        <Select
                          value={String(draft.weekday ?? 0)}
                          onValueChange={value =>
                            setDraft(current => ({
                              ...current,
                              weekday: Number(value),
                            }))
                          }
                        >
                          <SelectTrigger id="automation-rule-weekday">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {WEEKDAY_OPTIONS.map(option => (
                              <SelectItem
                                key={option.value}
                                value={String(option.value)}
                              >
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ) : null}
                  </div>

                  <div className="rounded-xl border border-border/60 bg-background/30 p-4">
                    <div className="grid gap-3 lg:grid-cols-[1.2fr_160px_minmax(0,1fr)]">
                      <div className="space-y-2">
                        <Label htmlFor="automation-rule-condition-type">
                          条件门槛
                        </Label>
                        <Select
                          value={draft.conditionType}
                          onValueChange={value =>
                            setDraft(current => ({
                              ...current,
                              conditionType:
                                value as AutomationRule["conditionType"],
                              conditionThreshold:
                                supportsAutomationConditionThreshold(
                                  value as AutomationRule["conditionType"]
                                )
                                  ? current.conditionThreshold
                                  : 1,
                              conditionWindow: supportsAutomationConditionWindow(
                                value as AutomationRule["conditionType"]
                              )
                                ? current.conditionWindow
                                : "today",
                              conditionTag: supportsAutomationConditionTag(
                                value as AutomationRule["conditionType"]
                              )
                                ? current.conditionTag
                                : "",
                            }))
                          }
                        >
                          <SelectTrigger id="automation-rule-condition-type">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {automationConditionTypeSchema.options.map(type => (
                              <SelectItem key={type} value={type}>
                                {formatAutomationConditionTypeLabel(type)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {draft.conditionType !== "none" ? (
                        <>
                          {supportsAutomationConditionTag(draft.conditionType) ? (
                            <>
                              <div className="space-y-2">
                                <Label htmlFor="automation-rule-condition-tag">
                                  记忆标签
                                </Label>
                                <Input
                                  id="automation-rule-condition-tag"
                                  value={draft.conditionTag}
                                  placeholder="例如 sleep / insight / workflow"
                                  onChange={event =>
                                    setDraft(current => ({
                                      ...current,
                                      conditionTag: event.target.value,
                                    }))
                                  }
                                />
                              </div>
                              <div className="rounded-lg border border-border/60 bg-background/40 px-3 py-3 text-xs text-muted-foreground">
                                只会匹配未归档记忆卡片的标签；“置顶记忆标签”还要求该卡片已置顶。
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="space-y-2">
                                <Label htmlFor="automation-rule-condition-threshold">
                                  {draft.conditionType === "sleep-hours-below"
                                    ? "阈值（小时）"
                                    : "阈值"}
                                </Label>
                                <Input
                                  id="automation-rule-condition-threshold"
                                  type="number"
                                  step={
                                    draft.conditionType === "sleep-hours-below"
                                      ? "0.1"
                                      : "1"
                                  }
                                  min="0"
                                  value={String(draft.conditionThreshold)}
                                  onChange={event =>
                                    setDraft(current => ({
                                      ...current,
                                      conditionThreshold:
                                        Number(event.target.value) || 0,
                                    }))
                                  }
                                />
                              </div>

                              {supportsAutomationConditionWindow(draft.conditionType) ? (
                                <div className="space-y-2">
                                  <Label htmlFor="automation-rule-condition-window">
                                    统计窗口
                                  </Label>
                                  <Select
                                    value={draft.conditionWindow}
                                    onValueChange={value =>
                                      setDraft(current => ({
                                        ...current,
                                        conditionWindow:
                                          value as AutomationRule["conditionWindow"],
                                      }))
                                    }
                                  >
                                    <SelectTrigger id="automation-rule-condition-window">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="today">
                                        今天
                                      </SelectItem>
                                      <SelectItem value="week">
                                        最近一周
                                      </SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>
                              ) : (
                                <div className="rounded-lg border border-border/60 bg-background/40 px-3 py-3 text-xs text-muted-foreground">
                                  该条件按当前全局状态判断，不区分时间窗口。
                                </div>
                              )}
                            </>
                          )}
                        </>
                      ) : null}
                    </div>

                    <p className="mt-3 text-xs text-muted-foreground">
                      条件满足且达到设定时间后，规则才会真正入队。例如：当待审批草稿达到
                      3 条时，晚上 21:00 再生成一轮 AI Alerts；或者存在 `sleep`
                      记忆标签时，再触发恢复型工作流。
                    </p>
                  </div>

                  {draft.feature === "review" ? (
                    <>
                      <div className="space-y-2">
                        <Label>复盘周期</Label>
                        <Select
                          value={draft.reviewPeriod}
                          onValueChange={value =>
                            setDraft(current => ({
                              ...current,
                              reviewPeriod: value as "week" | "month",
                            }))
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="week">最近一周</SelectItem>
                            <SelectItem value="month">最近一月</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>关注点（可选）</Label>
                        <Textarea
                          value={draft.focus}
                          onChange={event =>
                            setDraft(current => ({
                              ...current,
                              focus: event.target.value,
                            }))
                          }
                          rows={3}
                          placeholder="例如：睡眠波动、训练恢复、节奏稳定性"
                        />
                      </div>
                    </>
                  ) : null}

                  {draft.feature === "planning" ? (
                    <>
                      <div className="space-y-2">
                        <Label>规划范围</Label>
                        <Select
                          value={draft.planHorizon}
                          onValueChange={value =>
                            setDraft(current => ({
                              ...current,
                              planHorizon: value as "day" | "week",
                            }))
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="day">下一天</SelectItem>
                            <SelectItem value="week">下一周</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>计划目标</Label>
                        <Textarea
                          value={draft.planGoal}
                          onChange={event =>
                            setDraft(current => ({
                              ...current,
                              planGoal: event.target.value,
                            }))
                          }
                          rows={4}
                          placeholder="例如：为下一周生成围绕算法训练、睡眠恢复的计划草稿"
                        />
                      </div>
                    </>
                  ) : null}

                  {draft.feature === "workflow" ? (
                    <>
                      <div className="grid gap-3 lg:grid-cols-2">
                        <div className="space-y-2">
                          <Label>复盘输入范围</Label>
                          <Select
                            value={draft.workflowPeriod}
                            onValueChange={value =>
                              setDraft(current => ({
                                ...current,
                                workflowPeriod: value as "week" | "month",
                              }))
                            }
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="week">最近一周</SelectItem>
                              <SelectItem value="month">最近一月</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>计划输出范围</Label>
                          <Select
                            value={draft.workflowHorizon}
                            onValueChange={value =>
                              setDraft(current => ({
                                ...current,
                                workflowHorizon: value as "day" | "week",
                              }))
                            }
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="day">下一天</SelectItem>
                              <SelectItem value="week">下一周</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label>工作流目标</Label>
                        <Textarea
                          value={draft.workflowObjective}
                          onChange={event =>
                            setDraft(current => ({
                              ...current,
                              workflowObjective: event.target.value,
                            }))
                          }
                          rows={4}
                          placeholder="例如：根据最近状态，自动生成下一周的恢复型计划"
                        />
                      </div>
                    </>
                  ) : null}

                  <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-background/40 px-4 py-3">
                    <input
                      id="automation-rule-enabled"
                      type="checkbox"
                      checked={draft.enabled}
                      onChange={event =>
                        setDraft(current => ({
                          ...current,
                          enabled: event.target.checked,
                        }))
                      }
                    />
                    <Label
                      htmlFor="automation-rule-enabled"
                      className="text-sm text-muted-foreground"
                    >
                      保存后启用此规则
                    </Label>
                  </div>

                  <Button
                    type="submit"
                    className="w-full"
                    disabled={isSavingRules}
                  >
                    {editingRuleId == null ? "保存规则" : "更新规则"}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-5 pb-5">
        {hasFocusedTarget ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-300/60 bg-sky-50/70 px-4 py-3 text-sky-950 dark:border-sky-800/60 dark:bg-sky-950/20 dark:text-sky-100">
            <div className="space-y-1">
              <p className="text-sm font-medium">正在查看深链定位结果</p>
              <p className="text-xs text-sky-800/80 dark:text-sky-200/80">
                {focusedTargetHint}
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={clearFocusedTargets}>
              清除高亮
            </Button>
          </div>
        ) : null}

        {deepLinkContext ? (
          <div
            aria-label="深链快捷入口"
            className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-amber-300/60 bg-amber-50/70 px-4 py-3 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/20 dark:text-amber-100"
          >
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">
                  {formatAutomationDeepLinkSourceLabel(deepLinkContext.source)}
                </Badge>
                <p className="text-sm font-medium">保留当前深链快捷入口</p>
              </div>
              <p className="text-xs text-amber-900/80 dark:text-amber-200/80">
                {formatAutomationDeepLinkSummary(deepLinkContext.source)}
              </p>
              <div className="flex flex-wrap gap-2">
                {deepLinkActions.map(action => (
                  <Button
                    key={`${deepLinkContext.key}_${action.label}`}
                    asChild
                    size="sm"
                    variant={action.primary ? "outline" : "ghost"}
                  >
                    <Link href={action.href}>{action.label}</Link>
                  </Button>
                ))}
              </div>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setDeepLinkContext(null)}
            >
              关闭快捷入口
            </Button>
          </div>
        ) : null}

        {activeProjectSource ? (
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-emerald-300/60 bg-emerald-50/70 px-4 py-3 text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/20 dark:text-emerald-100">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">
                  项目来源：{activeProjectSource.title}
                </Badge>
                {projectSourceRuleKindFilter ? (
                  <Badge variant="outline">
                    {projectSourceRuleKindFilter === "planning"
                      ? "仅规划规则"
                      : "仅工作流规则"}
                  </Badge>
                ) : null}
              </div>
              <p className="text-xs text-emerald-900/80 dark:text-emerald-200/80">
                当前自动化面板已锁定到这个项目来源。顶部统计、规则健康、触发评估和任务历史都会一起按该项目过滤。
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant={projectSourceRuleKindFilter == null ? "outline" : "ghost"}
                  onClick={() => setProjectSourceRuleKindFilter(null)}
                >
                  全部项目规则
                </Button>
                <Button
                  size="sm"
                  variant={
                    projectSourceRuleKindFilter === "planning"
                      ? "outline"
                      : "ghost"
                  }
                  onClick={() => setProjectSourceRuleKindFilter("planning")}
                >
                  仅规划
                </Button>
                <Button
                  size="sm"
                  variant={
                    projectSourceRuleKindFilter === "workflow"
                      ? "outline"
                      : "ghost"
                  }
                  onClick={() => setProjectSourceRuleKindFilter("workflow")}
                >
                  仅工作流
                </Button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => onOpenSourceRecord(activeProjectSource.recordId)}
              >
                查看项目
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setProjectSourceFilterId(null);
                  setProjectSourceRuleKindFilter(null);
                }}
              >
                清除项目过滤
              </Button>
            </div>
          </div>
        ) : null}

        {projectQuickSwitchOptions.length > 0 ? (
          <div
            aria-label="项目快速切换"
            className="rounded-xl border border-border/60 bg-background/30 px-4 py-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-sm font-medium">按项目来源快速切换</p>
                <p className="text-xs text-muted-foreground">
                  可在多个项目自动化之间快速来回切换；保留当前的任务类型和状态筛选。
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant={projectSourceFilterId == null ? "outline" : "ghost"}
                  onClick={() => setProjectSourceFilterId(null)}
                >
                  全部项目
                </Button>
                {projectQuickSwitchOptions.map(option => (
                  <Button
                    key={`project-quick-switch-${option.recordId}`}
                    size="sm"
                    variant={
                      projectSourceFilterId === option.recordId
                        ? "outline"
                        : "ghost"
                    }
                    onClick={() => setProjectSourceFilterId(option.recordId)}
                  >
                    {option.title}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        <div className="rounded-xl border border-border/60 bg-background/30 p-4">
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => void handleAddStarter("alerts")}
              disabled={isSavingRules}
            >
              每日 Alerts
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void handleAddStarter("review")}
              disabled={isSavingRules}
            >
              周复盘
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void handleAddStarter("planning")}
              disabled={isSavingRules}
            >
              周规划
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void handleAddStarter("workflow")}
              disabled={isSavingRules}
            >
              周工作流
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void handleAddStarter("sleep-recovery")}
              disabled={isSavingRules}
            >
              睡眠恢复
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void handleAddStarter("insight-review")}
              disabled={isSavingRules}
            >
              洞察复盘
            </Button>
          </div>
        </div>

        <section
          id="ai-automation-operations"
          aria-label="运行态势"
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <RefreshCw size={16} className="text-amber-500" />
              <p className="text-sm font-medium">运行态势</p>
            </div>
            <p className="text-xs text-muted-foreground">
              先看全局健康、最近一次扫描和疑似卡住任务，再往下看规则健康、触发评估与任务历史。
            </p>
          </div>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
            <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-3">
              <p className="text-xs text-muted-foreground">需处理规则</p>
              <p className="mt-2 text-xl font-semibold">
                {operationsOverview.attentionRuleCount}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                活跃 {operationsOverview.activeRuleCount} · 顺畅 {operationsOverview.healthyRuleCount}
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-3">
              <p className="text-xs text-muted-foreground">最近扫描</p>
              <p className="mt-2 text-sm font-semibold">
                {formatAutomationDiagnosticsStatusLabel(
                  diagnostics?.snapshot.lastTickStatus ?? "idle"
                )}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {diagnostics?.snapshot.lastTickCompletedAt
                  ? formatRunTime(diagnostics.snapshot.lastTickCompletedAt)
                  : "暂无记录"}
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-3">
              <p className="text-xs text-muted-foreground">扫描来源</p>
              <p className="mt-2 text-sm font-semibold">
                {formatAutomationDiagnosticsSourceLabel(
                  diagnostics?.snapshot.lastTickSource ?? "unknown"
                )}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                当前所有权：{formatAutomationOwnershipStatusLabel(diagnostics?.runtime)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {diagnostics?.runtime.ownerObservedAt
                  ? `最近观察到 owner：${formatRunTime(diagnostics.runtime.ownerObservedAt)}`
                  : diagnostics?.runtime.storageMode === "database"
                    ? "本实例可不持有调度，最近扫描可能来自独立 Worker。"
                    : diagnostics?.runtime.started
                      ? "本地模式下由当前进程负责扫描。"
                      : "当前进程尚未启动调度。"}
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-3">
              <p className="text-xs text-muted-foreground">疑似卡住任务</p>
              <p className="mt-2 text-xl font-semibold">
                {operationsOverview.stuckPendingCount +
                  operationsOverview.stuckRunningCount}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                待执行 {operationsOverview.stuckPendingCount} · 执行中{" "}
                {operationsOverview.stuckRunningCount}
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-3">
              <p className="text-xs text-muted-foreground">失败任务</p>
              <p className="mt-2 text-xl font-semibold">
                {jobOverview.failed}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                最近活动：
                {operationsOverview.recentActivityAt
                  ? formatRunTime(operationsOverview.recentActivityAt)
                  : "暂无"}
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-3">
              <p className="text-xs text-muted-foreground">项目联动占比</p>
              <p className="mt-2 text-xl font-semibold">
                {operationsOverview.projectLinkedRuleCount}/{contextRules.length || 0}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                评估 {operationsOverview.projectLinkedEvaluationCount} · 任务{" "}
                {operationsOverview.projectLinkedJobCount}
              </p>
            </div>
          </div>

          <div className="grid gap-3 lg:grid-cols-3">
            <div className="rounded-xl border border-border/60 bg-background/40 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium">最近一次扫描摘要</p>
                <Badge variant="outline">
                  间隔 {diagnostics?.runtime.tickIntervalMs ?? 60_000}ms
                </Badge>
              </div>
              <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                <p>
                  扫描规则 {diagnostics?.snapshot.lastTickSummary.scannedRules ?? 0} 条
                  · 到点 {diagnostics?.snapshot.lastTickSummary.dueRules ?? 0} 条
                </p>
                <p>
                  新入队 {diagnostics?.snapshot.lastTickSummary.enqueuedJobs ?? 0} 条
                  · 完成 {diagnostics?.snapshot.lastTickSummary.completedJobs ?? 0} 条
                </p>
                <p>
                  跳过：停用 {diagnostics?.snapshot.lastTickSummary.skippedDisabled ?? 0}
                  · 条件未满足{" "}
                  {diagnostics?.snapshot.lastTickSummary.skippedConditionFailed ?? 0}
                  · 重复 {diagnostics?.snapshot.lastTickSummary.skippedDuplicate ?? 0}
                </p>
                <p>
                  本轮失败 {diagnostics?.snapshot.lastTickSummary.failedJobs ?? 0} 条
                </p>
                {diagnostics?.snapshot.lastTickError ? (
                  <p className="text-rose-600 dark:text-rose-300">
                    {diagnostics.snapshot.lastTickError}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="rounded-xl border border-border/60 bg-background/40 p-4">
              <p className="text-sm font-medium">跳过原因聚合</p>
              <div className="mt-3 space-y-2">
                {operationsOverview.skipReasons.length > 0 ? (
                  operationsOverview.skipReasons.map(reason => (
                    <div
                      key={reason.key}
                      className="flex items-center justify-between gap-3 rounded-lg bg-background/50 px-3 py-2 text-xs"
                    >
                      <span className="text-muted-foreground">{reason.label}</span>
                      <Badge variant="outline">{reason.count}</Badge>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-muted-foreground">
                    当前还没有跳过记录，触发评估会在这里汇总重复、停用和条件未满足的原因。
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-border/60 bg-background/40 p-4">
              <p className="text-sm font-medium">疑似卡住任务</p>
              <div className="mt-3 space-y-2">
                {operationsOverview.stuckJobs.length > 0 ? (
                  operationsOverview.stuckJobs.map(job => (
                    <div
                      key={job.jobId}
                      className="rounded-lg bg-background/50 px-3 py-2 text-xs text-muted-foreground"
                    >
                      <p className="font-medium text-foreground">{job.label}</p>
                      <p className="mt-1">
                        {job.status === "running" ? "执行中" : "待执行"} · 已持续{" "}
                        {job.ageMinutes} 分钟
                      </p>
                      {job.projectSource ? (
                        <p className="mt-1">项目来源：{job.projectSource.title}</p>
                      ) : null}
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-muted-foreground">
                    当前没有超过阈值的 pending / running 任务。
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        <section
          id="ai-automation-rules"
          aria-label="规则健康"
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlarmClockCheck size={16} className="text-emerald-500" />
              <p className="text-sm font-medium">规则健康</p>
            </div>
            <p className="text-xs text-muted-foreground">
              基于当前保留窗口内的触发评估与任务历史聚合，帮助判断规则最近是顺畅执行、被跳过，还是需要立即处理。
            </p>
          </div>

          {healthSummaries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/60 bg-background/30 px-4 py-8 text-sm text-muted-foreground">
              当前筛选下还没有可用的规则健康摘要。
            </div>
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {healthSummaries.map(summary => {
                const projectSource = summary.projectSource;
                const latestCompletedJobAt =
                  summary.latestCompletedJob?.completedAt ??
                  summary.latestCompletedJob?.updatedAt ??
                  null;
                const latestConditionConfig = summary.latestEvaluation
                  ? formatAutomationEvaluationConditionConfig(
                      summary.latestEvaluation
                    )
                  : "";

                return (
                  <div
                    key={summary.rule.id}
                    role="group"
                    aria-label={`规则健康卡片 · ${summary.rule.label}`}
                    data-focus-section="ai-automation-operations"
                    data-focus-rule-view="health"
                    data-focus-rule-id={summary.rule.id}
                    data-focus-target={
                      isFocusedRuleTarget({
                        focusedRuleId,
                        focusedRuleSection,
                        ruleId: summary.rule.id,
                        section: "ai-automation-operations",
                      })
                        ? "true"
                        : "false"
                    }
                    className={getAutomationFocusCardClassName(
                      isFocusedRuleTarget({
                        focusedRuleId,
                        focusedRuleSection,
                        ruleId: summary.rule.id,
                        section: "ai-automation-operations",
                      })
                    )}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium">
                            {summary.rule.label}
                          </p>
                          <Badge
                            className={getAutomationRuleHealthTone(
                              summary.state
                            )}
                          >
                            {formatAutomationRuleHealthStateLabel(summary.state)}
                          </Badge>
                          <Badge variant="outline">
                            {formatAutomationFeatureLabel(summary.rule.feature)}
                          </Badge>
                          {projectSource ? (
                            <Badge variant="outline">
                              项目来源：{projectSource.title}
                            </Badge>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {projectSource ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onOpenSourceRecord(projectSource.recordId)}
                          >
                            查看项目
                          </Button>
                        ) : null}
                        {summary.latestCompletedJob?.runId ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              onViewRun(summary.latestCompletedJob!.runId!)
                            }
                          >
                            {latestCompletedJobAt === summary.latestCompletedAt
                              ? "查看最近运行"
                              : "查看留存运行"}
                          </Button>
                        ) : null}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void onRunNow(summary.rule.id)}
                          disabled={isRunningRule}
                        >
                          <Play />
                          立即执行
                        </Button>
                      </div>
                    </div>

                    <div className="mt-4 grid gap-3 lg:grid-cols-3">
                      <div className="rounded-xl border border-border/60 bg-background/30 p-3">
                        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                          当前状态
                        </p>
                        <p className="mt-2 text-xs text-muted-foreground">
                          调度：{formatAutomationRuleSchedule(summary.rule)}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          目标：{formatAutomationRuleObjective(summary.rule)}
                        </p>
                        {summary.rule.conditionType !== "none" ? (
                          <p className="mt-1 text-xs text-muted-foreground">
                            条件：{formatAutomationRuleCondition(summary.rule)}
                          </p>
                        ) : null}
                      </div>

                      <div className="rounded-xl border border-border/60 bg-background/30 p-3">
                        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                          最近触发评估
                        </p>
                        <p className="mt-2 text-sm font-medium">
                          {formatHealthLatestEvaluation(summary)}
                        </p>
                        {summary.latestEvaluation ? (
                          <>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {formatAutomationEvaluationTimeLabel(
                                summary.latestEvaluation.triggerSource
                              )}
                              ：
                              {summary.latestEvaluation.scheduledFor
                                ? formatRunTime(summary.latestEvaluation.scheduledFor)
                                : formatRunTime(
                                    summary.latestEvaluation.triggeredAt ??
                                      summary.latestEvaluation.createdAt
                                  )}
                            </p>
                            {summary.latestEvaluation.triggerSource === "schedule" ? (
                              <p className="mt-1 text-xs text-muted-foreground">
                                实际触发：
                                {formatRunTime(
                                  summary.latestEvaluation.triggeredAt ??
                                    summary.latestEvaluation.updatedAt
                                )}
                              </p>
                            ) : null}
                            <p className="mt-1 text-xs text-muted-foreground">
                              {summary.latestEvaluation.summary}
                            </p>
                          </>
                        ) : null}
                        {latestConditionConfig ? (
                          <p className="mt-2 text-xs text-muted-foreground">
                            条件配置：{latestConditionConfig}
                          </p>
                        ) : null}
                        {ruleFallbackNotice &&
                        isFocusedRuleTarget({
                          focusedRuleId,
                          focusedRuleSection,
                          ruleId: summary.rule.id,
                          section: "ai-automation-operations",
                        }) ? (
                          <p className="mt-2 text-xs text-sky-700 dark:text-sky-300">
                            {ruleFallbackNotice}
                          </p>
                        ) : null}
                      </div>

                      <div className="rounded-xl border border-border/60 bg-background/30 p-3">
                        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                          任务历史摘要
                        </p>
                        <p className="mt-2 text-sm font-medium">
                          最近任务：{formatHealthLatestJob(summary)}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          最近完成：
                          {summary.latestCompletedAt
                            ? formatRunTime(summary.latestCompletedAt)
                            : "暂无完成记录"}
                        </p>
                        {summary.latestFailedJob ? (
                          <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">
                            最近失败：{formatRunTime(summary.latestFailedJob.updatedAt)}
                            {summary.latestFailedJob.error
                              ? ` · ${summary.latestFailedJob.error}`
                              : ""}
                          </p>
                        ) : null}
                        <p className="mt-2 text-xs text-muted-foreground">
                          评估窗口（按槽位去重）：已入队{" "}
                          {summary.recentEnqueuedCount} 次 · 已跳过{" "}
                          {summary.recentSkippedCount} 次
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          任务日志：执行失败 {summary.recentFailedCount} 次
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Bot size={16} className="text-cyan-500" />
              <p className="text-sm font-medium">规则列表</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={ruleScope === "all" ? "default" : "outline"}
                onClick={() => setRuleScope("all")}
              >
                全部 {sortedRules.length}
              </Button>
              <Button
                size="sm"
                variant={ruleScope === "project" ? "default" : "outline"}
                onClick={() => setRuleScope("project")}
              >
                项目规则 {projectRuleCount}
              </Button>
              <Button
                size="sm"
                variant={ruleScope === "manual" ? "default" : "outline"}
                onClick={() => setRuleScope("manual")}
              >
                手动 / 其他 {manualRuleCount}
              </Button>
            </div>
          </div>

          {filteredRules.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/60 bg-background/30 px-4 py-8 text-sm text-muted-foreground">
              当前筛选下还没有自动化规则。可以先添加每日 Alerts、周复盘，或者直接使用睡眠恢复 / 洞察复盘预设。
            </div>
          ) : (
            filteredRules.map(rule => {
              const projectSource = resolveAutomationRuleProjectSource(
                rule,
                projectSources
              );
              const healthSummary = healthSummaryByRuleId.get(rule.id) ?? null;

              return (
                <div
                  key={rule.id}
                  role="group"
                  aria-label={`规则概览卡片 · ${rule.label}`}
                  data-focus-section="ai-automation-rules"
                  data-focus-rule-view="list"
                  data-focus-rule-id={rule.id}
                  data-focus-target={
                    isFocusedRuleTarget({
                      focusedRuleId,
                      focusedRuleSection,
                      ruleId: rule.id,
                      section: "ai-automation-rules",
                    })
                      ? "true"
                      : "false"
                  }
                  className={getAutomationFocusCardClassName(
                    isFocusedRuleTarget({
                      focusedRuleId,
                      focusedRuleSection,
                      ruleId: rule.id,
                      section: "ai-automation-rules",
                    })
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium">{rule.label}</p>
                        <Badge variant="outline">
                          {formatAutomationFeatureLabel(rule.feature)}
                        </Badge>
                        {projectSource ? (
                          <Badge variant="outline">
                            项目来源：{projectSource.title}
                          </Badge>
                        ) : null}
                        <Badge variant="outline">
                          {rule.scheduleType === "daily"
                            ? `每日 ${rule.time}`
                            : `${WEEKDAY_OPTIONS.find(item => item.value === rule.weekday)?.label ?? "每周"} ${rule.time}`}
                        </Badge>
                        <Badge variant={rule.enabled ? "default" : "outline"}>
                          {rule.enabled ? "启用中" : "已停用"}
                        </Badge>
                        {healthSummary ? (
                          <Badge
                            className={getAutomationRuleHealthTone(
                              healthSummary.state
                            )}
                          >
                            {formatAutomationRuleHealthStateLabel(
                              healthSummary.state
                            )}
                          </Badge>
                        ) : null}
                      </div>
                      {rule.feature === "review" && rule.focus ? (
                        <p className="text-xs text-muted-foreground">
                          关注点：{rule.focus}
                        </p>
                      ) : null}
                      {rule.feature === "planning" && rule.planGoal ? (
                        <p className="text-xs text-muted-foreground">
                          目标：{rule.planGoal}
                        </p>
                      ) : null}
                      {rule.feature === "workflow" && rule.workflowObjective ? (
                        <p className="text-xs text-muted-foreground">
                          目标：{rule.workflowObjective}
                        </p>
                      ) : null}
                      {rule.conditionType !== "none" ? (
                        <p className="text-xs text-muted-foreground">
                          条件：{formatAutomationRuleCondition(rule)}
                        </p>
                      ) : null}
                      {healthSummary ? (
                        <div className="space-y-1 text-xs text-muted-foreground">
                          <p>
                            最近触发评估：{formatHealthLatestEvaluation(healthSummary)}
                          </p>
                          <p>
                            最近完成：
                            {healthSummary.latestCompletedAt
                              ? formatRunTime(healthSummary.latestCompletedAt)
                              : "暂无完成记录"}
                            {" · "}任务失败累计 {healthSummary.recentFailedCount} 次
                          </p>
                        </div>
                      ) : null}
                      {ruleFallbackNotice &&
                      isFocusedRuleTarget({
                        focusedRuleId,
                        focusedRuleSection,
                        ruleId: rule.id,
                        section: "ai-automation-rules",
                      }) ? (
                        <p className="text-xs text-sky-700 dark:text-sky-300">
                          {ruleFallbackNotice}
                        </p>
                      ) : null}
                      <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                        {rule.lastTriggeredAt ? (
                          <span>
                            规则记录：最近触发 {formatRunTime(rule.lastTriggeredAt)}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {projectSource ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onOpenSourceRecord(projectSource.recordId)}
                        >
                          查看项目
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void onRunNow(rule.id)}
                        disabled={isRunningRule}
                      >
                        <Play />
                        立即执行
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleToggleRule(rule)}
                        disabled={isSavingRules}
                      >
                        {rule.enabled ? "停用" : "启用"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openEditor(rule)}
                      >
                        编辑
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleDeleteRule(rule.id)}
                        disabled={isSavingRules}
                      >
                        <Trash2 />
                        删除
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <section
          id="ai-automation-evaluations"
          aria-label="触发评估"
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <RefreshCw size={16} className="text-sky-500" />
              <p className="text-sm font-medium">触发评估</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={evaluationScope === "all" ? "default" : "outline"}
                onClick={() => setEvaluationScope("all")}
              >
                全部 {evaluationOverview.total}
              </Button>
              <Button
                size="sm"
                variant={
                  evaluationScope === "skipped" ? "default" : "outline"
                }
                onClick={() => setEvaluationScope("skipped")}
              >
                已跳过 {evaluationOverview.skipped}
              </Button>
              <Button
                size="sm"
                variant={
                  evaluationScope === "enqueued" ? "default" : "outline"
                }
                onClick={() => setEvaluationScope("enqueued")}
              >
                已入队 {evaluationOverview.enqueued}
              </Button>
              <Button
                size="sm"
                variant={
                  evaluationScope === "project" ? "default" : "outline"
                }
                onClick={() => setEvaluationScope("project")}
                aria-label={`触发评估 项目来源 ${evaluationOverview.projectLinked}`}
              >
                项目来源 {evaluationOverview.projectLinked}
              </Button>
            </div>
          </div>

          <div className="rounded-xl border border-border/60 bg-background/30 px-4 py-3 text-xs text-muted-foreground">
            这里只记录规则进入自动化触发流程后的评估结果，包括定时扫描命中后的入队/跳过，以及手动立即执行留下的触发记录。未到执行时间的扫描不会反复刷进历史。
          </div>
          {jobSearch.trim() ? (
            <div className="rounded-xl border border-sky-300/60 bg-sky-50/70 px-4 py-3 text-xs text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/20 dark:text-sky-200">
              当前已按关键词“{jobSearch.trim()}”过滤规则名、摘要与项目来源。
            </div>
          ) : null}

          {filteredEvaluationRows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/60 bg-background/30 px-4 py-8 text-sm text-muted-foreground">
              当前筛选下还没有触发评估记录。
            </div>
          ) : (
            filteredEvaluationRows.map(({ event, projectSource }) => (
              <div
                key={event.id}
                data-focus-evaluation-id={event.id}
                data-focus-target={
                  focusedEvaluationId === event.id ? "true" : "false"
                }
                className={getAutomationFocusCardClassName(
                  focusedEvaluationId === event.id
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium">{event.label}</p>
                      <Badge
                        variant={
                          event.outcome === "enqueued" ? "default" : "outline"
                        }
                      >
                        {formatAutomationEvaluationOutcomeLabel(event.outcome)}
                      </Badge>
                      <Badge variant="outline">
                        {formatAutomationFeatureLabel(event.feature)}
                      </Badge>
                      <Badge variant="outline">
                        {formatAutomationTriggerSource(event.triggerSource)}
                      </Badge>
                      {projectSource ? (
                        <Badge variant="outline">
                          项目来源：{projectSource.title}
                        </Badge>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {formatAutomationEvaluationTimeLabel(event.triggerSource)}：
                      {event.scheduledFor
                        ? formatRunTime(event.scheduledFor)
                        : formatRunTime(event.triggeredAt ?? event.createdAt)}{" "}
                      · 最近评估：{formatRunTime(event.updatedAt)}
                    </p>
                    {event.triggerSource === "schedule" ? (
                      <p className="text-xs text-muted-foreground">
                        实际触发：
                        {formatRunTime(event.triggeredAt ?? event.updatedAt)}
                      </p>
                    ) : null}
                    <p className="text-xs text-muted-foreground">
                      {event.summary}
                    </p>
                    {formatAutomationEvaluationConditionConfig(event) ? (
                      <p className="text-xs text-muted-foreground">
                        条件配置：
                        {formatAutomationEvaluationConditionConfig(event)}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {projectSource ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onOpenSourceRecord(projectSource.recordId)}
                      >
                        查看项目
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>
            ))
          )}
        </section>

        <section
          id="ai-automation-jobs"
          aria-label="任务历史"
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlarmClockCheck size={16} className="text-violet-500" />
              <p className="text-sm font-medium">任务历史</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={jobStatusScope === "all" ? "default" : "outline"}
                onClick={() => setJobStatusScope("all")}
              >
                全部 {historyState.sourceScopedOverview.total}
              </Button>
              <Button
                size="sm"
                variant={jobStatusScope === "failed" ? "default" : "outline"}
                onClick={() => setJobStatusScope("failed")}
              >
                失败 {historyState.sourceScopedOverview.failed}
              </Button>
              <Button
                size="sm"
                variant={jobStatusScope === "completed" ? "default" : "outline"}
                onClick={() => setJobStatusScope("completed")}
              >
                已完成 {historyState.sourceScopedOverview.completed}
              </Button>
              <Button
                size="sm"
                variant={jobStatusScope === "running" ? "default" : "outline"}
                onClick={() => setJobStatusScope("running")}
              >
                执行中 {historyState.sourceScopedOverview.running}
              </Button>
              <Button
                size="sm"
                variant={jobStatusScope === "pending" ? "default" : "outline"}
                onClick={() => setJobStatusScope("pending")}
              >
                待执行 {historyState.sourceScopedOverview.pending}
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={jobSourceScope === "all" ? "default" : "outline"}
              onClick={() => setJobSourceScope("all")}
            >
              全部来源 {jobOverview.total}
            </Button>
            <Button
              size="sm"
              variant={jobSourceScope === "project" ? "default" : "outline"}
              onClick={() => setJobSourceScope("project")}
              aria-label={`任务历史 项目来源 ${jobOverview.projectLinked}`}
            >
              项目来源 {jobOverview.projectLinked}
            </Button>
            <Button
              size="sm"
              variant={jobSourceScope === "other" ? "default" : "outline"}
              onClick={() => setJobSourceScope("other")}
            >
              非项目 {jobOverview.total - jobOverview.projectLinked}
            </Button>
          </div>

          <div className="grid gap-3 md:grid-cols-5">
            <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-3">
              <p className="text-xs text-muted-foreground">总任务数</p>
              <p className="mt-2 text-xl font-semibold">
                {historyState.sourceScopedOverview.total}
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-3">
              <p className="text-xs text-muted-foreground">待执行</p>
              <p className="mt-2 text-xl font-semibold">
                {historyState.sourceScopedOverview.pending}
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-3">
              <p className="text-xs text-muted-foreground">执行中</p>
              <p className="mt-2 text-xl font-semibold">
                {historyState.sourceScopedOverview.running}
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-3">
              <p className="text-xs text-muted-foreground">已完成</p>
              <p className="mt-2 text-xl font-semibold">
                {historyState.sourceScopedOverview.completed}
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-3">
              <p className="text-xs text-muted-foreground">失败</p>
              <p className="mt-2 text-xl font-semibold">
                {historyState.sourceScopedOverview.failed}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="automation-job-search">历史搜索</Label>
            <Input
              id="automation-job-search"
              value={jobSearch}
              onChange={event => setJobSearch(event.target.value)}
              placeholder="按规则名、错误信息、结果摘要或项目标题搜索"
            />
            <p className="text-xs text-muted-foreground">
              关键词会同时过滤触发评估与任务历史；失败复盘摘要仍按当前来源筛选聚合。
            </p>
          </div>

          {historyState.failureSummaries.length > 0 ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <AlarmClockCheck size={16} className="text-rose-500" />
                <p className="text-sm font-medium">失败复盘</p>
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                {historyState.failureSummaries.map(summary => (
                  <div
                    key={summary.ruleId}
                    data-focus-section="ai-automation-jobs"
                    data-focus-rule-view="failures"
                    data-focus-rule-id={summary.ruleId}
                    data-focus-target={
                      isFocusedRuleTarget({
                        focusedRuleId,
                        focusedRuleSection,
                        ruleId: summary.ruleId,
                        section: "ai-automation-jobs",
                      })
                        ? "true"
                        : "false"
                    }
                    className={
                      isFocusedRuleTarget({
                        focusedRuleId,
                        focusedRuleSection,
                        ruleId: summary.ruleId,
                        section: "ai-automation-jobs",
                      })
                        ? "rounded-xl border border-sky-400/70 bg-sky-50/70 p-4 shadow-sm dark:border-sky-700/70 dark:bg-sky-950/20"
                        : "rounded-xl border border-rose-300/60 bg-rose-50/60 p-4 dark:border-rose-900/60 dark:bg-rose-950/10"
                    }
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium">{summary.label}</p>
                          <Badge className={getAutomationStatusTone("failed")}>
                            失败记录 {summary.failureCount} 次
                          </Badge>
                          <Badge variant="outline">
                            {formatAutomationFeatureLabel(summary.feature)}
                          </Badge>
                          {summary.projectSource ? (
                            <Badge variant="outline">
                              项目来源：{summary.projectSource.title}
                            </Badge>
                          ) : null}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          最近失败时间：{formatRunTime(summary.latestUpdatedAt)}，
                          原计划于 {formatRunTime(summary.latestScheduledFor)}
                          {summary.latestTriggeredAt
                            ? ` · 实际触发 ${formatRunTime(summary.latestTriggeredAt)}`
                            : ""}
                        </p>
                        <p className="text-xs text-rose-700 dark:text-rose-300">
                          {summary.latestError}
                        </p>
                        {ruleFallbackNotice &&
                        isFocusedRuleTarget({
                          focusedRuleId,
                          focusedRuleSection,
                          ruleId: summary.ruleId,
                          section: "ai-automation-jobs",
                        }) ? (
                          <p className="text-xs text-sky-700 dark:text-sky-300">
                            {ruleFallbackNotice}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {summary.projectSource ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              onOpenSourceRecord(summary.projectSource!.recordId)
                            }
                          >
                            查看项目
                          </Button>
                        ) : null}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void onRunNow(summary.ruleId)}
                          disabled={isRunningRule}
                        >
                          <Play />
                          重试规则
                        </Button>
                        {summary.latestRunId ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onViewRun(summary.latestRunId!)}
                          >
                            定位运行
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {filteredJobRows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/60 bg-background/30 px-4 py-8 text-sm text-muted-foreground">
              当前筛选下还没有自动化任务执行记录。
            </div>
          ) : (
            filteredJobRows.map(({ job, projectSource }) => {

              return (
                <div
                  key={job.id}
                  data-focus-job-id={job.id}
                  data-focus-target={focusedJobId === job.id ? "true" : "false"}
                  className={getAutomationFocusCardClassName(
                    focusedJobId === job.id
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium">{job.label}</p>
                        <Badge className={getAutomationStatusTone(job.status)}>
                          {formatAutomationStatus(job.status)}
                        </Badge>
                        <Badge variant="outline">
                          {job.triggerSource === "manual" ? "手动" : "定时"}
                        </Badge>
                        {projectSource ? (
                          <Badge variant="outline">
                            项目来源：{projectSource.title}
                          </Badge>
                        ) : null}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatAutomationFeatureLabel(job.feature)} ·{" "}
                        {job.triggerSource === "manual"
                          ? `触发于 ${formatRunTime(
                              job.triggeredAt ?? job.createdAt
                            )}`
                          : `计划于 ${formatRunTime(job.scheduledFor)}`}
                        {job.triggerSource === "schedule"
                          ? ` · 实际触发 ${formatRunTime(
                              job.triggeredAt ?? job.createdAt
                            )}`
                          : ""}
                      </p>
                      {job.resultSummary ? (
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {job.resultSummary}
                        </p>
                      ) : null}
                      {job.error ? (
                        <p className="text-xs text-rose-600 dark:text-rose-300">
                          {job.error}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {projectSource ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onOpenSourceRecord(projectSource.recordId)}
                        >
                          查看项目
                        </Button>
                      ) : null}
                      {job.status === "failed" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void onRunNow(job.ruleId)}
                          disabled={isRunningRule}
                        >
                          <Play />
                          重试
                        </Button>
                      ) : null}
                      {job.runId ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onViewRun(job.runId!)}
                        >
                          定位运行
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </section>
        </CardContent>
      </Card>
    </div>
  );
}
