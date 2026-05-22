import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { flushSync } from "react-dom";
import { motion } from "framer-motion";
import { TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import DeferredSection from "@/components/DeferredSection";
import { trpc } from "@/lib/trpc";
import {
  buildAiPlanEvidenceGapQueue,
  buildAiPlanEvidenceGapQueuePlanHref,
  buildAiPlanEvidenceGapSprintHref,
  getAiPlanEvidenceGapHealthAdvice,
} from "@/lib/aiPlanEvidenceGaps";
import { buildSearchCenterHref } from "@/lib/searchRoute";
import {
  buildAiInsightLoopInsights,
  buildAiInsightSeries,
  buildCurrentAiFocusDistribution,
  listRecentAiInsightRecords,
} from "@/lib/aiInsightReview";
import {
  calcSleepHours,
  clampPercent,
  createTimeBuckets,
  getBucketIndexForDateKey,
  type ReviewPeriod,
} from "@/lib/review";
import {
  buildAiGovernanceReviewSeries,
  buildAiGovernanceTrendReviewHref,
  buildCurrentCustomTagDistribution,
  buildCurrentCustomTemplateDistribution,
  buildCurrentCustomTypeDistribution,
  buildCustomRecordReviewAiReviewHref,
  buildCustomRecordReviewInsights,
  buildCustomRecordReviewSeries,
  formatAiGovernanceTrendReviewJson,
  formatAiGovernanceTrendReviewMarkdown,
  formatCustomRecordReviewInsightJson,
  formatCustomRecordReviewInsightMarkdown,
} from "@/lib/customRecordReview";
import {
  CUSTOM_RECORD_TEMPLATES_KEY,
  parseCustomRecordTemplates,
  type CustomRecordTemplate,
} from "@/lib/customRecordTemplates";
import {
  REVIEW_TRENDS_PRESETS_KEY,
  buildReviewPresetLabel,
  createReviewPreset,
  findMatchingReviewPreset,
  parseReviewPresets,
  serializeReviewPresets,
  upsertReviewPreset,
  type ReviewPreset,
} from "@/lib/reviewPresets";
import {
  buildTemplateFieldBucketTrend,
  countStructuredTemplateRecords,
} from "@/lib/customRecordFieldAnalytics";
import { summarizeCustomRecordTemplateQuality } from "@/lib/customRecordTemplateQuality";
import { buildCustomRecordTemplateOptimizationHref } from "@/lib/customRecordTemplateOptimization";
import { buildCustomRecordsHref } from "@/lib/recordsRoute";
import { buildReviewHref, parseReviewRoute } from "@/lib/reviewRoute";
import { Link, useLocation, useSearch } from "wouter";
import { toast } from "sonner";

const ReviewTrendsCharts = lazy(
  () => import("@/components/charts/ReviewTrendsCharts")
);

const DAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const SCHEDULE_CATEGORY_LABELS: Record<string, string> = {
  study: "学习",
  algorithm: "算法",
  dl: "深度学习",
  exercise: "运动",
  sleep: "睡眠",
  meal: "用餐",
  break: "休息",
  other: "其他",
};
const AI_PLAN_EVIDENCE_GAP_SEARCH_HREF = buildSearchCenterHref({
  query: "证据缺口",
  section: "evidence-gaps",
});
const AI_GOVERNANCE_RECORD_SEARCH_HREF = buildSearchCenterHref({
  query: "AI 治理",
});

function formatBlockHours(block: {
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
}) {
  const start = block.startHour * 60 + block.startMinute;
  const end = block.endHour * 60 + block.endMinute;
  return Math.max(0, end - start) / 60;
}

function countWeekdayOccurrences(start: Date, end: Date, dayOfWeek: number) {
  let count = 0;
  const cursor = new Date(start);
  cursor.setHours(12, 0, 0, 0);
  const limit = end.getTime();

  while (cursor.getTime() < limit) {
    if (cursor.getDay() === dayOfWeek) count += 1;
    cursor.setDate(cursor.getDate() + 1);
  }

  return count;
}

function endOfLocalDay(date: Date) {
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  return end;
}

function roundHours(value: number) {
  return Math.round(value * 100) / 100;
}

function getReviewAiPlanEvidenceAdviceClassName(severity: string) {
  switch (severity) {
    case "critical":
      return "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300";
    case "warning":
      return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300";
    case "success":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
    default:
      return "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300";
  }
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

async function copyTextToClipboard(value: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "true");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  document.body.removeChild(textarea);
}

function downloadTextFile(
  filename: string,
  content: string,
  type = "text/markdown;charset=utf-8"
) {
  const blob = new Blob([content], {
    type,
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function downloadMarkdownFile(filename: string, content: string) {
  downloadTextFile(filename, content);
}

function buildCustomFieldTrendOptions(input: {
  customRecordTemplates: CustomRecordTemplate[];
  recordType: string;
  structuredCounts: Map<string, number>;
}) {
  return input.customRecordTemplates
    .filter(template => !template.recordType.startsWith("ai-"))
    .filter(template =>
      input.recordType === "all"
        ? true
        : template.recordType === input.recordType
    )
    .flatMap(template => {
      const recordCount = input.structuredCounts.get(template.id) ?? 0;
      if (recordCount === 0) return [];

      return template.fields.map(field => ({
        id: `${template.id}::${field.key}`,
        templateId: template.id,
        fieldKey: field.key,
        templateName: template.name,
        fieldLabel: field.label,
        fieldType: field.type,
        recordCount,
        label: `${template.name} / ${field.label}`,
      }));
    })
    .sort((left, right) => {
      if (right.recordCount !== left.recordCount) {
        return right.recordCount - left.recordCount;
      }
      if (left.fieldType !== right.fieldType) {
        return left.fieldType === "number" ? -1 : 1;
      }
      return left.label.localeCompare(right.label);
    });
}

export default function ReviewTrends() {
  const routeSearch = useSearch();
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const routeState = useMemo(
    () => parseReviewRoute(routeSearch),
    [routeSearch]
  );
  const requestedPeriod = routeState.period;
  const requestedRecordType = routeState.recordType;
  const requestedCustomFieldTrendId = routeState.fieldTrend;
  const requestedPresetId = routeState.preset;
  const queryOptions = {
    retry: false,
    refetchOnWindowFocus: false,
  } as const;
  const [period, setPeriod] = useState<ReviewPeriod>(routeState.period);
  const [selectedRecordType, setSelectedRecordType] = useState<string>(
    routeState.recordType
  );
  const [selectedCustomFieldTrendId, setSelectedCustomFieldTrendId] =
    useState<string>(routeState.fieldTrend);
  const [reviewPresetLabelInput, setReviewPresetLabelInput] = useState("");
  const [reviewPresets, setReviewPresets] = useState<ReviewPreset[]>([]);
  const [highlightPresetId, setHighlightPresetId] = useState<string | null>(
    null
  );
  const presetRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const contests =
    trpc.contest.list.useQuery(undefined, queryOptions).data ?? [];
  const problems =
    trpc.problem.list.useQuery(undefined, queryOptions).data ?? [];
  const dailyGoals =
    trpc.dailyGoal.list.useQuery(undefined, queryOptions).data ?? [];
  const pomodoros =
    trpc.pomodoro.list.useQuery(undefined, queryOptions).data ?? [];
  const sleepRecords =
    trpc.sleep.list.useQuery(undefined, queryOptions).data ?? [];
  const customRecords =
    trpc.customRecord.list.useQuery(undefined, queryOptions).data ?? [];
  const scheduleBlocks =
    trpc.schedule.list.useQuery(undefined, queryOptions).data ?? [];
  const customRecordTemplatesRaw =
    trpc.settings.get.useQuery(
      { key: CUSTOM_RECORD_TEMPLATES_KEY },
      queryOptions
    ).data ?? null;
  const reviewPresetsRaw =
    trpc.settings.get.useQuery({ key: REVIEW_TRENDS_PRESETS_KEY }, queryOptions)
      .data ?? null;
  const saveReviewPresetsMutation = trpc.settings.set.useMutation({
    onError: error => toast.error(error.message),
  });
  const customRecordTemplates = useMemo(
    () => parseCustomRecordTemplates(customRecordTemplatesRaw),
    [customRecordTemplatesRaw]
  );

  const buckets = useMemo(() => createTimeBuckets(period), [period]);

  const recordTypes = useMemo(
    () =>
      Array.from(new Set(customRecords.map(record => record.recordType)))
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b)),
    [customRecords]
  );

  useEffect(() => {
    if (requestedPeriod === "week" || requestedPeriod === "month") {
      if (period !== requestedPeriod) setPeriod(requestedPeriod);
    }
  }, [period, requestedPeriod]);

  useEffect(() => {
    if (!requestedRecordType) return;
    if (
      requestedRecordType === "all" ||
      recordTypes.includes(requestedRecordType)
    ) {
      if (selectedRecordType !== requestedRecordType) {
        setSelectedRecordType(requestedRecordType);
      }
    }
  }, [recordTypes, requestedRecordType, selectedRecordType]);

  useEffect(() => {
    if (!highlightPresetId) return;
    presetRefs.current[highlightPresetId]?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
    const timeoutId = window.setTimeout(() => {
      setHighlightPresetId(current =>
        current === highlightPresetId ? null : current
      );
    }, 4_000);
    return () => window.clearTimeout(timeoutId);
  }, [highlightPresetId]);

  useEffect(() => {
    if (selectedRecordType === "all") return;
    if (recordTypes.includes(selectedRecordType)) return;
    setSelectedRecordType(recordTypes[0] ?? "all");
  }, [recordTypes, selectedRecordType]);

  const structuredTemplateRecordCounts = useMemo(
    () => countStructuredTemplateRecords(customRecords),
    [customRecords]
  );

  const customFieldTrendOptions = useMemo(
    () =>
      buildCustomFieldTrendOptions({
        customRecordTemplates,
        recordType: selectedRecordType,
        structuredCounts: structuredTemplateRecordCounts,
      }),
    [customRecordTemplates, selectedRecordType, structuredTemplateRecordCounts]
  );

  useEffect(() => {
    if (customFieldTrendOptions.length === 0) {
      if (selectedCustomFieldTrendId) setSelectedCustomFieldTrendId("");
      return;
    }
    if (
      requestedCustomFieldTrendId &&
      customFieldTrendOptions.some(
        option => option.id === requestedCustomFieldTrendId
      )
    ) {
      if (selectedCustomFieldTrendId !== requestedCustomFieldTrendId) {
        setSelectedCustomFieldTrendId(requestedCustomFieldTrendId);
      }
      return;
    }
    if (
      customFieldTrendOptions.some(
        option => option.id === selectedCustomFieldTrendId
      )
    ) {
      return;
    }
    setSelectedCustomFieldTrendId(customFieldTrendOptions[0].id);
  }, [
    customFieldTrendOptions,
    requestedCustomFieldTrendId,
    selectedCustomFieldTrendId,
  ]);

  useEffect(() => {
    setReviewPresets(parseReviewPresets(reviewPresetsRaw));
  }, [reviewPresetsRaw]);

  const replaceReviewLocation = (href: string) => {
    if (typeof window === "undefined") return;
    const currentPath = `${window.location.pathname}${window.location.search}`;
    if (currentPath !== href) {
      setLocation(href, { replace: true });
    }
  };

  const activeReviewPreset = useMemo(
    () =>
      findMatchingReviewPreset(reviewPresets, {
        period,
        recordType: selectedRecordType,
        fieldTrend: selectedCustomFieldTrendId,
      }),
    [period, reviewPresets, selectedCustomFieldTrendId, selectedRecordType]
  );

  const currentReviewHref = useMemo(
    () =>
      buildReviewHref({
        period,
        recordType: selectedRecordType,
        fieldTrend: selectedCustomFieldTrendId,
        preset: activeReviewPreset?.id ?? "",
      }),
    [
      activeReviewPreset?.id,
      period,
      selectedCustomFieldTrendId,
      selectedRecordType,
    ]
  );

  useEffect(() => {
    if (!requestedPresetId) return;
    const preset =
      reviewPresets.find(item => item.id === requestedPresetId) ?? null;
    if (!preset) return;

    if (
      requestedPeriod !== preset.period ||
      requestedRecordType !== preset.recordType ||
      requestedCustomFieldTrendId !== preset.fieldTrend
    ) {
      replaceReviewLocation(
        buildReviewHref({
          period: preset.period,
          recordType: preset.recordType,
          fieldTrend: preset.fieldTrend,
          preset: preset.id,
        })
      );
    }

    if (period !== preset.period) setPeriod(preset.period);
    if (selectedRecordType !== preset.recordType) {
      setSelectedRecordType(preset.recordType);
    }
    if (selectedCustomFieldTrendId !== preset.fieldTrend) {
      setSelectedCustomFieldTrendId(preset.fieldTrend);
    }
  }, [
    period,
    requestedCustomFieldTrendId,
    requestedPeriod,
    requestedPresetId,
    requestedRecordType,
    reviewPresets,
    selectedCustomFieldTrendId,
    selectedRecordType,
  ]);

  const buildPresetAwareReviewHref = (nextState: {
    period: ReviewPeriod;
    recordType: string;
    fieldTrend: string;
  }) =>
    buildReviewHref({
      ...nextState,
      preset: findMatchingReviewPreset(reviewPresets, nextState)?.id ?? "",
    });

  const handlePeriodChange = (nextPeriod: ReviewPeriod) => {
    replaceReviewLocation(
      buildPresetAwareReviewHref({
        period: nextPeriod,
        recordType: selectedRecordType,
        fieldTrend: selectedCustomFieldTrendId,
      })
    );
    setPeriod(nextPeriod);
  };

  const handleRecordTypeChange = (nextRecordType: string) => {
    const nextFieldTrendOptions = buildCustomFieldTrendOptions({
      customRecordTemplates,
      recordType: nextRecordType,
      structuredCounts: structuredTemplateRecordCounts,
    });
    const nextFieldTrend = nextFieldTrendOptions.some(
      option => option.id === selectedCustomFieldTrendId
    )
      ? selectedCustomFieldTrendId
      : (nextFieldTrendOptions[0]?.id ?? "");

    replaceReviewLocation(
      buildPresetAwareReviewHref({
        period,
        recordType: nextRecordType,
        fieldTrend: nextFieldTrend,
      })
    );
    setSelectedRecordType(nextRecordType);
    setSelectedCustomFieldTrendId(nextFieldTrend);
  };

  const handleCustomFieldTrendChange = (nextFieldTrend: string) => {
    replaceReviewLocation(
      buildPresetAwareReviewHref({
        period,
        recordType: selectedRecordType,
        fieldTrend: nextFieldTrend,
      })
    );
    setSelectedCustomFieldTrendId(nextFieldTrend);
  };

  const algorithmSeries = useMemo(() => {
    const rows = buckets.map(bucket => ({
      label: bucket.label,
      rangeLabel: bucket.rangeLabel,
      problems: 0,
      acProblems: 0,
      contests: 0,
      ratingChange: 0,
      acRate: 0,
      activeDays: 0,
      dayKeys: new Set<string>(),
    }));

    for (const problem of problems) {
      const idx = getBucketIndexForDateKey(problem.date, buckets);
      if (idx === -1) continue;
      rows[idx].problems += 1;
      rows[idx].dayKeys.add(problem.date);
      if (problem.status === "AC") rows[idx].acProblems += 1;
    }

    for (const contest of contests) {
      const idx = getBucketIndexForDateKey(contest.date, buckets);
      if (idx === -1) continue;
      rows[idx].contests += 1;
      rows[idx].ratingChange += contest.ratingChange;
      rows[idx].dayKeys.add(contest.date);
    }

    return rows.map(({ dayKeys, ...row }) => ({
      ...row,
      acRate: clampPercent(
        row.problems === 0 ? 0 : (row.acProblems / row.problems) * 100
      ),
      activeDays: dayKeys.size,
    }));
  }, [buckets, contests, problems]);

  const goalSeries = useMemo(() => {
    const rows = buckets.map(bucket => ({
      label: bucket.label,
      rangeLabel: bucket.rangeLabel,
      targetProblems: 0,
      completedProblems: 0,
      completionRate: 0,
      gap: 0,
      activeDays: 0,
      dayKeys: new Set<string>(),
    }));

    for (const goal of dailyGoals) {
      const idx = getBucketIndexForDateKey(goal.date, buckets);
      if (idx === -1) continue;
      rows[idx].targetProblems += goal.targetProblems;
      rows[idx].completedProblems += goal.completedProblems;
      rows[idx].dayKeys.add(goal.date);
    }

    return rows.map(({ dayKeys, ...row }) => {
      const gap = Math.max(0, row.targetProblems - row.completedProblems);
      return {
        ...row,
        completionRate: clampPercent(
          row.targetProblems === 0
            ? 0
            : (row.completedProblems / row.targetProblems) * 100
        ),
        gap,
        activeDays: dayKeys.size,
      };
    });
  }, [buckets, dailyGoals]);

  const focusSeries = useMemo(() => {
    const rows = buckets.map(bucket => ({
      label: bucket.label,
      rangeLabel: bucket.rangeLabel,
      sessions: 0,
      minutes: 0,
      activeDays: 0,
      dayKeys: new Set<string>(),
    }));

    for (const session of pomodoros) {
      if (!session.completed) continue;
      const idx = getBucketIndexForDateKey(session.date, buckets);
      if (idx === -1) continue;
      rows[idx].sessions += 1;
      rows[idx].minutes += session.duration;
      rows[idx].dayKeys.add(session.date);
    }

    return rows.map(({ dayKeys, ...row }) => ({
      ...row,
      activeDays: dayKeys.size,
    }));
  }, [buckets, pomodoros]);

  const sleepSeries = useMemo(() => {
    const rows = buckets.map(bucket => ({
      label: bucket.label,
      rangeLabel: bucket.rangeLabel,
      avgHours: 0,
      avgQuality: 0,
      totalHours: 0,
      totalQuality: 0,
      days: 0,
    }));

    for (const record of sleepRecords) {
      const idx = getBucketIndexForDateKey(record.date, buckets);
      if (idx === -1) continue;
      rows[idx].days += 1;
      rows[idx].totalHours += calcSleepHours(record.bedTime, record.wakeTime);
      rows[idx].totalQuality += record.quality;
    }

    return rows.map(row => ({
      ...row,
      avgHours: row.days === 0 ? 0 : row.totalHours / row.days,
      avgQuality: row.days === 0 ? 0 : row.totalQuality / row.days,
    }));
  }, [buckets, sleepRecords]);

  const customSeries = useMemo(() => {
    return buildCustomRecordReviewSeries(
      customRecords,
      buckets,
      selectedRecordType
    );
  }, [buckets, customRecords, selectedRecordType]);
  const selectedCustomFieldTrendOption =
    customFieldTrendOptions.find(
      option => option.id === selectedCustomFieldTrendId
    ) ??
    customFieldTrendOptions[0] ??
    null;
  const customFieldTrend = useMemo(() => {
    if (!selectedCustomFieldTrendOption) return null;
    const template = customRecordTemplates.find(
      item => item.id === selectedCustomFieldTrendOption.templateId
    );
    if (!template) return null;
    const bucketsTrend = buildTemplateFieldBucketTrend(
      customRecords,
      template,
      selectedCustomFieldTrendOption.fieldKey,
      buckets
    );
    if (!bucketsTrend) return null;

    return {
      option: selectedCustomFieldTrendOption,
      buckets: bucketsTrend,
      current: bucketsTrend[bucketsTrend.length - 1] ?? null,
      previous:
        bucketsTrend[bucketsTrend.length - 2] ??
        bucketsTrend[bucketsTrend.length - 1] ??
        null,
    };
  }, [
    buckets,
    customRecordTemplates,
    customRecords,
    selectedCustomFieldTrendOption,
  ]);

  const currentCustomTypeDistribution = useMemo(() => {
    return buildCurrentCustomTypeDistribution(customRecords, buckets);
  }, [buckets, customRecords]);

  const currentCustomTagDistribution = useMemo(
    () =>
      buildCurrentCustomTagDistribution(
        customRecords,
        buckets,
        selectedRecordType
      ),
    [buckets, customRecords, selectedRecordType]
  );
  const currentCustomTemplateDistribution = useMemo(
    () =>
      buildCurrentCustomTemplateDistribution(
        customRecords,
        buckets,
        selectedRecordType
      ),
    [buckets, customRecords, selectedRecordType]
  );
  const customReviewInsights = useMemo(
    () =>
      buildCustomRecordReviewInsights(
        customRecords,
        buckets,
        selectedRecordType
      ),
    [buckets, customRecords, selectedRecordType]
  );
  const aiGovernanceSeries = useMemo(
    () =>
      buildAiGovernanceReviewSeries(customRecords, buckets, selectedRecordType),
    [buckets, customRecords, selectedRecordType]
  );
  const customReviewPeriodLabel = period === "week" ? "当前周" : "当前月";
  const aiGovernanceTrendReviewHref = useMemo(
    () =>
      buildAiGovernanceTrendReviewHref({
        summary: customReviewInsights.aiGovernanceReview,
        series: aiGovernanceSeries,
        periodLabel: customReviewPeriodLabel,
      }),
    [aiGovernanceSeries, customReviewInsights, customReviewPeriodLabel]
  );
  const aiGovernanceTrendReviewMarkdown = useMemo(
    () =>
      formatAiGovernanceTrendReviewMarkdown({
        summary: customReviewInsights.aiGovernanceReview,
        series: aiGovernanceSeries,
        periodLabel: customReviewPeriodLabel,
      }),
    [aiGovernanceSeries, customReviewInsights, customReviewPeriodLabel]
  );
  const aiGovernanceTrendReviewJson = useMemo(
    () =>
      formatAiGovernanceTrendReviewJson({
        summary: customReviewInsights.aiGovernanceReview,
        series: aiGovernanceSeries,
        periodLabel: customReviewPeriodLabel,
      }),
    [aiGovernanceSeries, customReviewInsights, customReviewPeriodLabel]
  );
  const customRecordReviewMarkdown = useMemo(
    () =>
      formatCustomRecordReviewInsightMarkdown({
        insights: customReviewInsights,
        selectedRecordType,
        periodLabel: customReviewPeriodLabel,
        reviewHref: currentReviewHref,
        selectedCustomFieldTrendId: selectedCustomFieldTrendOption?.id,
      }),
    [
      customReviewInsights,
      customReviewPeriodLabel,
      currentReviewHref,
      selectedCustomFieldTrendOption?.id,
      selectedRecordType,
    ]
  );
  const customRecordReviewJson = useMemo(
    () =>
      formatCustomRecordReviewInsightJson({
        insights: customReviewInsights,
        selectedRecordType,
        periodLabel: customReviewPeriodLabel,
        reviewHref: currentReviewHref,
        selectedCustomFieldTrendId: selectedCustomFieldTrendOption?.id,
      }),
    [
      customReviewInsights,
      customReviewPeriodLabel,
      currentReviewHref,
      selectedCustomFieldTrendOption?.id,
      selectedRecordType,
    ]
  );
  const customRecordReviewAiHref = useMemo(
    () =>
      buildCustomRecordReviewAiReviewHref({
        insights: customReviewInsights,
        selectedRecordType,
        periodLabel: customReviewPeriodLabel,
        reviewHref: currentReviewHref,
        selectedCustomFieldTrendId: selectedCustomFieldTrendOption?.id,
      }),
    [
      customReviewInsights,
      customReviewPeriodLabel,
      currentReviewHref,
      selectedCustomFieldTrendOption?.id,
      selectedRecordType,
    ]
  );
  const customFieldTrendBackfillHref = useMemo(() => {
    if (!selectedCustomFieldTrendOption) return null;

    return buildCustomRecordsHref({
      templateId: selectedCustomFieldTrendOption.templateId,
      highlightField: selectedCustomFieldTrendOption.fieldKey,
    });
  }, [selectedCustomFieldTrendOption]);
  const templateQualitySummary = useMemo(
    () => summarizeCustomRecordTemplateQuality(customRecordTemplates),
    [customRecordTemplates]
  );
  const reviewableTemplateReports = useMemo(
    () =>
      templateQualitySummary.reports.filter(report => {
        const template = customRecordTemplates.find(
          item => item.id === report.templateId
        );
        return template ? !template.recordType.startsWith("ai-") : false;
      }),
    [customRecordTemplates, templateQualitySummary.reports]
  );
  const weakestTemplate = useMemo(() => {
    const lowestReviewableReport =
      reviewableTemplateReports.length === 0
        ? null
        : reviewableTemplateReports.reduce((lowest, report) =>
            report.score < lowest.score ? report : lowest
          );

    return (
      customRecordTemplates.find(
        template => template.id === lowestReviewableReport?.templateId
      ) ?? null
    );
  }, [customRecordTemplates, reviewableTemplateReports]);
  const weakestTemplateOptimizationHref = useMemo(
    () =>
      weakestTemplate
        ? buildCustomRecordTemplateOptimizationHref(
            weakestTemplate,
            reviewableTemplateReports.find(
              report => report.templateId === weakestTemplate.id
            ) ?? undefined
          )
        : null,
    [reviewableTemplateReports, weakestTemplate]
  );
  const aiInsightSeries = useMemo(
    () => buildAiInsightSeries(customRecords, buckets),
    [buckets, customRecords]
  );
  const currentAiFocusDistribution = useMemo(
    () => buildCurrentAiFocusDistribution(customRecords, buckets),
    [buckets, customRecords]
  );
  const recentAiInsightRecords = useMemo(
    () => listRecentAiInsightRecords(customRecords, 5),
    [customRecords]
  );
  const aiInsightLoopInsights = useMemo(
    () => buildAiInsightLoopInsights(customRecords, buckets),
    [buckets, customRecords]
  );

  const scheduleOverview = useMemo(() => {
    const dayRows = DAYS.map((day, dayOfWeek) => ({
      day,
      hours: scheduleBlocks
        .filter(block => block.dayOfWeek === dayOfWeek)
        .reduce((sum, block) => sum + formatBlockHours(block), 0),
    }));

    const categoryMap = new Map<string, number>();
    for (const block of scheduleBlocks) {
      const key = block.category;
      categoryMap.set(
        key,
        (categoryMap.get(key) ?? 0) + formatBlockHours(block)
      );
    }

    const categoryRows = Array.from(categoryMap.entries())
      .map(([category, hours]) => ({
        category,
        label: SCHEDULE_CATEGORY_LABELS[category] ?? category,
        hours,
      }))
      .sort((a, b) => b.hours - a.hours);

    const totalHours = dayRows.reduce((sum, row) => sum + row.hours, 0);
    const longestBlock = scheduleBlocks.reduce<
      (typeof scheduleBlocks)[number] | null
    >(
      (max, block) =>
        !max || formatBlockHours(block) > formatBlockHours(max) ? block : max,
      null
    );
    const todayBlocks = scheduleBlocks.filter(
      block => block.dayOfWeek === new Date().getDay()
    ).length;

    const executionTrendRows = buckets.map(bucket => ({
      label: bucket.label,
      rangeLabel: bucket.rangeLabel,
      plannedHours: 0,
      actualHours: 0,
      deltaHours: 0,
      completionRate: 0,
    }));
    const currentBucket = buckets[buckets.length - 1] ?? null;
    const currentPlanningLimit = endOfLocalDay(new Date());
    const currentCategoryExecutionMap = new Map<
      string,
      {
        category: string;
        label: string;
        plannedHours: number;
        actualHours: number;
      }
    >();
    const ensureCategoryExecutionRow = (category: string) => {
      const existing = currentCategoryExecutionMap.get(category);
      if (existing) return existing;
      const row = {
        category,
        label: SCHEDULE_CATEGORY_LABELS[category] ?? category,
        plannedHours: 0,
        actualHours: 0,
      };
      currentCategoryExecutionMap.set(category, row);
      return row;
    };

    for (const block of scheduleBlocks) {
      const blockHours = formatBlockHours(block);
      buckets.forEach((bucket, index) => {
        const plannedEnd =
          bucket === currentBucket &&
          bucket.start.getTime() <= currentPlanningLimit.getTime() &&
          bucket.end.getTime() > currentPlanningLimit.getTime()
            ? currentPlanningLimit
            : bucket.end;
        const occurrences = countWeekdayOccurrences(
          bucket.start,
          plannedEnd,
          block.dayOfWeek
        );
        const plannedHours = blockHours * occurrences;
        executionTrendRows[index].plannedHours += plannedHours;

        if (bucket === currentBucket && plannedHours > 0) {
          ensureCategoryExecutionRow(block.category).plannedHours +=
            plannedHours;
        }
      });
    }

    for (const session of pomodoros) {
      if (!session.completed) continue;
      const idx = getBucketIndexForDateKey(session.date, buckets);
      if (idx === -1) continue;
      const actualHours = session.duration / 60;
      executionTrendRows[idx].actualHours += actualHours;

      if (buckets[idx] === currentBucket) {
        ensureCategoryExecutionRow(session.category).actualHours += actualHours;
      }
    }

    const normalizedExecutionTrendRows = executionTrendRows.map(row => {
      const plannedHours = roundHours(row.plannedHours);
      const actualHours = roundHours(row.actualHours);
      return {
        ...row,
        plannedHours,
        actualHours,
        deltaHours: roundHours(actualHours - plannedHours),
        completionRate: clampPercent(
          plannedHours === 0 ? 0 : (actualHours / plannedHours) * 100
        ),
      };
    });
    const categoryExecutionRows = Array.from(
      currentCategoryExecutionMap.values()
    )
      .map(row => {
        const plannedHours = roundHours(row.plannedHours);
        const actualHours = roundHours(row.actualHours);
        return {
          ...row,
          plannedHours,
          actualHours,
          deltaHours: roundHours(actualHours - plannedHours),
          completionRate: clampPercent(
            plannedHours === 0 ? 0 : (actualHours / plannedHours) * 100
          ),
        };
      })
      .sort((a, b) => {
        const gapA = Math.max(0, a.plannedHours - a.actualHours);
        const gapB = Math.max(0, b.plannedHours - b.actualHours);
        return gapB - gapA || b.actualHours - a.actualHours;
      });

    return {
      dayRows,
      categoryRows,
      executionTrendRows: normalizedExecutionTrendRows,
      categoryExecutionRows,
      totalHours,
      categoryCount: categoryRows.length,
      longestBlockHours: longestBlock ? formatBlockHours(longestBlock) : 0,
      todayBlocks,
    };
  }, [buckets, pomodoros, scheduleBlocks]);

  const currentAlgorithm = algorithmSeries[algorithmSeries.length - 1] ?? {
    problems: 0,
    acRate: 0,
    contests: 0,
    ratingChange: 0,
  };
  const previousAlgorithm =
    algorithmSeries[algorithmSeries.length - 2] ?? currentAlgorithm;
  const currentFocus = focusSeries[focusSeries.length - 1] ?? {
    sessions: 0,
    minutes: 0,
  };
  const previousFocus = focusSeries[focusSeries.length - 2] ?? currentFocus;
  const currentGoal = goalSeries[goalSeries.length - 1] ?? {
    targetProblems: 0,
    completedProblems: 0,
    completionRate: 0,
    gap: 0,
    activeDays: 0,
  };
  const previousGoal = goalSeries[goalSeries.length - 2] ?? currentGoal;
  const currentSleep = sleepSeries[sleepSeries.length - 1] ?? {
    avgHours: 0,
    avgQuality: 0,
    days: 0,
  };
  const previousSleep = sleepSeries[sleepSeries.length - 2] ?? currentSleep;
  const currentCustom = customSeries[customSeries.length - 1] ?? {
    entries: 0,
    avgValue: 0,
    numericTotal: 0,
    numericCount: 0,
    activeDays: 0,
    templateEntries: 0,
    freeformEntries: 0,
  };
  const previousCustom = customSeries[customSeries.length - 2] ?? currentCustom;
  const currentAiInsight = aiInsightSeries[aiInsightSeries.length - 1] ?? {
    reviewEntries: 0,
    planEntries: 0,
    evidenceEntries: 0,
    totalEntries: 0,
    activeDays: 0,
  };
  const previousAiInsight =
    aiInsightSeries[aiInsightSeries.length - 2] ?? currentAiInsight;
  const consistencySeries = useMemo(
    () =>
      buckets.map((bucket, index) => ({
        label: bucket.label,
        rangeLabel: bucket.rangeLabel,
        algorithmDays: algorithmSeries[index]?.activeDays ?? 0,
        focusDays: focusSeries[index]?.activeDays ?? 0,
        sleepDays: sleepSeries[index]?.days ?? 0,
        customDays: customSeries[index]?.activeDays ?? 0,
      })),
    [algorithmSeries, buckets, customSeries, focusSeries, sleepSeries]
  );

  const overviewSeries = useMemo(
    () =>
      buckets.map((bucket, index) => ({
        label: bucket.label,
        rangeLabel: bucket.rangeLabel,
        problems: algorithmSeries[index]?.problems ?? 0,
        focusSessions: focusSeries[index]?.sessions ?? 0,
        customEntries: customSeries[index]?.entries ?? 0,
        avgSleepHours: sleepSeries[index]?.avgHours ?? 0,
      })),
    [algorithmSeries, buckets, customSeries, focusSeries, sleepSeries]
  );

  const customNumericActive = customSeries.some(row => row.numericCount > 0);
  const aiPlanEvidenceSupportGap =
    customReviewInsights.aiPlanEvidenceSupportGap;
  const aiGovernanceReview = customReviewInsights.aiGovernanceReview;
  const currentAiPlanEvidenceGapQueue = useMemo(() => {
    const currentBucketIndex = buckets.length - 1;
    if (currentBucketIndex < 0) return buildAiPlanEvidenceGapQueue([]);

    return buildAiPlanEvidenceGapQueue(
      customRecords.filter(record => {
        if (
          selectedRecordType !== "all" &&
          record.recordType !== selectedRecordType
        ) {
          return false;
        }

        return (
          getBucketIndexForDateKey(record.date, buckets) === currentBucketIndex
        );
      })
    );
  }, [buckets, customRecords, selectedRecordType]);
  const nextAiPlanEvidenceGap = currentAiPlanEvidenceGapQueue.nextItem;
  const currentAiPlanEvidenceHighRiskTriageHref = useMemo(
    () =>
      buildAiPlanEvidenceGapQueuePlanHref({
        queue: currentAiPlanEvidenceGapQueue,
        scope: "high-risk",
      }),
    [currentAiPlanEvidenceGapQueue]
  );
  const currentAiPlanEvidenceStaleTriageHref = useMemo(
    () =>
      buildAiPlanEvidenceGapQueuePlanHref({
        queue: currentAiPlanEvidenceGapQueue,
        scope: "stale",
      }),
    [currentAiPlanEvidenceGapQueue]
  );
  const currentAiPlanEvidenceGapHealthAdvice = useMemo(
    () =>
      getAiPlanEvidenceGapHealthAdvice(currentAiPlanEvidenceGapQueue, {
        maxItems: 2,
      }),
    [currentAiPlanEvidenceGapQueue]
  );
  const currentAiPlanEvidenceSprintHref = useMemo(
    () => buildAiPlanEvidenceGapSprintHref(currentAiPlanEvidenceGapQueue),
    [currentAiPlanEvidenceGapQueue]
  );
  const persistReviewPresets = async (
    nextRawPresets: ReturnType<typeof parseReviewPresets>
  ) => {
    const previousPresets = reviewPresets;
    const previousQueryData = reviewPresetsRaw;
    const serialized = serializeReviewPresets(nextRawPresets);
    flushSync(() => {
      setReviewPresets(nextRawPresets);
    });
    utils.settings.get.setData({ key: REVIEW_TRENDS_PRESETS_KEY }, serialized);
    try {
      await saveReviewPresetsMutation.mutateAsync({
        key: REVIEW_TRENDS_PRESETS_KEY,
        value: serialized,
      });
    } catch (error) {
      flushSync(() => {
        setReviewPresets(previousPresets);
      });
      utils.settings.get.setData(
        { key: REVIEW_TRENDS_PRESETS_KEY },
        previousQueryData
      );
      throw error;
    }
  };
  const handleSaveCurrentPreset = async () => {
    const fieldTrendLabel = selectedCustomFieldTrendOption?.label ?? null;
    const nextLabel =
      reviewPresetLabelInput.trim() ||
      buildReviewPresetLabel({
        period,
        recordType: selectedRecordType,
        fieldTrendLabel,
      });
    const preset = activeReviewPreset
      ? {
          ...activeReviewPreset,
          label: nextLabel,
          updatedAt: new Date().toISOString(),
        }
      : createReviewPreset({
          label: nextLabel,
          period,
          recordType: selectedRecordType,
          fieldTrend: selectedCustomFieldTrendId,
        });
    const previousHref = currentReviewHref;
    const nextHref = buildReviewHref({
      period,
      recordType: selectedRecordType,
      fieldTrend: selectedCustomFieldTrendId,
      preset: preset.id,
    });

    try {
      replaceReviewLocation(nextHref);
      await persistReviewPresets(upsertReviewPreset(reviewPresets, preset));
      setHighlightPresetId(preset.id);
      setReviewPresetLabelInput("");
      toast.success("已保存复盘预设，已定位到预设");
    } catch {
      replaceReviewLocation(previousHref);
      toast.error("保存复盘预设失败");
    }
  };
  const handleOpenReviewPreset = (presetId: string) => {
    const preset = reviewPresets.find(item => item.id === presetId) ?? null;
    if (!preset) return;

    replaceReviewLocation(
      buildReviewHref({
        period: preset.period,
        recordType: preset.recordType,
        fieldTrend: preset.fieldTrend,
        preset: preset.id,
      })
    );
    setPeriod(preset.period);
    setSelectedRecordType(preset.recordType);
    setSelectedCustomFieldTrendId(preset.fieldTrend);
  };
  const handleDeleteReviewPreset = async (presetId: string) => {
    const nextReviewPresets = reviewPresets.filter(
      preset => preset.id !== presetId
    );
    const shouldClearPresetRoute =
      requestedPresetId === presetId || activeReviewPreset?.id === presetId;
    const previousHref = currentReviewHref;
    const nextPresetId = shouldClearPresetRoute
      ? (findMatchingReviewPreset(nextReviewPresets, {
          period,
          recordType: selectedRecordType,
          fieldTrend: selectedCustomFieldTrendId,
        })?.id ?? "")
      : requestedPresetId;
    const nextHref = buildReviewHref({
      period,
      recordType: selectedRecordType,
      fieldTrend: selectedCustomFieldTrendId,
      preset: nextPresetId,
    });
    try {
      if (shouldClearPresetRoute) {
        replaceReviewLocation(nextHref);
      }
      await persistReviewPresets(nextReviewPresets);
      toast.success("已删除复盘预设");
    } catch {
      if (shouldClearPresetRoute) {
        replaceReviewLocation(previousHref);
      }
      toast.error("删除复盘预设失败");
    }
  };
  const handleCopyActivePresetLink = async () => {
    if (!activeReviewPreset) return;

    try {
      const origin =
        typeof window === "undefined" ? "" : window.location.origin;
      await copyTextToClipboard(
        `${origin}${buildReviewHref({
          period: activeReviewPreset.period,
          recordType: activeReviewPreset.recordType,
          fieldTrend: activeReviewPreset.fieldTrend,
          preset: activeReviewPreset.id,
        })}`
      );
      toast.success("已复制预设链接");
    } catch {
      toast.error("复制预设链接失败");
    }
  };
  const handleCopyCurrentReviewLink = async () => {
    try {
      const origin =
        typeof window === "undefined" ? "" : window.location.origin;
      await copyTextToClipboard(`${origin}${currentReviewHref}`);
      toast.success("已复制当前复盘视图链接");
    } catch {
      toast.error("复制当前复盘视图链接失败");
    }
  };
  const handleCopyCustomReviewSummary = async () => {
    try {
      await copyTextToClipboard(customRecordReviewMarkdown);
      toast.success("已复制记录复盘摘要");
    } catch {
      toast.error("复制记录复盘摘要失败");
    }
  };
  const handleDownloadCustomReviewSummary = () => {
    try {
      const datePart = new Date().toISOString().slice(0, 10);
      downloadMarkdownFile(
        `yurritime-custom-record-review-${datePart}.md`,
        customRecordReviewMarkdown
      );
      toast.success("已下载记录复盘摘要");
    } catch {
      toast.error("下载记录复盘摘要失败");
    }
  };
  const handleCopyCustomReviewJson = async () => {
    try {
      await copyTextToClipboard(customRecordReviewJson);
      toast.success("已复制记录复盘 JSON");
    } catch {
      toast.error("复制记录复盘 JSON 失败");
    }
  };
  const handleDownloadCustomReviewJson = () => {
    try {
      const datePart = new Date().toISOString().slice(0, 10);
      downloadTextFile(
        `yurritime-custom-record-review-${datePart}.json`,
        customRecordReviewJson,
        "application/json;charset=utf-8"
      );
      toast.success("已下载记录复盘 JSON");
    } catch {
      toast.error("下载记录复盘 JSON 失败");
    }
  };
  const handleCopyAiGovernanceTrendSummary = async () => {
    try {
      await copyTextToClipboard(aiGovernanceTrendReviewMarkdown);
      toast.success("已复制 AI 治理趋势摘要");
    } catch {
      toast.error("复制 AI 治理趋势摘要失败");
    }
  };
  const handleDownloadAiGovernanceTrendSummary = () => {
    try {
      const datePart = new Date().toISOString().slice(0, 10);
      downloadMarkdownFile(
        `yurritime-ai-governance-trend-${datePart}.md`,
        aiGovernanceTrendReviewMarkdown
      );
      toast.success("已下载 AI 治理趋势摘要");
    } catch {
      toast.error("下载 AI 治理趋势摘要失败");
    }
  };
  const handleCopyAiGovernanceTrendJson = async () => {
    try {
      await copyTextToClipboard(aiGovernanceTrendReviewJson);
      toast.success("已复制 AI 治理趋势 JSON");
    } catch {
      toast.error("复制 AI 治理趋势 JSON 失败");
    }
  };
  const handleDownloadAiGovernanceTrendJson = () => {
    try {
      const datePart = new Date().toISOString().slice(0, 10);
      downloadTextFile(
        `yurritime-ai-governance-trend-${datePart}.json`,
        aiGovernanceTrendReviewJson,
        "application/json;charset=utf-8"
      );
      toast.success("已下载 AI 治理趋势 JSON");
    } catch {
      toast.error("下载 AI 治理趋势 JSON 失败");
    }
  };

  return (
    <div className="pb-24 lg:pb-8">
      <div className="relative overflow-hidden glow-indigo">
        <div className="relative px-6 lg:px-8 pt-8 pb-6">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between"
          >
            <div>
              <h1 className="text-2xl lg:text-3xl font-bold tracking-tight flex items-center gap-2">
                <TrendingUp className="text-indigo-500" size={24} />
                统计与复盘
              </h1>
              <p className="text-muted-foreground mt-1 text-sm lg:text-base max-w-2xl">
                用周视角或月视角回看算法训练、专注时长、睡眠质量和自定义记录，判断趋势而不是只看单点数据。
              </p>
            </div>

            <div className="inline-flex rounded-xl border border-border/70 bg-background/80 p-1">
              <Button
                size="sm"
                variant={period === "week" ? "default" : "ghost"}
                onClick={() => handlePeriodChange("week")}
              >
                周趋势
              </Button>
              <Button
                size="sm"
                variant={period === "month" ? "default" : "ghost"}
                onClick={() => handlePeriodChange("month")}
              >
                月趋势
              </Button>
            </div>
          </motion.div>
        </div>
      </div>

      <div className="px-4 lg:px-8 mb-6">
        <Card
          className="glass-card border-0"
          data-testid="review-export-actions"
        >
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">
              复盘导出与模板健康
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-1 text-sm text-muted-foreground">
                <p>
                  {customReviewPeriodLabel} ·{" "}
                  {selectedRecordType === "all"
                    ? "全部自定义记录"
                    : selectedRecordType}
                  ：{customReviewInsights.momentum.label}，模板覆盖{" "}
                  {customReviewInsights.currentTemplateCoverage.toFixed(0)}%。
                </p>
                <p>
                  模板质量均分 {templateQualitySummary.averageScore}/100，待增强{" "}
                  {templateQualitySummary.attentionCount} 个，严重问题{" "}
                  {templateQualitySummary.criticalIssueCount} 个。
                  {weakestTemplate
                    ? ` 最弱模板：${weakestTemplate.name}（${templateQualitySummary.lowestReport?.score ?? 0}/100）。`
                    : ""}
                </p>
              </div>
              <div
                className="rounded-xl border border-border/60 bg-background/35 p-3"
                data-testid="review-preset-panel"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium">复盘预设</p>
                  {activeReviewPreset ? (
                    <span className="rounded-full bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-700 dark:text-emerald-300">
                      当前命中：{activeReviewPreset.label}
                    </span>
                  ) : (
                    <span className="rounded-full bg-sky-500/10 px-2 py-1 text-[11px] text-sky-700 dark:text-sky-300">
                      当前视图未保存
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  保存常用的周/月复盘视角，之后一键回到当前筛选。
                </p>
                <div className="mt-3 space-y-2">
                  <Label htmlFor="review-preset-label">预设名称</Label>
                  <Input
                    id="review-preset-label"
                    value={reviewPresetLabelInput}
                    onChange={(event: ChangeEvent<HTMLInputElement>) =>
                      setReviewPresetLabelInput(event.target.value)
                    }
                    placeholder={
                      activeReviewPreset?.label ||
                      buildReviewPresetLabel({
                        period,
                        recordType: selectedRecordType,
                        fieldTrendLabel:
                          selectedCustomFieldTrendOption?.label ?? null,
                      })
                    }
                  />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {activeReviewPreset ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        void handleCopyActivePresetLink();
                      }}
                    >
                      复制预设链接
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setReviewPresetLabelInput("");
                    }}
                  >
                    使用默认命名
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void handleSaveCurrentPreset();
                    }}
                  >
                    {activeReviewPreset ? "更新当前预设" : "保存当前为预设"}
                  </Button>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {reviewPresets.length > 0 ? (
                    reviewPresets.map(preset => (
                      <div
                        key={preset.id}
                        ref={node => {
                          presetRefs.current[preset.id] = node;
                        }}
                        data-highlighted-review-preset={
                          highlightPresetId === preset.id ? "true" : "false"
                        }
                        className={`flex items-center gap-2 rounded-lg border px-2 py-2 ${
                          highlightPresetId === preset.id
                            ? "border-cyan-400 bg-cyan-50/70 dark:border-cyan-700 dark:bg-cyan-950/20"
                            : "border-border/60 bg-background/60"
                        }`}
                      >
                        <Button
                          type="button"
                          size="sm"
                          variant={
                            activeReviewPreset?.id === preset.id
                              ? "secondary"
                              : "ghost"
                          }
                          onClick={() => handleOpenReviewPreset(preset.id)}
                        >
                          {preset.label}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            void handleDeleteReviewPreset(preset.id);
                          }}
                          aria-label={`删除预设 ${preset.label}`}
                        >
                          删除
                        </Button>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      还没有保存任何复盘预设。
                    </p>
                  )}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  void handleCopyCurrentReviewLink();
                }}
              >
                复制当前视图链接
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  void handleCopyCustomReviewSummary();
                }}
              >
                复制复盘摘要
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  void handleCopyCustomReviewJson();
                }}
              >
                复制复盘 JSON
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleDownloadCustomReviewJson}
              >
                下载复盘 JSON
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleDownloadCustomReviewSummary}
              >
                下载复盘 Markdown
              </Button>
              <Button asChild size="sm" variant="secondary">
                <Link href={customRecordReviewAiHref}>AI 生成记录复盘</Link>
              </Button>
              {customFieldTrendBackfillHref ? (
                <Button asChild size="sm" variant="outline">
                  <Link href={customFieldTrendBackfillHref}>补录趋势字段</Link>
                </Button>
              ) : null}
              {weakestTemplateOptimizationHref ? (
                <Button asChild size="sm" variant="outline">
                  <Link href={weakestTemplateOptimizationHref}>
                    AI 优化最弱模板
                  </Link>
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </div>

      {aiGovernanceReview.totalRecords > 0 ? (
        <div className="px-4 lg:px-8 mb-6">
          <Card
            className="glass-card border-0 border-l-4 border-l-sky-500"
            data-testid="review-ai-governance-card"
          >
            <CardContent className="flex flex-col gap-3 py-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1">
                <p className="text-sm font-semibold">AI 治理记录已纳入复盘</p>
                <p className="text-xs text-muted-foreground">
                  当前
                  {period === "week" ? "周" : "月"}有{" "}
                  {aiGovernanceReview.totalRecords} 条治理记录：快照{" "}
                  {aiGovernanceReview.snapshotRecords} 条，处置计划{" "}
                  {aiGovernanceReview.actionPlanRecords} 条，Provider 健康{" "}
                  {aiGovernanceReview.providerHealthReports} 条。
                </p>
                <p className="text-xs text-muted-foreground">
                  治理评分最新{" "}
                  {aiGovernanceReview.latestScore == null
                    ? "暂无"
                    : aiGovernanceReview.latestScore.toFixed(0)}
                  ，较上一周期{" "}
                  {aiGovernanceReview.scoreTrendDelta == null
                    ? "暂无"
                    : `${aiGovernanceReview.scoreTrendDelta >= 0 ? "+" : ""}${aiGovernanceReview.scoreTrendDelta.toFixed(0)}`}
                  ；Provider 关注接口 {aiGovernanceReview.unstableProviderCount}{" "}
                  个（较上一周期{" "}
                  {aiGovernanceReview.unstableProviderTrendDelta >= 0
                    ? "+"
                    : ""}
                  {aiGovernanceReview.unstableProviderTrendDelta}{" "}
                  个），待检查处置项 {aiGovernanceReview.plannedActionItems}{" "}
                  项（较上一周期{" "}
                  {aiGovernanceReview.actionItemTrendDelta >= 0 ? "+" : ""}
                  {aiGovernanceReview.actionItemTrendDelta} 项）。
                </p>
                <p className="text-xs text-muted-foreground">
                  风险分布：
                  {formatAiGovernanceRiskDistribution(
                    aiGovernanceReview.riskLevelCounts
                  )}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm" variant="outline">
                  <Link href={AI_GOVERNANCE_RECORD_SEARCH_HREF}>
                    查看治理记录
                  </Link>
                </Button>
                {aiGovernanceReview.snapshotRecords > 0 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      handleRecordTypeChange("ai-governance-snapshot")
                    }
                  >
                    只看快照
                  </Button>
                ) : null}
                {aiGovernanceReview.actionPlanRecords > 0 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      handleRecordTypeChange("ai-governance-action-plan")
                    }
                  >
                    只看处置计划
                  </Button>
                ) : null}
                {aiGovernanceReview.providerHealthReports > 0 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      handleRecordTypeChange("ai-provider-health-report")
                    }
                  >
                    只看 Provider
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    void handleCopyAiGovernanceTrendSummary();
                  }}
                >
                  复制治理趋势摘要
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    void handleCopyAiGovernanceTrendJson();
                  }}
                >
                  复制治理趋势 JSON
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleDownloadAiGovernanceTrendJson}
                >
                  下载治理趋势 JSON
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleDownloadAiGovernanceTrendSummary}
                >
                  下载治理趋势 Markdown
                </Button>
                <Button asChild size="sm" variant="secondary">
                  <Link href={customRecordReviewAiHref}>AI 复盘治理记录</Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link href={aiGovernanceTrendReviewHref}>
                    AI 复盘治理趋势
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {aiPlanEvidenceSupportGap.incompleteRecords > 0 &&
      nextAiPlanEvidenceGap ? (
        <div className="px-4 lg:px-8">
          <Card
            className="glass-card border-0 border-l-4 border-l-amber-500"
            data-testid="review-ai-plan-evidence-gap-card"
          >
            <CardContent className="flex flex-col gap-3 py-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1">
                <p className="text-sm font-semibold">AI 证据缺口待补齐</p>
                <p className="text-xs text-muted-foreground">
                  当前
                  {period === "week" ? "周" : "月"}有{" "}
                  {aiPlanEvidenceSupportGap.incompleteRecords}/
                  {aiPlanEvidenceSupportGap.currentRecords} 条 AI
                  计划执行证据缺少验证方式或证据产物；其中缺验证{" "}
                  {aiPlanEvidenceSupportGap.missingVerification} 条，缺产物{" "}
                  {aiPlanEvidenceSupportGap.missingArtifact} 条。
                </p>
                <p className="text-xs text-muted-foreground">
                  {currentAiPlanEvidenceGapQueue.debtSummary}
                </p>
                <p className="text-xs text-muted-foreground">
                  {currentAiPlanEvidenceGapQueue.slaSummary}
                </p>
                <p className="text-xs text-muted-foreground">
                  确认成本：待确认{" "}
                  {currentAiPlanEvidenceGapQueue.needsConfirmationTotal}{" "}
                  条，必须确认 {currentAiPlanEvidenceGapQueue.mustConfirmTotal}{" "}
                  条，可直接补 {currentAiPlanEvidenceGapQueue.directFillTotal}{" "}
                  条。
                </p>
                {currentAiPlanEvidenceGapQueue.quickWinTotal > 0 ? (
                  <p className="text-xs text-muted-foreground">
                    快赢补证据：
                    {currentAiPlanEvidenceGapQueue.quickWinTotal} 条，预计{" "}
                    {currentAiPlanEvidenceGapQueue.quickWinMinutes} 分钟。
                  </p>
                ) : null}
                <p className="text-xs text-muted-foreground">
                  15 分钟冲刺：
                  {currentAiPlanEvidenceGapQueue.items
                    .slice(0, 3)
                    .map(item => item.effortLabel)
                    .join("、")}
                </p>
                <p className="text-xs text-muted-foreground">
                  下一条：{nextAiPlanEvidenceGap.title} ·{" "}
                  {nextAiPlanEvidenceGap.priorityLabel} ·{" "}
                  {nextAiPlanEvidenceGap.ageLabel} ·{" "}
                  {nextAiPlanEvidenceGap.riskLabel} · 缺少
                  {nextAiPlanEvidenceGap.supportGapText} ·{" "}
                  {nextAiPlanEvidenceGap.confirmationLabel}
                </p>
                <p className="text-xs text-muted-foreground">
                  排序原因：{nextAiPlanEvidenceGap.rankReason}
                </p>
                <p className="text-xs text-muted-foreground">
                  最小完成：{nextAiPlanEvidenceGap.minimumDoneText}
                </p>
                {currentAiPlanEvidenceGapQueue.staleTotal > 0 ? (
                  <p className="text-xs text-muted-foreground">
                    长期积压 {currentAiPlanEvidenceGapQueue.staleTotal} 条，最久
                    {currentAiPlanEvidenceGapQueue.oldestItem?.ageLabel}。
                  </p>
                ) : null}
                {currentAiPlanEvidenceGapHealthAdvice.length > 0 ? (
                  <div className="mt-2 flex flex-col gap-1">
                    {currentAiPlanEvidenceGapHealthAdvice.map(advice => (
                      <p
                        key={advice.id}
                        className={`rounded-lg border px-2 py-1 text-xs ${getReviewAiPlanEvidenceAdviceClassName(advice.severity)}`}
                      >
                        {advice.title}：{advice.body}
                      </p>
                    ))}
                  </div>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm" variant="outline">
                  <Link href={AI_PLAN_EVIDENCE_GAP_SEARCH_HREF}>查看缺口</Link>
                </Button>
                <Button asChild size="sm" variant="secondary">
                  <Link href={nextAiPlanEvidenceGap.fillHref}>处理下一条</Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link href={nextAiPlanEvidenceGap.aiHelpHref}>
                    AI 帮补下一条
                  </Link>
                </Button>
                {currentAiPlanEvidenceGapQueue.aiTriageHref ? (
                  <Button asChild size="sm" variant="outline">
                    <Link href={currentAiPlanEvidenceGapQueue.aiTriageHref}>
                      AI 生成补齐计划
                    </Link>
                  </Button>
                ) : null}
                {currentAiPlanEvidenceGapQueue.dailyWorklistHref ? (
                  <Button asChild size="sm" variant="outline">
                    <Link
                      href={currentAiPlanEvidenceGapQueue.dailyWorklistHref}
                    >
                      AI 生成今日清单
                    </Link>
                  </Button>
                ) : null}
                {currentAiPlanEvidenceSprintHref ? (
                  <Button asChild size="sm" variant="outline">
                    <Link href={currentAiPlanEvidenceSprintHref}>
                      AI 生成15分钟冲刺
                    </Link>
                  </Button>
                ) : null}
                {currentAiPlanEvidenceGapQueue.quickWinHref ? (
                  <Button asChild size="sm" variant="outline">
                    <Link href={currentAiPlanEvidenceGapQueue.quickWinHref}>
                      AI 生成快赢清单
                    </Link>
                  </Button>
                ) : null}
                {currentAiPlanEvidenceGapQueue.confirmationQuestionsHref ? (
                  <Button asChild size="sm" variant="outline">
                    <Link
                      href={
                        currentAiPlanEvidenceGapQueue.confirmationQuestionsHref
                      }
                    >
                      AI 生成待确认问题
                    </Link>
                  </Button>
                ) : null}
                {currentAiPlanEvidenceHighRiskTriageHref ? (
                  <Button asChild size="sm" variant="outline">
                    <Link href={currentAiPlanEvidenceHighRiskTriageHref}>
                      AI 生成高风险计划
                    </Link>
                  </Button>
                ) : null}
                {currentAiPlanEvidenceStaleTriageHref ? (
                  <Button asChild size="sm" variant="outline">
                    <Link href={currentAiPlanEvidenceStaleTriageHref}>
                      AI 生成积压清理计划
                    </Link>
                  </Button>
                ) : null}
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      <DeferredSection
        fallback={
          <div className="px-4 lg:px-8">
            <Card className="glass-card border-0">
              <CardContent className="h-[720px] flex items-center justify-center text-sm text-muted-foreground">
                统计图表加载中...
              </CardContent>
            </Card>
          </div>
        }
      >
        <Suspense
          fallback={
            <div className="px-4 lg:px-8">
              <Card className="glass-card border-0">
                <CardContent className="h-[720px] flex items-center justify-center text-sm text-muted-foreground">
                  统计图表加载中...
                </CardContent>
              </Card>
            </div>
          }
        >
          <ReviewTrendsCharts
            period={period}
            currentAlgorithm={currentAlgorithm}
            previousAlgorithm={previousAlgorithm}
            currentFocus={currentFocus}
            previousFocus={previousFocus}
            currentGoal={currentGoal}
            previousGoal={previousGoal}
            currentSleep={currentSleep}
            previousSleep={previousSleep}
            currentCustom={currentCustom}
            previousCustom={previousCustom}
            currentAiInsight={currentAiInsight}
            previousAiInsight={previousAiInsight}
            overviewSeries={overviewSeries}
            consistencySeries={consistencySeries}
            algorithmSeries={algorithmSeries}
            focusSeries={focusSeries}
            goalSeries={goalSeries}
            sleepSeries={sleepSeries}
            customSeries={customSeries}
            customFieldTrendOptions={customFieldTrendOptions}
            selectedCustomFieldTrendId={
              selectedCustomFieldTrendOption?.id ?? ""
            }
            onSelectCustomFieldTrend={handleCustomFieldTrendChange}
            customFieldTrend={customFieldTrend}
            customNumericActive={customNumericActive}
            aiInsightSeries={aiInsightSeries}
            recordTypes={recordTypes}
            selectedRecordType={selectedRecordType}
            onSelectRecordType={handleRecordTypeChange}
            currentCustomTypeDistribution={currentCustomTypeDistribution}
            currentCustomTagDistribution={currentCustomTagDistribution}
            currentCustomTemplateDistribution={
              currentCustomTemplateDistribution
            }
            customReviewInsights={customReviewInsights}
            aiGovernanceSeries={aiGovernanceSeries}
            currentAiFocusDistribution={currentAiFocusDistribution}
            recentAiInsightRecords={recentAiInsightRecords}
            aiInsightLoopInsights={aiInsightLoopInsights}
            scheduleOverview={scheduleOverview}
          />
        </Suspense>
      </DeferredSection>
    </div>
  );
}
