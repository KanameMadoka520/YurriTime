import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BedDouble,
  Bot,
  Calendar,
  Code2,
  FileText,
  GitBranchPlus,
  Target,
  Timer,
  TrendingUp,
} from "lucide-react";
import { type ReactNode } from "react";
import { formatDelta, formatHours } from "@/lib/review";
import { buildAiAssistantHref } from "@/lib/aiAssistantRoute";
import { buildCustomRecordsHref } from "@/lib/recordsRoute";
import {
  buildAiPlanEvidenceTemplateHref,
  getAiPlanEvidencePrefillFromFollowThrough,
} from "@/lib/aiPlanEvidenceHref";
import {
  formatAiPlanEvidenceSupportGaps,
  getAiPlanEvidenceSupportBadges as getAiPlanEvidenceSupportLabels,
  getAiPlanEvidenceSupportGaps,
} from "@/lib/aiPlanEvidenceSupport";
import {
  buildAiPlanFollowThroughQuestion,
  buildAiPlanFollowThroughReviewFocus,
  buildAiPlanRefinementGoal,
} from "@/lib/aiInsightReview";
import {
  buildAiGovernanceTrendReviewHref,
  buildCustomRecordReviewAiReviewHref,
} from "@/lib/customRecordReview";
import { buildDashboardAiGovernanceActionSearchHref } from "@/lib/dashboardAiGovernanceActionSearch";
import type { TemplateFieldTrendBucket } from "@/lib/customRecordFieldAnalytics";
import { buildSearchCenterHref } from "@/lib/searchRoute";
import {
  buildCrossModuleTrendDiagnosis,
  buildCrossModuleTrendReviewFocus,
} from "@/lib/reviewTrendDiagnostics";
import { Link } from "wouter";

type CustomFieldTrendOption = {
  id: string;
  templateId: string;
  fieldKey: string;
  templateName: string;
  fieldLabel: string;
  fieldType: string;
  recordCount: number;
  label: string;
};

type CustomFieldTrendSummary = {
  option: CustomFieldTrendOption;
  buckets: TemplateFieldTrendBucket[];
  current: TemplateFieldTrendBucket | null;
  previous: TemplateFieldTrendBucket | null;
};

type NumberSummary = {
  problems?: number;
  acRate?: number;
  contests?: number;
  ratingChange?: number;
  activeDays?: number;
  targetProblems?: number;
  completedProblems?: number;
  completionRate?: number;
  gap?: number;
  sessions?: number;
  minutes?: number;
  avgHours?: number;
  avgQuality?: number;
  days?: number;
  entries?: number;
  avgValue?: number;
  numericTotal?: number;
  numericCount?: number;
  templateEntries?: number;
  freeformEntries?: number;
  reviewEntries?: number;
  planEntries?: number;
  evidenceEntries?: number;
  totalEntries?: number;
};

type ReviewTrendsChartsProps = {
  period: "week" | "month";
  currentAlgorithm: Required<
    Pick<NumberSummary, "problems" | "acRate" | "contests" | "ratingChange">
  >;
  previousAlgorithm: Required<
    Pick<NumberSummary, "problems" | "acRate" | "contests" | "ratingChange">
  >;
  currentFocus: Required<Pick<NumberSummary, "sessions" | "minutes">>;
  previousFocus: Required<Pick<NumberSummary, "sessions" | "minutes">>;
  currentGoal: Required<
    Pick<
      NumberSummary,
      "targetProblems" | "completedProblems" | "completionRate" | "gap"
    >
  >;
  previousGoal: Required<
    Pick<
      NumberSummary,
      "targetProblems" | "completedProblems" | "completionRate" | "gap"
    >
  >;
  currentSleep: Required<
    Pick<NumberSummary, "avgHours" | "avgQuality" | "days">
  >;
  previousSleep: Required<
    Pick<NumberSummary, "avgHours" | "avgQuality" | "days">
  >;
  currentCustom: Required<
    Pick<
      NumberSummary,
      | "entries"
      | "avgValue"
      | "numericTotal"
      | "numericCount"
      | "activeDays"
      | "templateEntries"
    >
  >;
  previousCustom: Required<
    Pick<
      NumberSummary,
      | "entries"
      | "avgValue"
      | "numericTotal"
      | "numericCount"
      | "activeDays"
      | "templateEntries"
    >
  >;
  currentAiInsight: Required<
    Pick<
      NumberSummary,
      | "reviewEntries"
      | "planEntries"
      | "evidenceEntries"
      | "totalEntries"
      | "activeDays"
    >
  >;
  previousAiInsight: Required<
    Pick<
      NumberSummary,
      | "reviewEntries"
      | "planEntries"
      | "evidenceEntries"
      | "totalEntries"
      | "activeDays"
    >
  >;
  overviewSeries: Array<{
    label: string;
    rangeLabel: string;
    problems: number;
    focusSessions: number;
    customEntries: number;
    avgSleepHours: number;
  }>;
  consistencySeries: Array<{
    label: string;
    rangeLabel: string;
    algorithmDays: number;
    focusDays: number;
    sleepDays: number;
    customDays: number;
  }>;
  algorithmSeries: Array<{
    label: string;
    rangeLabel: string;
    problems: number;
    acProblems: number;
    contests: number;
    ratingChange: number;
    acRate: number;
    activeDays: number;
  }>;
  focusSeries: Array<{
    label: string;
    rangeLabel: string;
    sessions: number;
    minutes: number;
    activeDays: number;
  }>;
  goalSeries: Array<{
    label: string;
    rangeLabel: string;
    targetProblems: number;
    completedProblems: number;
    completionRate: number;
    gap: number;
    activeDays: number;
  }>;
  sleepSeries: Array<{
    label: string;
    rangeLabel: string;
    avgHours: number;
    avgQuality: number;
    totalHours: number;
    totalQuality: number;
    days: number;
  }>;
  customSeries: Array<{
    label: string;
    rangeLabel: string;
    entries: number;
    numericCount: number;
    numericTotal: number;
    avgValue: number;
    activeDays: number;
    templateEntries: number;
    freeformEntries: number;
  }>;
  aiInsightSeries: Array<{
    label: string;
    rangeLabel: string;
    reviewEntries: number;
    planEntries: number;
    evidenceEntries: number;
    totalEntries: number;
    activeDays: number;
  }>;
  customNumericActive: boolean;
  customFieldTrendOptions: CustomFieldTrendOption[];
  selectedCustomFieldTrendId: string;
  onSelectCustomFieldTrend: (value: string) => void;
  customFieldTrend: CustomFieldTrendSummary | null;
  recordTypes: string[];
  selectedRecordType: string;
  onSelectRecordType: (value: string) => void;
  currentCustomTypeDistribution: Array<{ recordType: string; count: number }>;
  currentCustomTagDistribution: Array<{ tag: string; count: number }>;
  currentCustomTemplateDistribution: Array<{
    templateName: string;
    count: number;
  }>;
  customReviewInsights: {
    currentTemplateCoverage: number;
    previousTemplateCoverage: number;
    templateCoverageDelta: number;
    freeformEntries: number;
    templateEntries: number;
    topRecordType: { recordType: string; count: number } | null;
    topTag: { tag: string; count: number } | null;
    topTemplate: { templateName: string; count: number } | null;
    momentum: {
      level: "empty" | "rising" | "steady" | "falling";
      label: string;
      summary: string;
      entryDelta: number;
      activeDayDelta: number;
      activeDayCoverage: number;
      numericCoverage: number;
      suggestedAction: string;
    };
    aiPlanEvidenceSupportGap: {
      currentRecords: number;
      incompleteRecords: number;
      missingVerification: number;
      missingArtifact: number;
    };
    aiGovernanceReview: {
      totalRecords: number;
      snapshotRecords: number;
      actionPlanRecords: number;
      providerHealthReports: number;
      latestScore: number | null;
      averageScore: number | null;
      previousAverageScore: number | null;
      scoreTrendDelta: number | null;
      openActionPlans: number;
      plannedActionItems: number;
      activeGovernanceActions: number;
      dismissedGovernanceActions: number;
      completedGovernanceActions: number;
      previousTotalRecords: number;
      recordTrendDelta: number;
      previousPlannedActionItems: number;
      actionItemTrendDelta: number;
      previousActiveGovernanceActions: number;
      activeGovernanceActionTrendDelta: number;
      previousDismissedGovernanceActions: number;
      dismissedGovernanceActionTrendDelta: number;
      previousCompletedGovernanceActions: number;
      completedGovernanceActionTrendDelta: number;
      unstableProviderReports: number;
      unstableProviderCount: number;
      previousUnstableProviderCount: number;
      unstableProviderTrendDelta: number;
      riskLevelCounts: Record<
        "critical" | "watch" | "stable" | "empty" | "unknown",
        number
      >;
    };
    suggestedFocuses: string[];
  };
  aiGovernanceSeries: Array<{
    label: string;
    rangeLabel: string;
    totalRecords: number;
    snapshotRecords: number;
    actionPlanRecords: number;
    providerHealthReports: number;
    avgScore: number | null;
    scoreCount: number;
    plannedActionItems: number;
    activeGovernanceActions: number;
    dismissedGovernanceActions: number;
    completedGovernanceActions: number;
    unstableProviderCount: number;
  }>;
  currentAiFocusDistribution: Array<{ tag: string; count: number }>;
  recentAiInsightRecords: Array<{
    id: number;
    date: string;
    title: string;
    recordType: string;
    summary: string;
    verificationMethod?: string;
    artifactRef?: string;
  }>;
  aiInsightLoopInsights: {
    status: "empty" | "needs-plan" | "needs-review" | "balanced";
    reviewEntries: number;
    planFollowUpReviewEntries: number;
    planEntries: number;
    evidenceEntries: number;
    totalEntries: number;
    structuredEntries: number;
    freeformEntries: number;
    structuredCoverage: number;
    topFocus: { tag: string; count: number } | null;
    latestReview: {
      id: number;
      date: string;
      title: string;
      recordType: string;
      summary: string;
    } | null;
    latestPlanFollowUpReview: {
      id: number;
      date: string;
      title: string;
      recordType: string;
      summary: string;
    } | null;
    latestPlanEvidence: {
      id: number;
      date: string;
      title: string;
      recordType: string;
      summary: string;
      verificationMethod?: string;
      artifactRef?: string;
    } | null;
    latestPlan: {
      id: number;
      date: string;
      title: string;
      recordType: string;
      summary: string;
    } | null;
    planFollowThrough: {
      status: "no-plan" | "waiting" | "active" | "stale";
      planAgeDays: number | null;
      followUpRecords: number;
      followUpActiveDays: number;
      alignedFollowUpRecords: number;
      unmatchedFollowUpRecords: number;
      explicitEvidenceRecords: number;
      verifiedEvidenceRecords: number;
      artifactEvidenceRecords: number;
      evidenceSupportLevel:
        | "none"
        | "described"
        | "verified"
        | "artifact-backed";
      alignmentRate: number;
      evidenceScore: number;
      evidenceQuality: "none" | "weak" | "partial" | "strong";
      planSignals: string[];
      matchingTags: string[];
      latestFollowUp: {
        id: number;
        date: string;
        title: string;
        recordType: string;
        tags: string[];
      } | null;
    };
    suggestedFollowUps: string[];
  };
  scheduleOverview: {
    dayRows: Array<{ day: string; hours: number }>;
    categoryRows: Array<{ category: string; label: string; hours: number }>;
    executionTrendRows: Array<{
      label: string;
      rangeLabel: string;
      plannedHours: number;
      actualHours: number;
      deltaHours: number;
      completionRate: number;
    }>;
    categoryExecutionRows: Array<{
      category: string;
      label: string;
      plannedHours: number;
      actualHours: number;
      deltaHours: number;
      completionRate: number;
    }>;
    totalHours: number;
    categoryCount: number;
    longestBlockHours: number;
    todayBlocks: number;
  };
};

function getDeltaText(
  current: number,
  previous: number,
  unit: string,
  digits = 1
) {
  if (previous === 0 && current === 0) return "与上一周期持平";
  return `较上一周期 ${formatDelta(current - previous, digits)}${unit}`;
}

function formatOptionalScore(value: number | null) {
  return value == null ? "暂无" : value.toFixed(0);
}

function formatOptionalScoreDelta(value: number | null) {
  if (value == null) return "暂无";
  return `${value >= 0 ? "+" : ""}${value.toFixed(0)}`;
}

function formatSignedWhole(value: number) {
  return `${value >= 0 ? "+" : ""}${value}`;
}

function formatAiGovernanceRiskDistribution(input: {
  critical: number;
  watch: number;
  stable: number;
  empty: number;
  unknown: number;
}) {
  return `高风险 ${input.critical} / 观察 ${input.watch} / 稳定 ${input.stable} / 空态 ${input.empty} / 未知 ${input.unknown}`;
}

function formatAiInsightRecordTypeLabel(recordType: string) {
  switch (recordType) {
    case "ai-weekly-review":
      return "AI 周复盘";
    case "ai-monthly-review":
      return "AI 月复盘";
    case "ai-plan-followup-review":
      return "AI 计划复查";
    case "ai-daily-plan":
      return "AI 日计划";
    case "ai-weekly-plan":
      return "AI 周计划";
    case "ai-plan-refinement":
      return "AI 修正计划";
    case "ai-plan-evidence":
      return "AI 执行证据";
    default:
      return recordType;
  }
}

function getAiPlanEvidenceSupportBadges(item: {
  recordType: string;
  verificationMethod?: string;
  artifactRef?: string;
}) {
  if (item.recordType !== "ai-plan-evidence") return [];

  return getAiPlanEvidenceSupportLabels({
    verificationMethod: item.verificationMethod ?? "",
    artifactRef: item.artifactRef ?? "",
  });
}

function getAiPlanEvidenceSupportBadgeClassName(label: string) {
  return label.startsWith("缺")
    ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
    : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
}

function getCrossModuleDiagnosticClassName(level: string) {
  switch (level) {
    case "critical":
      return "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300";
    case "warning":
      return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300";
    case "positive":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
    default:
      return "border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300";
  }
}

function formatAiLoopStatusLabel(
  status: ReviewTrendsChartsProps["aiInsightLoopInsights"]["status"]
) {
  switch (status) {
    case "needs-plan":
      return "待转计划";
    case "needs-review":
      return "待复盘校准";
    case "balanced":
      return "复盘计划闭环";
    default:
      return "待开始";
  }
}

function formatPlanFollowThroughStatusLabel(
  status: ReviewTrendsChartsProps["aiInsightLoopInsights"]["planFollowThrough"]["status"]
) {
  switch (status) {
    case "active":
      return "已有跟进";
    case "waiting":
      return "等待执行";
    case "stale":
      return "缺少后续记录";
    default:
      return "暂无计划";
  }
}

function formatEvidenceQualityLabel(
  quality: ReviewTrendsChartsProps["aiInsightLoopInsights"]["planFollowThrough"]["evidenceQuality"]
) {
  switch (quality) {
    case "strong":
      return "强证据";
    case "partial":
      return "部分对齐";
    case "weak":
      return "弱证据";
    default:
      return "暂无证据";
  }
}

function AiInsightRecordTitleLink(props: {
  item: { id: number; title: string } | null;
  fallback: string;
}) {
  if (!props.item) {
    return <p className="mt-1 text-sm font-medium">{props.fallback}</p>;
  }

  return (
    <Link
      href={buildCustomRecordsHref({ recordId: props.item.id })}
      className="mt-1 block text-sm font-medium text-foreground underline-offset-4 hover:underline"
    >
      {props.item.title}
    </Link>
  );
}

function SummaryCard(props: {
  title: string;
  value: string;
  detail: string;
  icon: ReactNode;
  accentClassName: string;
  bgClassName: string;
}) {
  return (
    <Card className="glass-card border-0">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-3">
          <span className={`rounded-xl p-2 ${props.bgClassName}`}>
            <span className={props.accentClassName}>{props.icon}</span>
          </span>
          <span className="text-sm font-medium text-muted-foreground">
            {props.title}
          </span>
        </div>
        <div className="text-2xl font-semibold tracking-tight">
          {props.value}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{props.detail}</p>
      </CardContent>
    </Card>
  );
}

export default function ReviewTrendsCharts({
  period,
  currentAlgorithm,
  previousAlgorithm,
  currentFocus,
  previousFocus,
  currentGoal,
  previousGoal,
  currentSleep,
  previousSleep,
  currentCustom,
  previousCustom,
  currentAiInsight,
  previousAiInsight,
  overviewSeries,
  consistencySeries,
  algorithmSeries,
  focusSeries,
  goalSeries,
  sleepSeries,
  customSeries,
  aiInsightSeries,
  customNumericActive,
  customFieldTrendOptions,
  selectedCustomFieldTrendId,
  onSelectCustomFieldTrend,
  customFieldTrend,
  recordTypes,
  selectedRecordType,
  onSelectRecordType,
  currentCustomTypeDistribution,
  currentCustomTagDistribution,
  currentCustomTemplateDistribution,
  customReviewInsights,
  aiGovernanceSeries,
  currentAiFocusDistribution,
  recentAiInsightRecords,
  aiInsightLoopInsights,
  scheduleOverview,
}: ReviewTrendsChartsProps) {
  const currentCustomCoverage =
    currentCustom.entries === 0
      ? 0
      : (currentCustom.templateEntries / currentCustom.entries) * 100;
  const previousCustomCoverage =
    previousCustom.entries === 0
      ? 0
      : (previousCustom.templateEntries / previousCustom.entries) * 100;
  const currentTopTag = currentCustomTagDistribution[0] ?? null;
  const currentTopTemplate = currentCustomTemplateDistribution[0] ?? null;
  const currentAiFocus = currentAiFocusDistribution[0] ?? null;
  const currentCustomFieldTrend = customFieldTrend?.current ?? null;
  const previousCustomFieldTrend =
    customFieldTrend?.previous ?? currentCustomFieldTrend;
  const currentCustomFieldAverage =
    currentCustomFieldTrend?.averageValue ?? null;
  const previousCustomFieldAverage =
    previousCustomFieldTrend?.averageValue ?? currentCustomFieldAverage;
  const currentCustomFieldTopValue =
    currentCustomFieldTrend?.topDistribution[0] ?? null;
  const currentScheduleExecution = scheduleOverview.executionTrendRows.at(
    -1
  ) ?? {
    plannedHours: 0,
    actualHours: 0,
    deltaHours: 0,
    completionRate: 0,
  };
  const previousScheduleExecution =
    scheduleOverview.executionTrendRows.at(-2) ?? currentScheduleExecution;
  const topScheduleGapCategory =
    scheduleOverview.categoryExecutionRows.find(
      row => row.plannedHours > row.actualHours
    ) ?? null;
  const customRecordAiReviewHref = buildCustomRecordReviewAiReviewHref({
    insights: customReviewInsights,
    selectedRecordType,
    periodLabel: period === "week" ? "当前周" : "当前月",
  });
  const aiGovernanceReview = customReviewInsights.aiGovernanceReview;
  const aiGovernanceSearchHref = buildSearchCenterHref({
    query: "AI 治理",
  });
  const activeGovernanceActionSearchHref =
    buildDashboardAiGovernanceActionSearchHref("active");
  const dismissedGovernanceActionSearchHref =
    buildDashboardAiGovernanceActionSearchHref("dismissed");
  const completedGovernanceActionSearchHref =
    buildDashboardAiGovernanceActionSearchHref("completed");
  const aiGovernanceTrendReviewHref = buildAiGovernanceTrendReviewHref({
    summary: aiGovernanceReview,
    series: aiGovernanceSeries,
    periodLabel: period === "week" ? "当前周" : "当前月",
  });
  const aiFollowThroughQuestion = buildAiPlanFollowThroughQuestion(
    aiInsightLoopInsights
  );
  const aiFollowThroughReviewFocus = buildAiPlanFollowThroughReviewFocus(
    aiInsightLoopInsights
  );
  const aiPlanRefinementGoal = buildAiPlanRefinementGoal(aiInsightLoopInsights);
  const aiFollowThroughQuestionHref = buildAiAssistantHref({
    action: "memory-query",
    autoRun: true,
    memoryQuestion: aiFollowThroughQuestion,
  });
  const aiFollowThroughReviewHref = buildAiAssistantHref({
    action: "review",
    autoRun: true,
    reviewPeriod: "week",
    reviewFocus: aiFollowThroughReviewFocus,
  });
  const aiPlanRefinementHref = buildAiAssistantHref({
    action: "planning",
    autoRun: true,
    planHorizon: "week",
    planGoal: aiPlanRefinementGoal,
  });
  const aiPlanEvidenceHref = aiInsightLoopInsights.latestPlan
    ? buildAiPlanEvidenceTemplateHref({
        plan: aiInsightLoopInsights.latestPlan,
        planSignals: aiInsightLoopInsights.planFollowThrough.planSignals,
        ...getAiPlanEvidencePrefillFromFollowThrough(
          aiInsightLoopInsights.planFollowThrough
        ),
        evidenceResult:
          "请写下实际完成内容、可验证结果，以及它对应的计划信号。",
        verificationMethod:
          "请写清验证方式，例如测试结果、运行日志、复盘截图、人工验收或对照记录。",
        artifactRef:
          "请填写证据产物，例如文件名、附件、commit、记录 ID、链接或截图说明。",
        noteLines: [
          `当前执行状态：${formatPlanFollowThroughStatusLabel(
            aiInsightLoopInsights.planFollowThrough.status
          )}`,
          `当前证据质量：${formatEvidenceQualityLabel(
            aiInsightLoopInsights.planFollowThrough.evidenceQuality
          )}，评分 ${
            aiInsightLoopInsights.planFollowThrough.evidenceScore
          }，对齐率 ${aiInsightLoopInsights.planFollowThrough.alignmentRate.toFixed(
            0
          )}%。`,
          "请补充：实际完成了什么、对应哪个计划信号、下一步还缺什么证据。",
        ],
      })
    : null;
  const latestPlanEvidenceSupportGaps = aiInsightLoopInsights.latestPlanEvidence
    ? getAiPlanEvidenceSupportGaps({
        verificationMethod:
          aiInsightLoopInsights.latestPlanEvidence.verificationMethod ?? "",
        artifactRef: aiInsightLoopInsights.latestPlanEvidence.artifactRef ?? "",
      })
    : [];
  const latestPlanEvidenceSupportHref =
    aiInsightLoopInsights.latestPlan &&
    aiInsightLoopInsights.latestPlanEvidence &&
    latestPlanEvidenceSupportGaps.length > 0
      ? buildAiPlanEvidenceTemplateHref({
          plan: aiInsightLoopInsights.latestPlan,
          planSignals: aiInsightLoopInsights.planFollowThrough.planSignals,
          evidenceStatus: "partial",
          evidenceScore: aiInsightLoopInsights.planFollowThrough.evidenceScore,
          evidenceResult: `补齐已有证据「${aiInsightLoopInsights.latestPlanEvidence.title}」的验证支撑，避免只留下描述性执行记录。`,
          verificationMethod:
            aiInsightLoopInsights.latestPlanEvidence.verificationMethod ||
            "请补充这条证据如何验证，例如测试通过、运行日志、复盘截图、人工验收或对照记录。",
          artifactRef:
            aiInsightLoopInsights.latestPlanEvidence.artifactRef ||
            "请填写能回溯的产物引用，例如文件名、附件、commit、记录 ID、链接或截图说明。",
          nextGap: `当前最新执行证据缺少${formatAiPlanEvidenceSupportGaps(latestPlanEvidenceSupportGaps)}；请优先补齐可回溯支撑。`,
          noteLines: [
            `待补证据：${aiInsightLoopInsights.latestPlanEvidence.title}（${aiInsightLoopInsights.latestPlanEvidence.date}）`,
            `缺少字段：${latestPlanEvidenceSupportGaps.join("、")}`,
          ],
        })
      : null;
  const shouldIncludeAiEvidenceDiagnosis =
    aiInsightLoopInsights.planFollowThrough.status !== "no-plan";
  const crossModuleTrendDiagnosis = buildCrossModuleTrendDiagnosis({
    period,
    current: {
      algorithmProblems: currentAlgorithm.problems,
      algorithmAcRate: currentAlgorithm.acRate,
      focusMinutes: currentFocus.minutes,
      goalCompletionRate: currentGoal.completionRate,
      goalGap: currentGoal.gap,
      sleepAvgHours: currentSleep.avgHours,
      customEntries: currentCustom.entries,
      scheduleCompletionRate: currentScheduleExecution.completionRate,
      scheduleDeltaHours: currentScheduleExecution.deltaHours,
    },
    previous: {
      algorithmProblems: previousAlgorithm.problems,
      algorithmAcRate: previousAlgorithm.acRate,
      focusMinutes: previousFocus.minutes,
      goalCompletionRate: previousGoal.completionRate,
      goalGap: previousGoal.gap,
      sleepAvgHours: previousSleep.avgHours,
      customEntries: previousCustom.entries,
      scheduleCompletionRate: previousScheduleExecution.completionRate,
      scheduleDeltaHours: previousScheduleExecution.deltaHours,
    },
    customMomentumLevel: customReviewInsights.momentum.level,
    aiEvidenceQuality: shouldIncludeAiEvidenceDiagnosis
      ? aiInsightLoopInsights.planFollowThrough.evidenceQuality
      : undefined,
    aiEvidenceScore: shouldIncludeAiEvidenceDiagnosis
      ? aiInsightLoopInsights.planFollowThrough.evidenceScore
      : undefined,
  });
  const crossModuleTrendReviewHref = buildAiAssistantHref({
    action: "review",
    autoRun: true,
    reviewPeriod: period,
    reviewFocus: buildCrossModuleTrendReviewFocus({
      diagnosis: crossModuleTrendDiagnosis,
      periodLabel: period === "week" ? "当前周" : "当前月",
    }),
  });

  return (
    <div className="px-4 lg:px-8 space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <SummaryCard
          title={period === "week" ? "本周刷题" : "本月刷题"}
          value={`${currentAlgorithm.problems}`}
          detail={getDeltaText(
            currentAlgorithm.problems,
            previousAlgorithm.problems,
            " 题",
            0
          )}
          icon={<Code2 size={18} />}
          accentClassName="text-indigo-500"
          bgClassName="bg-indigo-50 dark:bg-indigo-950/30"
        />
        <SummaryCard
          title={period === "week" ? "本周专注" : "本月专注"}
          value={`${currentFocus.minutes} min`}
          detail={getDeltaText(
            currentFocus.minutes,
            previousFocus.minutes,
            " min",
            0
          )}
          icon={<Timer size={18} />}
          accentClassName="text-rose-500"
          bgClassName="bg-rose-50 dark:bg-rose-950/30"
        />
        <SummaryCard
          title="目标达成率"
          value={`${currentGoal.completionRate.toFixed(0)}%`}
          detail={`${currentGoal.completedProblems}/${currentGoal.targetProblems} 题，缺口 ${currentGoal.gap}`}
          icon={<Target size={18} />}
          accentClassName="text-amber-500"
          bgClassName="bg-amber-50 dark:bg-amber-950/30"
        />
        <SummaryCard
          title="平均睡眠"
          value={formatHours(currentSleep.avgHours)}
          detail={getDeltaText(
            currentSleep.avgHours,
            previousSleep.avgHours,
            "h"
          )}
          icon={<BedDouble size={18} />}
          accentClassName="text-emerald-500"
          bgClassName="bg-emerald-50 dark:bg-emerald-950/30"
        />
        <SummaryCard
          title={
            selectedRecordType === "all"
              ? "自定义记录"
              : `类型 ${selectedRecordType}`
          }
          value={`${currentCustom.entries}`}
          detail={getDeltaText(
            currentCustom.entries,
            previousCustom.entries,
            " 条",
            0
          )}
          icon={<FileText size={18} />}
          accentClassName="text-cyan-500"
          bgClassName="bg-cyan-50 dark:bg-cyan-950/30"
        />
      </div>

      <Card
        className="glass-card border-0"
        data-testid="cross-module-trend-diagnostics"
      >
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-2 py-1 text-xs ${getCrossModuleDiagnosticClassName(
                    crossModuleTrendDiagnosis.level === "warning"
                      ? "warning"
                      : crossModuleTrendDiagnosis.level === "balanced"
                        ? "positive"
                        : "neutral"
                  )}`}
                >
                  趋势诊断条
                </span>
                <p className="text-sm font-semibold">
                  {crossModuleTrendDiagnosis.title}
                </p>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                {crossModuleTrendDiagnosis.summary}
              </p>
              <Button asChild size="sm" variant="outline" className="mt-3">
                <Link href={crossModuleTrendReviewHref}>AI 复盘趋势诊断</Link>
              </Button>
            </div>
            <div className="grid min-w-0 gap-2 sm:grid-cols-2 xl:grid-cols-4">
              {crossModuleTrendDiagnosis.diagnostics.length > 0 ? (
                crossModuleTrendDiagnosis.diagnostics.map(diagnostic => (
                  <div
                    key={diagnostic.id}
                    className={`rounded-xl border p-3 ${getCrossModuleDiagnosticClassName(diagnostic.level)}`}
                    data-level={diagnostic.level}
                    data-testid={`cross-module-trend-diagnostic-${diagnostic.id}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-medium">{diagnostic.title}</p>
                      <span className="shrink-0 text-xs font-semibold">
                        {diagnostic.value}
                      </span>
                    </div>
                    <p className="mt-1 text-xs opacity-85">
                      {diagnostic.detail}
                    </p>
                  </div>
                ))
              ) : (
                <div className="rounded-xl border border-border/60 bg-background/40 p-3 text-sm text-muted-foreground">
                  暂无足够趋势信号
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="glass-card border-0">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <TrendingUp size={18} className="text-indigo-500" />
            跨模块走势
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={overviewSeries}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--border)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11 }}
                  stroke="var(--muted-foreground)"
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="count"
                  tick={{ fontSize: 11 }}
                  stroke="var(--muted-foreground)"
                  axisLine={false}
                  tickLine={false}
                  width={32}
                />
                <YAxis
                  yAxisId="sleep"
                  orientation="right"
                  tick={{ fontSize: 11 }}
                  stroke="var(--muted-foreground)"
                  axisLine={false}
                  tickLine={false}
                  width={32}
                />
                <Tooltip
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                />
                <Legend />
                <Bar
                  yAxisId="count"
                  dataKey="problems"
                  name="刷题数"
                  fill="#6366f1"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  yAxisId="count"
                  dataKey="focusSessions"
                  name="完成番茄"
                  fill="#fb7185"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  yAxisId="count"
                  dataKey="customEntries"
                  name="自定义记录"
                  fill="#06b6d4"
                  radius={[4, 4, 0, 0]}
                />
                <Line
                  yAxisId="sleep"
                  type="monotone"
                  dataKey="avgSleepHours"
                  name="平均睡眠"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="glass-card border-0" data-testid="goal-trend-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Target size={18} className="text-amber-500" />
            目标达成趋势
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <SummaryCard
              title="目标题数"
              value={`${currentGoal.targetProblems}`}
              detail={getDeltaText(
                currentGoal.targetProblems,
                previousGoal.targetProblems,
                " 题",
                0
              )}
              icon={<Target size={16} />}
              accentClassName="text-amber-500"
              bgClassName="bg-amber-50 dark:bg-amber-950/30"
            />
            <SummaryCard
              title="完成题数"
              value={`${currentGoal.completedProblems}`}
              detail={getDeltaText(
                currentGoal.completedProblems,
                previousGoal.completedProblems,
                " 题",
                0
              )}
              icon={<Code2 size={16} />}
              accentClassName="text-indigo-500"
              bgClassName="bg-indigo-50 dark:bg-indigo-950/30"
            />
            <SummaryCard
              title="达成率"
              value={`${currentGoal.completionRate.toFixed(0)}%`}
              detail={getDeltaText(
                currentGoal.completionRate,
                previousGoal.completionRate,
                "%",
                0
              )}
              icon={<TrendingUp size={16} />}
              accentClassName="text-emerald-500"
              bgClassName="bg-emerald-50 dark:bg-emerald-950/30"
            />
            <SummaryCard
              title="当前缺口"
              value={`${currentGoal.gap}`}
              detail={
                currentGoal.gap === 0
                  ? "当前周期目标已覆盖"
                  : "优先补齐未完成题量"
              }
              icon={<GitBranchPlus size={16} />}
              accentClassName="text-rose-500"
              bgClassName="bg-rose-50 dark:bg-rose-950/30"
            />
          </div>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={goalSeries}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--border)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11 }}
                  stroke="var(--muted-foreground)"
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="count"
                  tick={{ fontSize: 11 }}
                  stroke="var(--muted-foreground)"
                  axisLine={false}
                  tickLine={false}
                  width={32}
                  allowDecimals={false}
                />
                <YAxis
                  yAxisId="rate"
                  orientation="right"
                  tick={{ fontSize: 11 }}
                  stroke="var(--muted-foreground)"
                  axisLine={false}
                  tickLine={false}
                  width={32}
                />
                <Tooltip
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                />
                <Legend />
                <Bar
                  yAxisId="count"
                  dataKey="targetProblems"
                  name="目标"
                  fill="#f59e0b"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  yAxisId="count"
                  dataKey="completedProblems"
                  name="完成"
                  fill="#6366f1"
                  radius={[4, 4, 0, 0]}
                />
                <Line
                  yAxisId="rate"
                  type="monotone"
                  dataKey="completionRate"
                  name="达成率"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="glass-card border-0">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Calendar size={18} className="text-sky-500" />
            活跃天数走势
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={consistencySeries}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--border)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11 }}
                  stroke="var(--muted-foreground)"
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11 }}
                  stroke="var(--muted-foreground)"
                  axisLine={false}
                  tickLine={false}
                  width={32}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="algorithmDays"
                  name="算法活跃天数"
                  stroke="#6366f1"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="focusDays"
                  name="专注活跃天数"
                  stroke="#fb7185"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="sleepDays"
                  name="睡眠记录天数"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="customDays"
                  name="自定义记录天数"
                  stroke="#06b6d4"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Code2 size={18} className="text-indigo-500" />
              算法训练趋势
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <SummaryCard
                title="AC 通过率"
                value={`${currentAlgorithm.acRate.toFixed(0)}%`}
                detail={getDeltaText(
                  currentAlgorithm.acRate,
                  previousAlgorithm.acRate,
                  "%",
                  0
                )}
                icon={<Target size={16} />}
                accentClassName="text-blue-500"
                bgClassName="bg-blue-50 dark:bg-blue-950/30"
              />
              <SummaryCard
                title="Rating 变化"
                value={formatDelta(currentAlgorithm.ratingChange, 0)}
                detail={getDeltaText(
                  currentAlgorithm.ratingChange,
                  previousAlgorithm.ratingChange,
                  "",
                  0
                )}
                icon={<TrendingUp size={16} />}
                accentClassName="text-violet-500"
                bgClassName="bg-violet-50 dark:bg-violet-950/30"
              />
            </div>

            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={algorithmSeries}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="count"
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    axisLine={false}
                    tickLine={false}
                    width={30}
                  />
                  <YAxis
                    yAxisId="rate"
                    orientation="right"
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    axisLine={false}
                    tickLine={false}
                    width={32}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                  />
                  <Legend />
                  <Bar
                    yAxisId="count"
                    dataKey="problems"
                    name="刷题数"
                    fill="#6366f1"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    yAxisId="count"
                    dataKey="contests"
                    name="比赛数"
                    fill="#94a3b8"
                    radius={[4, 4, 0, 0]}
                  />
                  <Line
                    yAxisId="rate"
                    type="monotone"
                    dataKey="acRate"
                    name="AC 率"
                    stroke="#2563eb"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Timer size={18} className="text-rose-500" />
              专注趋势
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <SummaryCard
                title="完成番茄"
                value={`${currentFocus.sessions}`}
                detail={getDeltaText(
                  currentFocus.sessions,
                  previousFocus.sessions,
                  " 次",
                  0
                )}
                icon={<Timer size={16} />}
                accentClassName="text-rose-500"
                bgClassName="bg-rose-50 dark:bg-rose-950/30"
              />
              <SummaryCard
                title="平均每次"
                value={`${currentFocus.sessions === 0 ? 0 : Math.round(currentFocus.minutes / currentFocus.sessions)} min`}
                detail="仅统计完成的番茄钟"
                icon={<Target size={16} />}
                accentClassName="text-amber-500"
                bgClassName="bg-amber-50 dark:bg-amber-950/30"
              />
            </div>

            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={focusSeries}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="minutes"
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    axisLine={false}
                    tickLine={false}
                    width={32}
                  />
                  <YAxis
                    yAxisId="sessions"
                    orientation="right"
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    axisLine={false}
                    tickLine={false}
                    width={32}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                  />
                  <Legend />
                  <Bar
                    yAxisId="minutes"
                    dataKey="minutes"
                    name="专注分钟"
                    fill="#f43f5e"
                    radius={[4, 4, 0, 0]}
                  />
                  <Line
                    yAxisId="sessions"
                    type="monotone"
                    dataKey="sessions"
                    name="完成次数"
                    stroke="#fb7185"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="glass-card border-0">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Bot size={18} className="text-sky-500" />
            AI 复盘沉淀
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <SummaryCard
              title="AI 复盘数"
              value={`${currentAiInsight.reviewEntries}`}
              detail={getDeltaText(
                currentAiInsight.reviewEntries,
                previousAiInsight.reviewEntries,
                " 条",
                0
              )}
              icon={<Bot size={16} />}
              accentClassName="text-sky-500"
              bgClassName="bg-sky-50 dark:bg-sky-950/30"
            />
            <SummaryCard
              title="AI 计划数"
              value={`${currentAiInsight.planEntries}`}
              detail={getDeltaText(
                currentAiInsight.planEntries,
                previousAiInsight.planEntries,
                " 条",
                0
              )}
              icon={<Calendar size={16} />}
              accentClassName="text-indigo-500"
              bgClassName="bg-indigo-50 dark:bg-indigo-950/30"
            />
            <SummaryCard
              title="AI 证据数"
              value={`${currentAiInsight.evidenceEntries}`}
              detail={getDeltaText(
                currentAiInsight.evidenceEntries,
                previousAiInsight.evidenceEntries,
                " 条",
                0
              )}
              icon={<FileText size={16} />}
              accentClassName="text-emerald-500"
              bgClassName="bg-emerald-50 dark:bg-emerald-950/30"
            />
            <SummaryCard
              title="沉淀天数"
              value={`${currentAiInsight.activeDays}`}
              detail={getDeltaText(
                currentAiInsight.activeDays,
                previousAiInsight.activeDays,
                " 天",
                0
              )}
              icon={<TrendingUp size={16} />}
              accentClassName="text-cyan-500"
              bgClassName="bg-cyan-50 dark:bg-cyan-950/30"
            />
            <SummaryCard
              title="热门关注点"
              value={currentAiFocus?.tag ?? "暂无"}
              detail={
                currentAiFocus
                  ? `当前周期出现 ${currentAiFocus.count} 次`
                  : "当前周期没有 AI 复盘关注点标签"
              }
              icon={<Target size={16} />}
              accentClassName="text-amber-500"
              bgClassName="bg-amber-50 dark:bg-amber-950/30"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={aiInsightSeries}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    axisLine={false}
                    tickLine={false}
                    width={32}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                  />
                  <Legend />
                  <Bar
                    dataKey="reviewEntries"
                    name="AI 复盘"
                    fill="#38bdf8"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="planEntries"
                    name="AI 计划"
                    fill="#818cf8"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="evidenceEntries"
                    name="AI 执行证据"
                    fill="#34d399"
                    radius={[4, 4, 0, 0]}
                  />
                  <Line
                    type="monotone"
                    dataKey="activeDays"
                    name="沉淀天数"
                    stroke="#06b6d4"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <div className="rounded-xl border border-border/60 bg-background/30 p-4">
              <p className="text-sm font-medium">最近 AI 沉淀</p>
              <div className="mt-3 space-y-3">
                {recentAiInsightRecords.length > 0 ? (
                  recentAiInsightRecords.map(item => {
                    const supportBadges = getAiPlanEvidenceSupportBadges(item);

                    return (
                      <div
                        key={item.id}
                        className="rounded-lg border border-border/60 bg-background/60 p-3"
                      >
                        <p className="text-sm font-medium">{item.title}</p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {item.date} ·{" "}
                          {formatAiInsightRecordTypeLabel(item.recordType)}
                        </p>
                        {supportBadges.length > 0 ? (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {supportBadges.map(label => (
                              <span
                                key={label}
                                className={`rounded-full border px-2 py-0.5 text-[11px] ${getAiPlanEvidenceSupportBadgeClassName(label)}`}
                              >
                                {label}
                              </span>
                            ))}
                          </div>
                        ) : null}
                        <p className="mt-2 text-xs text-muted-foreground line-clamp-3">
                          {item.summary || "暂无摘要"}
                        </p>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-sm text-muted-foreground">
                    还没有保存过 AI 周报/月报、计划或执行证据记录。
                  </p>
                )}
              </div>
            </div>
          </div>

          <div
            className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-4"
            data-testid="ai-insight-loop-insights"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium flex items-center gap-2">
                  <GitBranchPlus size={16} className="text-indigo-500" />
                  AI 复盘-计划闭环
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatAiLoopStatusLabel(aiInsightLoopInsights.status)} · 复盘{" "}
                  {aiInsightLoopInsights.reviewEntries} 条 / 计划{" "}
                  {aiInsightLoopInsights.planEntries} 条 / 复查{" "}
                  {aiInsightLoopInsights.planFollowUpReviewEntries} 条 / 证据{" "}
                  {aiInsightLoopInsights.evidenceEntries} 条
                </p>
              </div>
              <span className="rounded-full bg-background/70 px-2 py-1 text-[11px] text-muted-foreground">
                结构化覆盖 {aiInsightLoopInsights.structuredCoverage.toFixed(0)}
                %
              </span>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-4">
              <div className="rounded-lg border border-border/60 bg-background/50 p-3">
                <p className="text-xs font-medium text-muted-foreground">
                  最新复盘
                </p>
                <AiInsightRecordTitleLink
                  item={aiInsightLoopInsights.latestReview}
                  fallback="暂无"
                />
                {aiInsightLoopInsights.latestReview?.summary ? (
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                    {aiInsightLoopInsights.latestReview.summary}
                  </p>
                ) : null}
              </div>
              <div className="rounded-lg border border-border/60 bg-background/50 p-3">
                <p className="text-xs font-medium text-muted-foreground">
                  最新计划
                </p>
                <AiInsightRecordTitleLink
                  item={aiInsightLoopInsights.latestPlan}
                  fallback="暂无"
                />
                {aiInsightLoopInsights.latestPlan?.summary ? (
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                    {aiInsightLoopInsights.latestPlan.summary}
                  </p>
                ) : null}
              </div>
              <div className="rounded-lg border border-border/60 bg-background/50 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium text-muted-foreground">
                    最新计划复查
                  </p>
                  {aiInsightLoopInsights.latestPlanFollowUpReview ? (
                    <span className="rounded-full bg-background/70 px-2 py-1 text-[11px] text-muted-foreground">
                      已保存
                    </span>
                  ) : null}
                </div>
                <AiInsightRecordTitleLink
                  item={aiInsightLoopInsights.latestPlanFollowUpReview}
                  fallback="暂无"
                />
                {aiInsightLoopInsights.latestPlanFollowUpReview?.summary ? (
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                    {aiInsightLoopInsights.latestPlanFollowUpReview.summary}
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-muted-foreground">
                    保存后的计划复查会回流到这里，帮助你看见“复查之后下一步做什么”。
                  </p>
                )}
              </div>
              <div className="rounded-lg border border-border/60 bg-background/50 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium text-muted-foreground">
                    最新执行证据
                  </p>
                  {aiInsightLoopInsights.latestPlanEvidence ? (
                    <span className="rounded-full bg-background/70 px-2 py-1 text-[11px] text-muted-foreground">
                      已补记
                    </span>
                  ) : null}
                </div>
                <AiInsightRecordTitleLink
                  item={aiInsightLoopInsights.latestPlanEvidence}
                  fallback="暂无"
                />
                {aiInsightLoopInsights.latestPlanEvidence?.summary ? (
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                    {aiInsightLoopInsights.latestPlanEvidence.summary}
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-muted-foreground">
                    显式证据会优先用于判断 AI 计划是否真的被执行。
                  </p>
                )}
                {aiInsightLoopInsights.latestPlanEvidence
                  ?.verificationMethod ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    验证方式：
                    {
                      aiInsightLoopInsights.latestPlanEvidence
                        .verificationMethod
                    }
                  </p>
                ) : null}
                {aiInsightLoopInsights.latestPlanEvidence?.artifactRef ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    证据产物：
                    {aiInsightLoopInsights.latestPlanEvidence.artifactRef}
                  </p>
                ) : null}
                {latestPlanEvidenceSupportHref ? (
                  <div
                    className="mt-3 rounded-lg border border-amber-500/25 bg-amber-500/10 p-2"
                    data-testid="latest-plan-evidence-support-gap"
                  >
                    <p className="text-xs text-muted-foreground">
                      {`缺少${formatAiPlanEvidenceSupportGaps(latestPlanEvidenceSupportGaps)}，建议补齐测试、日志、附件、commit 或记录 ID。`}
                    </p>
                    <Button
                      asChild
                      size="sm"
                      variant="secondary"
                      className="mt-2 h-7 px-2 text-xs"
                    >
                      <Link href={latestPlanEvidenceSupportHref}>
                        补齐证据支撑
                      </Link>
                    </Button>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-border/60 bg-background/45 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">
                  计划执行跟踪
                </p>
                <span className="rounded-full bg-background/70 px-2 py-1 text-[11px] text-muted-foreground">
                  {formatPlanFollowThroughStatusLabel(
                    aiInsightLoopInsights.planFollowThrough.status
                  )}
                </span>
              </div>
              <p className="mt-2 text-sm font-medium">
                后续记录{" "}
                {aiInsightLoopInsights.planFollowThrough.followUpRecords} 条 ·
                活跃日{" "}
                {aiInsightLoopInsights.planFollowThrough.followUpActiveDays} 天
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                证据质量：
                {formatEvidenceQualityLabel(
                  aiInsightLoopInsights.planFollowThrough.evidenceQuality
                )}{" "}
                · 对齐{" "}
                {aiInsightLoopInsights.planFollowThrough.alignedFollowUpRecords}
                /{aiInsightLoopInsights.planFollowThrough.followUpRecords} ·{" "}
                {aiInsightLoopInsights.planFollowThrough.alignmentRate.toFixed(
                  0
                )}
                % · 显式证据{" "}
                {
                  aiInsightLoopInsights.planFollowThrough
                    .explicitEvidenceRecords
                }{" "}
                条 · 带验证{" "}
                {
                  aiInsightLoopInsights.planFollowThrough
                    .verifiedEvidenceRecords
                }{" "}
                条 · 带产物{" "}
                {
                  aiInsightLoopInsights.planFollowThrough
                    .artifactEvidenceRecords
                }{" "}
                条 · 评分{" "}
                {aiInsightLoopInsights.planFollowThrough.evidenceScore}
              </p>
              {aiInsightLoopInsights.planFollowThrough.latestFollowUp ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  最新跟进：
                  {
                    aiInsightLoopInsights.planFollowThrough.latestFollowUp.title
                  }{" "}
                  ·{" "}
                  {
                    aiInsightLoopInsights.planFollowThrough.latestFollowUp
                      .recordType
                  }
                </p>
              ) : null}
              {aiInsightLoopInsights.planFollowThrough.matchingTags.length >
              0 ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  匹配信号：
                  {aiInsightLoopInsights.planFollowThrough.matchingTags.join(
                    "、"
                  )}
                </p>
              ) : null}
              {aiInsightLoopInsights.planFollowThrough.planSignals.length >
              0 ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  计划信号：
                  {aiInsightLoopInsights.planFollowThrough.planSignals.join(
                    "、"
                  )}
                </p>
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button asChild size="sm" variant="outline">
                  <Link href={aiFollowThroughQuestionHref}>追问执行偏差</Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link href={aiFollowThroughReviewHref}>生成复盘校准</Link>
                </Button>
                {aiInsightLoopInsights.latestPlanFollowUpReview ? (
                  <Button asChild size="sm" variant="outline">
                    <Link href={aiPlanRefinementHref}>转成修正计划</Link>
                  </Button>
                ) : null}
                {aiPlanEvidenceHref ? (
                  <Button asChild size="sm" variant="outline">
                    <Link href={aiPlanEvidenceHref}>补记执行证据</Link>
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="mt-4 space-y-2">
              {aiInsightLoopInsights.suggestedFollowUps.map(item => (
                <p key={item} className="text-xs text-muted-foreground">
                  {item}
                </p>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <BedDouble size={18} className="text-emerald-500" />
              睡眠趋势
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <SummaryCard
                title="平均质量"
                value={`${currentSleep.avgQuality.toFixed(1)}/5`}
                detail={getDeltaText(
                  currentSleep.avgQuality,
                  previousSleep.avgQuality,
                  "",
                  1
                )}
                icon={<BedDouble size={16} />}
                accentClassName="text-emerald-500"
                bgClassName="bg-emerald-50 dark:bg-emerald-950/30"
              />
              <SummaryCard
                title="记录天数"
                value={`${currentSleep.days}`}
                detail={getDeltaText(
                  currentSleep.days,
                  previousSleep.days,
                  " 天",
                  0
                )}
                icon={<Calendar size={16} />}
                accentClassName="text-sky-500"
                bgClassName="bg-sky-50 dark:bg-sky-950/30"
              />
            </div>

            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sleepSeries}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="hours"
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    axisLine={false}
                    tickLine={false}
                    width={32}
                  />
                  <YAxis
                    yAxisId="quality"
                    orientation="right"
                    domain={[0, 5]}
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    axisLine={false}
                    tickLine={false}
                    width={32}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                  />
                  <Legend />
                  <Line
                    yAxisId="hours"
                    type="monotone"
                    dataKey="avgHours"
                    name="平均睡眠"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  <Line
                    yAxisId="quality"
                    type="monotone"
                    dataKey="avgQuality"
                    name="平均质量"
                    stroke="#34d399"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <FileText size={18} className="text-cyan-500" />
                自定义记录趋势
              </CardTitle>
              <Select
                value={selectedRecordType}
                onValueChange={onSelectRecordType}
              >
                <SelectTrigger className="w-full lg:w-[220px]">
                  <SelectValue placeholder="选择记录类型" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部类型</SelectItem>
                  {recordTypes.map(recordType => (
                    <SelectItem key={recordType} value={recordType}>
                      {recordType}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <SummaryCard
                title="记录条数"
                value={`${currentCustom.entries}`}
                detail={getDeltaText(
                  currentCustom.entries,
                  previousCustom.entries,
                  " 条",
                  0
                )}
                icon={<FileText size={16} />}
                accentClassName="text-cyan-500"
                bgClassName="bg-cyan-50 dark:bg-cyan-950/30"
              />
              <SummaryCard
                title="活跃天数"
                value={`${currentCustom.activeDays}`}
                detail={getDeltaText(
                  currentCustom.activeDays,
                  previousCustom.activeDays,
                  " 天",
                  0
                )}
                icon={<TrendingUp size={16} />}
                accentClassName="text-teal-500"
                bgClassName="bg-teal-50 dark:bg-teal-950/30"
              />
              <SummaryCard
                title="模板覆盖率"
                value={`${currentCustomCoverage.toFixed(0)}%`}
                detail={getDeltaText(
                  currentCustomCoverage,
                  previousCustomCoverage,
                  "%",
                  0
                )}
                icon={<Target size={16} />}
                accentClassName="text-amber-500"
                bgClassName="bg-amber-50 dark:bg-amber-950/30"
              />
              <SummaryCard
                title="热门标签"
                value={currentTopTag?.tag ?? "暂无"}
                detail={
                  currentTopTag
                    ? `当前周期出现 ${currentTopTag.count} 次`
                    : "当前周期没有标签数据"
                }
                icon={<TrendingUp size={16} />}
                accentClassName="text-violet-500"
                bgClassName="bg-violet-50 dark:bg-violet-950/30"
              />
            </div>

            <p className="text-xs text-muted-foreground">
              {currentTopTemplate
                ? `当前周期最常用模板：${currentTopTemplate.templateName}（${currentTopTemplate.count} 条）`
                : "当前周期暂无模板记录，适合逐步把高频自由记录沉淀成模板。"}
            </p>

            <div
              className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4"
              data-testid="custom-record-ai-review-hints"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">AI 复盘提示</p>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-background/70 px-2 py-1 text-[11px] text-muted-foreground">
                    {customReviewInsights.momentum.label}
                  </span>
                  <span className="rounded-full bg-background/70 px-2 py-1 text-[11px] text-muted-foreground">
                    覆盖率{" "}
                    {customReviewInsights.currentTemplateCoverage.toFixed(0)}%
                    （
                    {formatDelta(customReviewInsights.templateCoverageDelta, 0)}
                    %）
                  </span>
                </div>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                {customReviewInsights.momentum.summary}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                建议动作：{customReviewInsights.momentum.suggestedAction}
              </p>
              <div className="mt-3 space-y-2">
                {customReviewInsights.suggestedFocuses.map(focus => (
                  <p key={focus} className="text-xs text-muted-foreground">
                    {focus}
                  </p>
                ))}
              </div>
              {aiGovernanceReview.totalRecords > 0 ? (
                <div
                  className="mt-3 rounded-lg border border-sky-500/25 bg-sky-500/10 p-3"
                  data-testid="custom-record-ai-governance-review"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-medium text-foreground">
                      AI 治理复盘
                    </p>
                    <span className="rounded-full bg-background/70 px-2 py-1 text-[11px] text-muted-foreground">
                      {aiGovernanceReview.totalRecords} 条治理记录
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    快照 {aiGovernanceReview.snapshotRecords} 条 / 处置计划{" "}
                    {aiGovernanceReview.actionPlanRecords} 条 / Provider 健康{" "}
                    {aiGovernanceReview.providerHealthReports} 条。
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    治理评分：最新{" "}
                    {formatOptionalScore(aiGovernanceReview.latestScore)}，均值{" "}
                    {formatOptionalScore(aiGovernanceReview.averageScore)}
                    ，较上一周期{" "}
                    {formatOptionalScoreDelta(
                      aiGovernanceReview.scoreTrendDelta
                    )}
                    。
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Provider 关注接口 {aiGovernanceReview.unstableProviderCount}{" "}
                    个（较上一周期{" "}
                    {formatSignedWhole(
                      aiGovernanceReview.unstableProviderTrendDelta
                    )}{" "}
                    个）；仍有处置项的计划 {aiGovernanceReview.openActionPlans}{" "}
                    条，共 {aiGovernanceReview.plannedActionItems}{" "}
                    项（较上一周期{" "}
                    {formatSignedWhole(aiGovernanceReview.actionItemTrendDelta)}{" "}
                    项）。
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    治理行动状态：可执行{" "}
                    {aiGovernanceReview.activeGovernanceActions} 项（较上一周期{" "}
                    {formatSignedWhole(
                      aiGovernanceReview.activeGovernanceActionTrendDelta
                    )}{" "}
                    项）；已暂隐 {aiGovernanceReview.dismissedGovernanceActions}{" "}
                    项（较上一周期{" "}
                    {formatSignedWhole(
                      aiGovernanceReview.dismissedGovernanceActionTrendDelta
                    )}{" "}
                    项）；已处理{" "}
                    {aiGovernanceReview.completedGovernanceActions} 项（较上一周期{" "}
                    {formatSignedWhole(
                      aiGovernanceReview.completedGovernanceActionTrendDelta
                    )}{" "}
                    项）。
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    风险分布：
                    {formatAiGovernanceRiskDistribution(
                      aiGovernanceReview.riskLevelCounts
                    )}
                  </p>
                  <div
                    className="mt-3 rounded-lg border border-background/70 bg-background/35 p-3"
                    data-testid="custom-record-ai-governance-trend"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-medium text-foreground">
                        AI 治理趋势
                      </p>
                      <span className="rounded-full bg-background/70 px-2 py-1 text-[11px] text-muted-foreground">
                        {period === "week" ? "周趋势" : "月趋势"}
                      </span>
                    </div>
                    <div className="mt-3 h-[220px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={aiGovernanceSeries}>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="var(--border)"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="label"
                            tick={{ fontSize: 11 }}
                            stroke="var(--muted-foreground)"
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            yAxisId="count"
                            tick={{ fontSize: 11 }}
                            stroke="var(--muted-foreground)"
                            axisLine={false}
                            tickLine={false}
                            width={30}
                            allowDecimals={false}
                          />
                          <YAxis
                            yAxisId="score"
                            orientation="right"
                            domain={[0, 100]}
                            tick={{ fontSize: 11 }}
                            stroke="var(--muted-foreground)"
                            axisLine={false}
                            tickLine={false}
                            width={34}
                          />
                          <Tooltip
                            contentStyle={{
                              background: "var(--popover)",
                              border: "1px solid var(--border)",
                              borderRadius: "10px",
                              fontSize: "12px",
                            }}
                          />
                          <Legend />
                          <Bar
                            yAxisId="count"
                            dataKey="totalRecords"
                            name="治理记录"
                            fill="#38bdf8"
                            radius={[4, 4, 0, 0]}
                          />
                          <Bar
                            yAxisId="count"
                            dataKey="plannedActionItems"
                            name="处置项"
                            fill="#f59e0b"
                            radius={[4, 4, 0, 0]}
                          />
                          <Bar
                            yAxisId="count"
                            dataKey="unstableProviderCount"
                            name="Provider 风险"
                            fill="#fb7185"
                            radius={[4, 4, 0, 0]}
                          />
                          <Bar
                            yAxisId="count"
                            dataKey="activeGovernanceActions"
                            name="可执行行动"
                            fill="#22c55e"
                            radius={[4, 4, 0, 0]}
                          />
                          <Bar
                            yAxisId="count"
                            dataKey="dismissedGovernanceActions"
                            name="已暂隐行动"
                            fill="#f97316"
                            radius={[4, 4, 0, 0]}
                          />
                          <Bar
                            yAxisId="count"
                            dataKey="completedGovernanceActions"
                            name="已处理行动"
                            fill="#14b8a6"
                            radius={[4, 4, 0, 0]}
                          />
                          <Line
                            yAxisId="score"
                            type="monotone"
                            dataKey="avgScore"
                            name="治理均分"
                            stroke="#0ea5e9"
                            strokeWidth={2.5}
                            dot={{ r: 3 }}
                          />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      柱状显示治理记录、处置项、Provider 风险以及行动状态，折线显示每周期治理快照均分。
                    </p>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="outline">
                      <Link href={aiGovernanceSearchHref}>查看治理记录</Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link href={activeGovernanceActionSearchHref}>
                        查看可执行行动
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link href={dismissedGovernanceActionSearchHref}>
                        查看已暂隐行动
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link href={completedGovernanceActionSearchHref}>
                        查看已处理行动
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="secondary">
                      <Link href={customRecordAiReviewHref}>
                        AI 复盘治理记录
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link href={aiGovernanceTrendReviewHref}>
                        AI 复盘治理趋势
                      </Link>
                    </Button>
                  </div>
                </div>
              ) : null}
              <div className="mt-3">
                <Button asChild size="sm" variant="outline">
                  <Link href={customRecordAiReviewHref}>AI 生成记录复盘</Link>
                </Button>
              </div>
            </div>

            <div
              className="rounded-xl border border-teal-500/20 bg-teal-500/5 p-4"
              data-testid="custom-record-field-trend"
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <p className="text-sm font-medium">模板字段周/月趋势</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {customFieldTrend
                      ? `${customFieldTrend.option.templateName} · ${customFieldTrend.option.fieldLabel}`
                      : "暂无可分析的结构化模板字段"}
                  </p>
                </div>
                {customFieldTrendOptions.length > 0 ? (
                  <Select
                    value={selectedCustomFieldTrendId}
                    onValueChange={onSelectCustomFieldTrend}
                  >
                    <SelectTrigger className="w-full lg:w-[260px]">
                      <SelectValue placeholder="选择模板字段" />
                    </SelectTrigger>
                    <SelectContent>
                      {customFieldTrendOptions.map(option => (
                        <SelectItem key={option.id} value={option.id}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null}
              </div>

              {customFieldTrend && currentCustomFieldTrend ? (
                <>
                  <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <SummaryCard
                      title="字段覆盖率"
                      value={`${currentCustomFieldTrend.coverageRate.toFixed(0)}%`}
                      detail={getDeltaText(
                        currentCustomFieldTrend.coverageRate,
                        previousCustomFieldTrend?.coverageRate ?? 0,
                        "%",
                        0
                      )}
                      icon={<Target size={16} />}
                      accentClassName="text-teal-500"
                      bgClassName="bg-teal-50 dark:bg-teal-950/30"
                    />
                    <SummaryCard
                      title="填写样本"
                      value={`${currentCustomFieldTrend.filledCount}/${currentCustomFieldTrend.totalRecords}`}
                      detail="当前周期已填写 / 模板记录"
                      icon={<FileText size={16} />}
                      accentClassName="text-cyan-500"
                      bgClassName="bg-cyan-50 dark:bg-cyan-950/30"
                    />
                    <SummaryCard
                      title="字段均值"
                      value={
                        currentCustomFieldAverage == null
                          ? "暂无"
                          : currentCustomFieldAverage.toFixed(1)
                      }
                      detail={
                        currentCustomFieldAverage == null
                          ? "非数值字段看分布"
                          : getDeltaText(
                              currentCustomFieldAverage,
                              previousCustomFieldAverage ?? 0,
                              "",
                              1
                            )
                      }
                      icon={<TrendingUp size={16} />}
                      accentClassName="text-emerald-500"
                      bgClassName="bg-emerald-50 dark:bg-emerald-950/30"
                    />
                    <SummaryCard
                      title="高频值"
                      value={currentCustomFieldTopValue?.label ?? "暂无"}
                      detail={
                        currentCustomFieldTopValue
                          ? `当前周期出现 ${currentCustomFieldTopValue.count} 次`
                          : "当前周期没有分布数据"
                      }
                      icon={<GitBranchPlus size={16} />}
                      accentClassName="text-violet-500"
                      bgClassName="bg-violet-50 dark:bg-violet-950/30"
                    />
                  </div>

                  <div className="mt-4 h-[240px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={customFieldTrend.buckets}>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="var(--border)"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 11 }}
                          stroke="var(--muted-foreground)"
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          yAxisId="count"
                          tick={{ fontSize: 11 }}
                          stroke="var(--muted-foreground)"
                          axisLine={false}
                          tickLine={false}
                          width={32}
                          allowDecimals={false}
                        />
                        <YAxis
                          yAxisId="rate"
                          orientation="right"
                          tick={{ fontSize: 11 }}
                          stroke="var(--muted-foreground)"
                          axisLine={false}
                          tickLine={false}
                          width={34}
                        />
                        <Tooltip
                          contentStyle={{
                            background: "var(--popover)",
                            border: "1px solid var(--border)",
                            borderRadius: "10px",
                            fontSize: "12px",
                          }}
                        />
                        <Legend />
                        <Bar
                          yAxisId="count"
                          dataKey="totalRecords"
                          name="模板记录"
                          fill="#99f6e4"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          yAxisId="count"
                          dataKey="filledCount"
                          name="已填写"
                          fill="#14b8a6"
                          radius={[4, 4, 0, 0]}
                        />
                        <Line
                          yAxisId="rate"
                          type="monotone"
                          dataKey="coverageRate"
                          name="覆盖率"
                          stroke="#0f766e"
                          strokeWidth={2.5}
                          dot={{ r: 3 }}
                        />
                        {customFieldTrend.option.fieldType === "number" ? (
                          <Line
                            yAxisId="rate"
                            type="monotone"
                            dataKey="averageValue"
                            name="字段均值"
                            stroke="#f59e0b"
                            strokeWidth={2.5}
                            dot={{ r: 3 }}
                          />
                        ) : null}
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </>
              ) : (
                <p className="mt-3 text-xs text-muted-foreground">
                  使用自定义记录模板并填写字段后，这里会按周/月展示字段覆盖率、填写量和数值均值。
                </p>
              )}
            </div>

            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={customSeries}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="entries"
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    axisLine={false}
                    tickLine={false}
                    width={32}
                  />
                  <YAxis
                    yAxisId="value"
                    orientation="right"
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    axisLine={false}
                    tickLine={false}
                    width={32}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                  />
                  <Legend />
                  <Bar
                    yAxisId="entries"
                    dataKey="freeformEntries"
                    stackId="entries"
                    name="自由记录"
                    fill="#67e8f9"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    yAxisId="entries"
                    dataKey="templateEntries"
                    stackId="entries"
                    name="模板记录"
                    fill="#0891b2"
                    radius={[4, 4, 0, 0]}
                  />
                  {customNumericActive ? (
                    <Line
                      yAxisId="value"
                      type="monotone"
                      dataKey="avgValue"
                      name="平均数值"
                      stroke="#0f766e"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                  ) : null}
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={currentCustomTypeDistribution.slice(0, 8)}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="var(--border)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="recordType"
                      tick={{ fontSize: 11 }}
                      stroke="var(--muted-foreground)"
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11 }}
                      stroke="var(--muted-foreground)"
                      axisLine={false}
                      tickLine={false}
                      width={32}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "var(--popover)",
                        border: "1px solid var(--border)",
                        borderRadius: "10px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar
                      dataKey="count"
                      name="当前周期条数"
                      fill="#22d3ee"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={currentCustomTagDistribution}
                    layout="vertical"
                    margin={{ left: 8 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="var(--border)"
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11 }}
                      stroke="var(--muted-foreground)"
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                    />
                    <YAxis
                      dataKey="tag"
                      type="category"
                      tick={{ fontSize: 11 }}
                      stroke="var(--muted-foreground)"
                      axisLine={false}
                      tickLine={false}
                      width={72}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "var(--popover)",
                        border: "1px solid var(--border)",
                        borderRadius: "10px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar
                      dataKey="count"
                      name="标签出现次数"
                      fill="#8b5cf6"
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Calendar size={18} className="text-amber-500" />
              计划 vs 实际执行趋势
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <SummaryCard
                title={period === "week" ? "本周计划" : "本月计划"}
                value={formatHours(currentScheduleExecution.plannedHours)}
                detail={`今日安排 ${scheduleOverview.todayBlocks} 个时间块`}
                icon={<Calendar size={16} />}
                accentClassName="text-amber-500"
                bgClassName="bg-amber-50 dark:bg-amber-950/30"
              />
              <SummaryCard
                title="实际完成"
                value={formatHours(currentScheduleExecution.actualHours)}
                detail={getDeltaText(
                  currentScheduleExecution.actualHours,
                  previousScheduleExecution.actualHours,
                  "h"
                )}
                icon={<Timer size={16} />}
                accentClassName="text-emerald-500"
                bgClassName="bg-emerald-50 dark:bg-emerald-950/30"
              />
              <SummaryCard
                title="计划兑现率"
                value={`${currentScheduleExecution.completionRate.toFixed(0)}%`}
                detail={getDeltaText(
                  currentScheduleExecution.completionRate,
                  previousScheduleExecution.completionRate,
                  "%",
                  0
                )}
                icon={<TrendingUp size={16} />}
                accentClassName="text-violet-500"
                bgClassName="bg-violet-50 dark:bg-violet-950/30"
              />
              <SummaryCard
                title="最大缺口"
                value={formatHours(
                  topScheduleGapCategory
                    ? Math.max(
                        0,
                        topScheduleGapCategory.plannedHours -
                          topScheduleGapCategory.actualHours
                      )
                    : 0
                )}
                detail={
                  topScheduleGapCategory
                    ? `${topScheduleGapCategory.label} ${formatHours(
                        topScheduleGapCategory.actualHours
                      )}/${formatHours(topScheduleGapCategory.plannedHours)}`
                    : "当前周期无计划缺口"
                }
                icon={<GitBranchPlus size={16} />}
                accentClassName="text-rose-500"
                bgClassName="bg-rose-50 dark:bg-rose-950/30"
              />
            </div>

            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={scheduleOverview.executionTrendRows}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="hours"
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    axisLine={false}
                    tickLine={false}
                    width={32}
                  />
                  <YAxis
                    yAxisId="rate"
                    orientation="right"
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    axisLine={false}
                    tickLine={false}
                    width={32}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    yAxisId="hours"
                    dataKey="plannedHours"
                    name="计划小时"
                    fill="#f59e0b"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    yAxisId="hours"
                    dataKey="actualHours"
                    name="实际小时"
                    fill="#10b981"
                    radius={[4, 4, 0, 0]}
                  />
                  <Line
                    yAxisId="rate"
                    type="monotone"
                    dataKey="completionRate"
                    name="兑现率"
                    stroke="#8b5cf6"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Target size={18} className="text-amber-500" />
              当前分类计划兑现
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[360px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={scheduleOverview.categoryExecutionRows}
                  layout="vertical"
                  margin={{ left: 12 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border)"
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    dataKey="label"
                    type="category"
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    axisLine={false}
                    tickLine={false}
                    width={72}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="plannedHours"
                    name="计划小时"
                    fill="#fbbf24"
                    radius={[0, 4, 4, 0]}
                  />
                  <Bar
                    dataKey="actualHours"
                    name="实际小时"
                    fill="#34d399"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
