/**
 * Dashboard Page — Core metrics overview
 * Design: Spatial Interface with glass cards, indigo glow header
 */
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { AiApprovalCenterCard } from "@/components/ai/AiApprovalCenterCard";
import { AutomationSystemHealthStrip } from "@/components/ai/AutomationSystemHealthStrip";
import { DashboardAiFavoritesCard } from "@/components/ai/DashboardAiFavoritesCard";
import { DashboardAiGovernanceCard } from "@/components/ai/DashboardAiGovernanceCard";
import { DashboardAiRecommendationsCard } from "@/components/ai/DashboardAiRecommendationsCard";
import { DashboardAiRoutinesCard } from "@/components/ai/DashboardAiRoutinesCard";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import DeferredSection from "@/components/DeferredSection";
import { trpc } from "@/lib/trpc";
import { buildAiApprovalState } from "@/lib/aiApprovals";
import { buildAiAssistantHref } from "@/lib/aiAssistantRoute";
import {
  buildAiPlaybookActions,
  getAiPlaybookActionLaunchHint,
  listRecommendedAiPlaybookActions,
  pickLatestAiActionFile,
  pickNextPendingAiActionRun,
} from "@/lib/aiActionRegistry";
import {
  AI_PLAYBOOK_FAVORITES_KEY,
  listFavoriteAiPlaybookActions,
  parseAiPlaybookFavoriteIds,
} from "@/lib/aiPlaybookFavorites";
import {
  AI_PLAYBOOK_ROUTINE_PROGRESS_KEY,
  AI_PLAYBOOK_ROUTINES_KEY,
  completeAiPlaybookRoutineStep,
  findAiPlaybookRoutineLabelsForAction,
  getAiPlaybookRoutineMomentum,
  getAiPlaybookRoutineProgressSummaries,
  listEnabledAiPlaybookRoutines,
  parseAiPlaybookRoutineProgress,
  parseAiPlaybookRoutines,
  resetAiPlaybookRoutineProgressForDate,
  serializeAiPlaybookRoutineProgress,
} from "@/lib/aiPlaybookRoutines";
import {
  DATA_SAFETY_LOCAL_SETUP_GUIDE_KEY,
  parseLocalSetupGuideState,
} from "@/lib/localSetupGuide";
import {
  AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY,
  filterAiPlaybookRecommendationsByDismissals,
  getNextAiPlaybookRecommendationDismissalExpiry,
  parseAiPlaybookRecommendationDismissals,
  serializeAiPlaybookRecommendationDismissals,
  snoozeAiPlaybookRecommendation,
  type AiPlaybookRecommendationSnoozePreset,
} from "@/lib/aiRecommendationDismissals";
import {
  AI_GOVERNANCE_ACTION_DISMISSALS_KEY,
  dismissDashboardAiGovernanceAction,
  filterDashboardAiGovernanceActionQueue,
  listDismissedDashboardAiGovernanceActions,
  parseDashboardAiGovernanceActionDismissals,
  restoreDashboardAiGovernanceAction,
  serializeDashboardAiGovernanceActionDismissals,
  type DashboardAiGovernanceActionDismissalPreset,
} from "@/lib/dashboardAiGovernanceActionDismissals";
import {
  AI_GOVERNANCE_ACTION_COMPLETIONS_KEY,
  completeDashboardAiGovernanceAction,
  filterCompletedDashboardAiGovernanceActionQueue,
  listCompletedDashboardAiGovernanceActions,
  parseDashboardAiGovernanceActionCompletions,
  restoreDashboardAiGovernanceActionCompletion,
  serializeDashboardAiGovernanceActionCompletions,
} from "@/lib/dashboardAiGovernanceActionCompletions";
import {
  AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_KEY,
  addAiPlaybookRecommendationFeedback,
  clearAiPlaybookRecommendationFeedbacks,
  parseAiPlaybookRecommendationFeedbacks,
  serializeAiPlaybookRecommendationFeedbacks,
  type AiPlaybookRecommendationFeedbackReason,
} from "@/lib/aiRecommendationFeedbacks";
import {
  AI_PLAYBOOK_CUSTOM_RECOMMENDATION_RULES_KEY,
  listAiPlaybookCustomRecommendationRuleEvaluations,
  parseAiPlaybookCustomRecommendationRules,
} from "@/lib/aiRecommendationCustomRules";
import {
  AI_RUN_LOG_PRESETS_KEY,
  createAiRunLogPreset,
  findMatchingAiRunLogPreset,
  formatAiRunLogPresetSourceLabel,
  markAiRunLogPresetOpened,
  mergeAiRunLogPresetDuplicateGroups,
  parseAiRunLogPresets,
  removeStaleAiRunLogPresets,
  serializeAiRunLogPresets,
  upsertAiRunLogPreset,
  type AiRunLogPresetSourceType,
  type AiRunLogPresetState,
} from "@/lib/aiRunLogPresets";
import {
  AI_RUN_LOG_PRESET_RECOMMENDATION_DISMISSALS_KEY,
  dismissAiRunLogPresetRecommendation,
  parseAiRunLogPresetRecommendationDismissals,
  serializeAiRunLogPresetRecommendationDismissals,
  toAiRunLogPresetRecommendationDismissalKeySet,
} from "@/lib/aiRunLogPresetRecommendationDismissals";
import { buildAiPlaybookRecommendationDiagnostics } from "@/lib/aiRecommendationDiagnostics";
import { applyAiProviderRoutingPatchSuggestions } from "@/lib/aiProviderRoutingDiagnostics";
import {
  buildAiPlanEvidenceGapQueue,
  buildAiPlanEvidenceGapQueuePlanHref,
  buildAiPlanEvidenceGapSprintHref,
  getAiPlanEvidenceGapHealthAdvice,
} from "@/lib/aiPlanEvidenceGaps";
import { buildDashboardAiGovernanceSummary } from "@/lib/dashboardAiGovernance";
import {
  AI_ASSISTANT_ASSETS_KEY,
  parseAiWorkspaceAssets,
} from "@/lib/aiWorkspace";
import { buildFileManagerHref } from "@/lib/filesRoute";
import {
  LOCAL_SAFETY_BASELINE_ESTABLISHED_LABEL,
  LOCAL_SAFETY_BASELINE_FIRST_STEP_DESCRIPTION,
  LOCAL_SAFETY_BASELINE_FIRST_STEP_LABEL,
} from "@/lib/localSafetyBaseline";
import { buildCustomRecordsHref } from "@/lib/recordsRoute";
import { buildSearchCenterHref } from "@/lib/searchRoute";
import {
  ArrowRight,
  Brain,
  Code2,
  TrendingUp,
  Target,
  BedDouble,
  Timer,
  Trophy,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  FileText,
  Files,
  ShieldCheck,
  CirclePlay,
  BookOpen,
  Bot,
  GitBranchPlus,
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Link, useLocation } from "wouter";
import {
  buildAiInsightSeries,
  buildCurrentAiFocusDistribution,
  listRecentAiInsightRecords,
} from "@/lib/aiInsightReview";
import { getAiPlanEvidenceSupportBadges } from "@/lib/aiPlanEvidenceSupport";
import { buildDashboardReviewSignals } from "@/lib/dashboardReviewSignals";
import { createTimeBuckets } from "@/lib/review";
import { buildReviewHref } from "@/lib/reviewRoute";

const DashboardCharts = lazy(
  () => import("@/components/charts/DashboardCharts")
);

const HERO_IMG =
  "https://d2xsxph8kpxj0f.cloudfront.net/310519663471996312/JCBf89xh76HxXgHG5NFhiz/hero-banner-fFrkTnUZN7TJUCUpamxDn2.webp";
const AI_PLAN_EVIDENCE_GAP_SEARCH_HREF = buildSearchCenterHref({
  query: "证据缺口",
  section: "evidence-gaps",
});

type RecentActivityItem = {
  id: string;
  title: string;
  detail: string;
  dateText: string;
  href: string;
  accentClassName: string;
  icon: typeof Trophy;
  time: number;
};

function getDashboardAiPlanEvidenceSupportBadges(item: {
  recordType: string;
  verificationMethod?: string;
  artifactRef?: string;
}) {
  if (item.recordType !== "ai-plan-evidence") return [];

  return getAiPlanEvidenceSupportBadges({
    verificationMethod: item.verificationMethod,
    artifactRef: item.artifactRef,
  });
}

function getDashboardAiPlanEvidenceBadgeClassName(label: string) {
  return label.startsWith("缺")
    ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
    : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
}

function getDashboardAiPlanEvidenceAdviceClassName(severity: string) {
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

function getDashboardReviewSignalClassName(severity: string) {
  switch (severity) {
    case "critical":
      return "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300";
    case "watch":
      return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300";
    default:
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
  }
}

function AiPlanEvidenceSupportBadges(props: {
  item: {
    recordType: string;
    verificationMethod?: string;
    artifactRef?: string;
  };
}) {
  const supportBadges = getDashboardAiPlanEvidenceSupportBadges(props.item);
  if (supportBadges.length === 0) return null;

  return (
    <div className="mt-2 flex flex-wrap gap-1">
      {supportBadges.map(label => (
        <span
          key={label}
          className={`rounded-full border px-2 py-0.5 text-[11px] ${getDashboardAiPlanEvidenceBadgeClassName(label)}`}
        >
          {label}
        </span>
      ))}
    </div>
  );
}

function toTimestamp(value: unknown, fallback?: string) {
  if (value instanceof Date) return value.getTime();
  if (typeof value === "string" && value.length > 0)
    return new Date(value).getTime();
  if (fallback) return new Date(fallback).getTime();
  return 0;
}

function formatTime(hours: number, minutes: number) {
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function formatScheduleRange(block: {
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
}) {
  return `${formatTime(block.startHour, block.startMinute)} - ${formatTime(
    block.endHour,
    block.endMinute
  )}`;
}

function getBlockStartMinutes(block: {
  startHour: number;
  startMinute: number;
}) {
  return block.startHour * 60 + block.startMinute;
}

function getBlockEndMinutes(block: { endHour: number; endMinute: number }) {
  return block.endHour * 60 + block.endMinute;
}

function mapScheduleCategoryToPomodoroCategory(category: string) {
  switch (category) {
    case "algorithm":
      return "algorithm";
    case "dl":
      return "dl";
    case "study":
      return "reading";
    default:
      return "other";
  }
}

function getPomodoroPrefillHref(block?: { category: string; title: string }) {
  if (!block) return "/pomodoro";

  const params = new URLSearchParams({
    category: mapScheduleCategoryToPomodoroCategory(block.category),
    task: block.title,
  });

  return `/pomodoro?${params.toString()}`;
}

function AnimatedNumber({
  value,
  suffix = "",
}: {
  value: number;
  suffix?: string;
}) {
  return (
    <motion.span
      key={value}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0, 0, 0.2, 1] as const }}
      className="font-mono font-semibold"
    >
      {value}
      {suffix}
    </motion.span>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const recommendationDismissalsRollbackRef = useRef<{
    previousSerialized: string;
    pendingSerialized: string;
  } | null>(null);
  const recommendationFeedbacksRollbackRef = useRef<{
    previousSerialized: string;
    pendingSerialized: string;
  } | null>(null);
  const governanceActionDismissalsRollbackRef = useRef<{
    previousSerialized: string | null;
    pendingSerialized: string;
  } | null>(null);
  const governanceActionCompletionsRollbackRef = useRef<{
    previousSerialized: string | null;
    pendingSerialized: string;
  } | null>(null);
  const runLogPresetsRollbackRef = useRef<{
    previousSerialized: string | null;
    pendingSerialized: string;
  } | null>(null);
  const runLogPresetRecommendationDismissalsRollbackRef = useRef<{
    previousSerialized: string | null;
    pendingSerialized: string;
  } | null>(null);
  const routineProgressRollbackRef = useRef<{
    previousSerialized: string;
    pendingSerialized: string;
  } | null>(null);
  const aiConfigRollbackRef = useRef<{
    previousData: unknown;
    pendingRoutingPreferences: {
      configTest: string | null;
      preview: string | null;
      records: string | null;
      analysis: string | null;
      review: string | null;
      planning: string | null;
      memory: string | null;
      alerts: string | null;
      workflow: string | null;
    };
  } | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | "unsupported"
  >(() =>
    typeof window === "undefined" || !("Notification" in window)
      ? "unsupported"
      : Notification.permission
  );
  const [recommendationDismissalClock, setRecommendationDismissalClock] =
    useState(0);
  const [governanceActionDismissalClock, setGovernanceActionDismissalClock] =
    useState(0);
  const contests =
    trpc.contest.list.useQuery(undefined, {
      retry: false,
      refetchOnWindowFocus: false,
    }).data ?? [];
  const problems =
    trpc.problem.list.useQuery(undefined, {
      retry: false,
      refetchOnWindowFocus: false,
    }).data ?? [];
  const pomodoroSessions =
    trpc.pomodoro.list.useQuery(undefined, {
      retry: false,
      refetchOnWindowFocus: false,
    }).data ?? [];
  const sleepRecords =
    trpc.sleep.list.useQuery(undefined, {
      retry: false,
      refetchOnWindowFocus: false,
    }).data ?? [];
  const dailyGoals =
    trpc.dailyGoal.list.useQuery(undefined, {
      retry: false,
      refetchOnWindowFocus: false,
    }).data ?? [];
  const scheduleBlocks =
    trpc.schedule.list.useQuery(undefined, {
      retry: false,
      refetchOnWindowFocus: false,
    }).data ?? [];
  const customRecords =
    trpc.customRecord.list.useQuery(undefined, {
      retry: false,
      refetchOnWindowFocus: false,
    }).data ?? [];
  const authMode =
    trpc.auth.mode.useQuery(undefined, {
      enabled: Boolean(user),
      retry: false,
      refetchOnWindowFocus: false,
    }).data ?? null;
  const aiRuns =
    trpc.ai.listRuns.useQuery(undefined, {
      enabled: Boolean(user),
      retry: false,
      refetchOnWindowFocus: true,
      refetchInterval: 60_000,
    }).data ?? [];
  const aiConfigState =
    trpc.ai.getConfig.useQuery(undefined, {
      enabled: Boolean(user),
      retry: false,
      refetchOnWindowFocus: false,
    }).data ?? null;
  const learningCenterState =
    trpc.ai.getLearningCenter.useQuery(undefined, {
      enabled: Boolean(user),
      retry: false,
      refetchOnWindowFocus: false,
      refetchInterval: 60_000,
    }).data ?? null;
  const files =
    trpc.file.list.useQuery(undefined, {
      enabled: Boolean(user),
      retry: false,
      refetchOnWindowFocus: false,
    }).data ?? [];
  const systemHealthQuery = trpc.system.health.useQuery(undefined, {
    enabled: Boolean(user),
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: 60_000,
  });
  const localBackupsQuery = trpc.dataSafety.listBackups.useQuery(undefined, {
    enabled:
      Boolean(user) &&
      authMode?.localServerMode === true &&
      user?.role === "admin",
    retry: false,
    refetchOnWindowFocus: false,
  });
  const automationSystemHealth = systemHealthQuery.data?.automation ?? null;
  const aiAssetsRaw =
    trpc.settings.get.useQuery(
      { key: AI_ASSISTANT_ASSETS_KEY },
      {
        enabled: Boolean(user),
        retry: false,
        refetchOnWindowFocus: false,
      }
    ).data ?? null;
  const aiPlaybookFavoritesRaw =
    trpc.settings.get.useQuery(
      { key: AI_PLAYBOOK_FAVORITES_KEY },
      {
        enabled: Boolean(user),
        retry: false,
        refetchOnWindowFocus: false,
      }
    ).data ?? null;
  const aiPlaybookRoutinesRaw =
    trpc.settings.get.useQuery(
      { key: AI_PLAYBOOK_ROUTINES_KEY },
      {
        enabled: Boolean(user),
        retry: false,
        refetchOnWindowFocus: false,
      }
    ).data ?? null;
  const aiPlaybookRoutineProgressRaw =
    trpc.settings.get.useQuery(
      { key: AI_PLAYBOOK_ROUTINE_PROGRESS_KEY },
      {
        enabled: Boolean(user),
        retry: false,
        refetchOnWindowFocus: false,
      }
    ).data ?? null;
  const aiRecommendationDismissalsRaw =
    trpc.settings.get.useQuery(
      { key: AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY },
      {
        enabled: Boolean(user),
        retry: false,
        refetchOnWindowFocus: false,
      }
    ).data ?? null;
  const aiRecommendationFeedbacksRaw =
    trpc.settings.get.useQuery(
      { key: AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_KEY },
      {
        enabled: Boolean(user),
        retry: false,
        refetchOnWindowFocus: false,
      }
    ).data ?? null;
  const governanceActionDismissalsRaw =
    trpc.settings.get.useQuery(
      { key: AI_GOVERNANCE_ACTION_DISMISSALS_KEY },
      {
        enabled: Boolean(user),
        retry: false,
        refetchOnWindowFocus: false,
      }
    ).data ?? null;
  const governanceActionCompletionsRaw =
    trpc.settings.get.useQuery(
      { key: AI_GOVERNANCE_ACTION_COMPLETIONS_KEY },
      {
        enabled: Boolean(user),
        retry: false,
        refetchOnWindowFocus: false,
      }
    ).data ?? null;
  const localSetupGuideStateRaw =
    trpc.settings.get.useQuery(
      { key: DATA_SAFETY_LOCAL_SETUP_GUIDE_KEY },
      {
        enabled: Boolean(user),
        retry: false,
        refetchOnWindowFocus: false,
      }
    ).data ?? null;
  const aiCustomRecommendationRulesRaw =
    trpc.settings.get.useQuery(
      { key: AI_PLAYBOOK_CUSTOM_RECOMMENDATION_RULES_KEY },
      {
        enabled: Boolean(user),
        retry: false,
        refetchOnWindowFocus: false,
      }
    ).data ?? null;
  const aiRunLogPresetsRaw =
    trpc.settings.get.useQuery(
      { key: AI_RUN_LOG_PRESETS_KEY },
      {
        enabled: Boolean(user),
        retry: false,
        refetchOnWindowFocus: false,
      }
    ).data ?? null;
  const aiRunLogPresetRecommendationDismissalsRaw =
    trpc.settings.get.useQuery(
      { key: AI_RUN_LOG_PRESET_RECOMMENDATION_DISMISSALS_KEY },
      {
        enabled: Boolean(user),
        retry: false,
        refetchOnWindowFocus: false,
      }
    ).data ?? null;
  const saveRoutineProgressSettingMutation = trpc.settings.set.useMutation({
    onError: (_error, variables) => {
      const rollback = routineProgressRollbackRef.current;
      if (
        !rollback ||
        variables?.key !== AI_PLAYBOOK_ROUTINE_PROGRESS_KEY ||
        variables.value !== rollback.pendingSerialized
      ) {
        return;
      }

      utils.settings.get.setData(
        { key: AI_PLAYBOOK_ROUTINE_PROGRESS_KEY },
        rollback.previousSerialized
      );
      routineProgressRollbackRef.current = null;
    },
    onSuccess: (_result, variables) => {
      const rollback = routineProgressRollbackRef.current;
      if (
        rollback &&
        variables?.key === AI_PLAYBOOK_ROUTINE_PROGRESS_KEY &&
        variables.value === rollback.pendingSerialized
      ) {
        routineProgressRollbackRef.current = null;
      }
    },
  });
  const saveRecommendationFeedbacksSettingMutation =
    trpc.settings.set.useMutation({
      onError: (_error, variables) => {
        const rollback = recommendationFeedbacksRollbackRef.current;
        if (
          !rollback ||
          variables?.key !== AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_KEY ||
          variables.value !== rollback.pendingSerialized
        ) {
          return;
        }

        utils.settings.get.setData(
          { key: AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_KEY },
          rollback.previousSerialized
        );
        recommendationFeedbacksRollbackRef.current = null;
      },
      onSuccess: (_result, variables) => {
        const rollback = recommendationFeedbacksRollbackRef.current;
        if (
          rollback &&
          variables?.key === AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_KEY &&
          variables.value === rollback.pendingSerialized
        ) {
          recommendationFeedbacksRollbackRef.current = null;
        }
      },
    });
  const saveGovernanceActionDismissalsSettingMutation =
    trpc.settings.set.useMutation({
      onError: (_error, variables) => {
        const rollback = governanceActionDismissalsRollbackRef.current;
        if (
          !rollback ||
          variables?.key !== AI_GOVERNANCE_ACTION_DISMISSALS_KEY ||
          variables.value !== rollback.pendingSerialized
        ) {
          return;
        }

        utils.settings.get.setData(
          { key: AI_GOVERNANCE_ACTION_DISMISSALS_KEY },
          rollback.previousSerialized
        );
        governanceActionDismissalsRollbackRef.current = null;
      },
      onSuccess: (_result, variables) => {
        const rollback = governanceActionDismissalsRollbackRef.current;
        if (
          rollback &&
          variables?.key === AI_GOVERNANCE_ACTION_DISMISSALS_KEY &&
          variables.value === rollback.pendingSerialized
        ) {
          governanceActionDismissalsRollbackRef.current = null;
        }
      },
    });
  const saveGovernanceActionCompletionsSettingMutation =
    trpc.settings.set.useMutation({
      onError: (_error, variables) => {
        const rollback = governanceActionCompletionsRollbackRef.current;
        if (
          !rollback ||
          variables?.key !== AI_GOVERNANCE_ACTION_COMPLETIONS_KEY ||
          variables.value !== rollback.pendingSerialized
        ) {
          return;
        }

        utils.settings.get.setData(
          { key: AI_GOVERNANCE_ACTION_COMPLETIONS_KEY },
          rollback.previousSerialized
        );
        governanceActionCompletionsRollbackRef.current = null;
      },
      onSuccess: (_result, variables) => {
        const rollback = governanceActionCompletionsRollbackRef.current;
        if (
          rollback &&
          variables?.key === AI_GOVERNANCE_ACTION_COMPLETIONS_KEY &&
          variables.value === rollback.pendingSerialized
        ) {
          governanceActionCompletionsRollbackRef.current = null;
        }
      },
    });
  const saveRecommendationDismissalsSettingMutation =
    trpc.settings.set.useMutation({
      onError: (_error, variables) => {
        const rollback = recommendationDismissalsRollbackRef.current;
        if (
          !rollback ||
          variables?.key !== AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY ||
          variables.value !== rollback.pendingSerialized
        ) {
          return;
        }

        utils.settings.get.setData(
          { key: AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY },
          rollback.previousSerialized
        );
        recommendationDismissalsRollbackRef.current = null;
      },
      onSuccess: (_result, variables) => {
        const rollback = recommendationDismissalsRollbackRef.current;
        if (
          rollback &&
          variables?.key === AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY &&
          variables.value === rollback.pendingSerialized
        ) {
          recommendationDismissalsRollbackRef.current = null;
        }
      },
    });
  const saveRunLogPresetsSettingMutation = trpc.settings.set.useMutation({
    onError: (_error, variables) => {
      const rollback = runLogPresetsRollbackRef.current;
      if (
        !rollback ||
        variables?.key !== AI_RUN_LOG_PRESETS_KEY ||
        variables.value !== rollback.pendingSerialized
      ) {
        return;
      }

      utils.settings.get.setData(
        { key: AI_RUN_LOG_PRESETS_KEY },
        rollback.previousSerialized
      );
      runLogPresetsRollbackRef.current = null;
    },
    onSuccess: (_result, variables) => {
      const rollback = runLogPresetsRollbackRef.current;
      if (
        rollback &&
        variables?.key === AI_RUN_LOG_PRESETS_KEY &&
        variables.value === rollback.pendingSerialized
      ) {
        runLogPresetsRollbackRef.current = null;
      }
    },
  });
  const saveRunLogPresetRecommendationDismissalsSettingMutation =
    trpc.settings.set.useMutation({
      onError: (_error, variables) => {
        const rollback =
          runLogPresetRecommendationDismissalsRollbackRef.current;
        if (
          !rollback ||
          variables?.key !== AI_RUN_LOG_PRESET_RECOMMENDATION_DISMISSALS_KEY ||
          variables.value !== rollback.pendingSerialized
        ) {
          return;
        }

        utils.settings.get.setData(
          { key: AI_RUN_LOG_PRESET_RECOMMENDATION_DISMISSALS_KEY },
          rollback.previousSerialized
        );
        runLogPresetRecommendationDismissalsRollbackRef.current = null;
      },
      onSuccess: (_result, variables) => {
        const rollback =
          runLogPresetRecommendationDismissalsRollbackRef.current;
        if (
          rollback &&
          variables?.key === AI_RUN_LOG_PRESET_RECOMMENDATION_DISMISSALS_KEY &&
          variables.value === rollback.pendingSerialized
        ) {
          runLogPresetRecommendationDismissalsRollbackRef.current = null;
        }
      },
    });
  const saveAiConfigMutation = trpc.ai.setConfig.useMutation({
    onError: (_error, variables) => {
      if (variables.action !== "set-routing") return;
      const rollback = aiConfigRollbackRef.current;
      if (!rollback) return;
      utils.ai.getConfig.setData(undefined, rollback.previousData as any);
      aiConfigRollbackRef.current = null;
      toast.error("AI 路由配置保存失败");
    },
    onSuccess: async (_result, variables) => {
      if (variables.action !== "set-routing") return;
      aiConfigRollbackRef.current = null;
      await utils.ai.getConfig.invalidate();
      toast.success("已应用建议路由补丁，正在打开路由配置");
      setLocation(buildAiAssistantHref({ sectionId: "ai-provider-config" }));
    },
  });
  const aiInsightBuckets = useMemo(() => createTimeBuckets("week"), []);
  const aiInsightSeries = useMemo(
    () => buildAiInsightSeries(customRecords, aiInsightBuckets),
    [aiInsightBuckets, customRecords]
  );
  const aiApprovalState = useMemo(() => buildAiApprovalState(aiRuns), [aiRuns]);
  const latestAiActionFile = useMemo(
    () => pickLatestAiActionFile(files),
    [files]
  );
  const firstPendingAiActionRun = useMemo(
    () => pickNextPendingAiActionRun(aiRuns),
    [aiRuns]
  );
  const aiPlaybookActions = useMemo(
    () =>
      buildAiPlaybookActions({
        latestFile: latestAiActionFile,
        firstPendingRun: firstPendingAiActionRun,
      }),
    [firstPendingAiActionRun, latestAiActionFile]
  );
  const aiPlaybookActionIds = useMemo(
    () => aiPlaybookActions.map(action => action.id),
    [aiPlaybookActions]
  );
  const favoriteAiActionIds = useMemo(
    () =>
      parseAiPlaybookFavoriteIds(aiPlaybookFavoritesRaw, aiPlaybookActionIds),
    [aiPlaybookActionIds, aiPlaybookFavoritesRaw]
  );
  const favoriteAiActions = useMemo(
    () => listFavoriteAiPlaybookActions(aiPlaybookActions, favoriteAiActionIds),
    [aiPlaybookActions, favoriteAiActionIds]
  );
  const aiPlanEvidenceAction = useMemo(
    () =>
      aiPlaybookActions.find(
        action => action.id === "quick-ai-plan-evidence"
      ) ?? null,
    [aiPlaybookActions]
  );
  const aiPlaybookRoutines = useMemo(
    () => parseAiPlaybookRoutines(aiPlaybookRoutinesRaw),
    [aiPlaybookRoutinesRaw]
  );
  const enabledAiPlaybookRoutines = useMemo(
    () => listEnabledAiPlaybookRoutines(aiPlaybookRoutines, aiPlaybookActions),
    [aiPlaybookActions, aiPlaybookRoutines]
  );
  const aiPlaybookRoutineProgress = useMemo(
    () =>
      parseAiPlaybookRoutineProgress(aiPlaybookRoutineProgressRaw, {
        validIds: aiPlaybookActionIds,
        routines: aiPlaybookRoutines,
      }),
    [aiPlaybookActionIds, aiPlaybookRoutineProgressRaw, aiPlaybookRoutines]
  );
  const aiPlaybookRoutineProgressSummaries = useMemo(
    () =>
      getAiPlaybookRoutineProgressSummaries(
        enabledAiPlaybookRoutines,
        aiPlaybookRoutineProgress
      ),
    [aiPlaybookRoutineProgress, enabledAiPlaybookRoutines]
  );
  const aiPlaybookRoutineMomentum = useMemo(
    () =>
      getAiPlaybookRoutineMomentum(
        enabledAiPlaybookRoutines,
        aiPlaybookRoutineProgress,
        { days: 7 }
      ),
    [aiPlaybookRoutineProgress, enabledAiPlaybookRoutines]
  );
  const aiRoutineLabelsByActionId = useMemo(
    () =>
      new Map(
        aiPlaybookActions.map(action => [
          action.id,
          findAiPlaybookRoutineLabelsForAction(
            action.id,
            enabledAiPlaybookRoutines
          ),
        ])
      ),
    [aiPlaybookActions, enabledAiPlaybookRoutines]
  );
  const aiRecommendationDismissals = useMemo(
    () =>
      parseAiPlaybookRecommendationDismissals(aiRecommendationDismissalsRaw, {
        validIds: aiPlaybookActionIds,
      }),
    [
      aiPlaybookActionIds,
      aiRecommendationDismissalsRaw,
      recommendationDismissalClock,
    ]
  );
  const aiRecommendationFeedbacks = useMemo(
    () =>
      parseAiPlaybookRecommendationFeedbacks(aiRecommendationFeedbacksRaw, {
        validIds: aiPlaybookActionIds,
      }),
    [aiPlaybookActionIds, aiRecommendationFeedbacksRaw]
  );
  const aiRunLogPresets = useMemo(
    () => parseAiRunLogPresets(aiRunLogPresetsRaw),
    [aiRunLogPresetsRaw]
  );
  const aiRunLogPresetRecommendationDismissals = useMemo(
    () =>
      parseAiRunLogPresetRecommendationDismissals(
        aiRunLogPresetRecommendationDismissalsRaw
      ),
    [aiRunLogPresetRecommendationDismissalsRaw]
  );
  const dismissedAiRunLogPresetRecommendationKeys = useMemo(
    () =>
      toAiRunLogPresetRecommendationDismissalKeySet(
        aiRunLogPresetRecommendationDismissals
      ),
    [aiRunLogPresetRecommendationDismissals]
  );
  const aiCustomRecommendationRules = useMemo(
    () =>
      parseAiPlaybookCustomRecommendationRules(aiCustomRecommendationRulesRaw, {
        validIds: aiPlaybookActionIds,
      }),
    [aiCustomRecommendationRulesRaw, aiPlaybookActionIds]
  );
  const aiCustomRecommendationRuleEvaluations = useMemo(
    () =>
      listAiPlaybookCustomRecommendationRuleEvaluations(
        aiCustomRecommendationRules,
        { customRecords }
      ),
    [aiCustomRecommendationRules, customRecords]
  );
  const aiPlanEvidenceGapQueue = useMemo(
    () => buildAiPlanEvidenceGapQueue(customRecords),
    [customRecords]
  );
  const aiPlanEvidenceHighRiskTriageHref = useMemo(
    () =>
      buildAiPlanEvidenceGapQueuePlanHref({
        queue: aiPlanEvidenceGapQueue,
        scope: "high-risk",
      }),
    [aiPlanEvidenceGapQueue]
  );
  const aiPlanEvidenceStaleTriageHref = useMemo(
    () =>
      buildAiPlanEvidenceGapQueuePlanHref({
        queue: aiPlanEvidenceGapQueue,
        scope: "stale",
      }),
    [aiPlanEvidenceGapQueue]
  );
  const aiPlanEvidenceGapHealthAdvice = useMemo(
    () =>
      getAiPlanEvidenceGapHealthAdvice(aiPlanEvidenceGapQueue, { maxItems: 2 }),
    [aiPlanEvidenceGapQueue]
  );
  const aiPlanEvidenceSprintHref = useMemo(
    () => buildAiPlanEvidenceGapSprintHref(aiPlanEvidenceGapQueue),
    [aiPlanEvidenceGapQueue]
  );
  const aiWorkspaceAssets = useMemo(
    () => parseAiWorkspaceAssets(aiAssetsRaw),
    [aiAssetsRaw]
  );
  const aiGovernanceSummary = useMemo(
    () =>
      buildDashboardAiGovernanceSummary({
        runs: aiRuns,
        workspaceAssets: aiWorkspaceAssets,
        learningCenterState,
        providerRoutingPreferences: aiConfigState?.routingPreferences ?? null,
        providerRoutingProfiles: aiConfigState?.profiles ?? [],
        planEvidenceGapQueue: aiPlanEvidenceGapQueue,
        governanceSnapshotRecords: customRecords,
      }),
    [
      aiConfigState?.routingPreferences,
      aiConfigState?.profiles,
      aiPlanEvidenceGapQueue,
      aiRuns,
      learningCenterState,
      aiWorkspaceAssets,
      customRecords,
    ]
  );
  const aiGovernanceActionDismissals = useMemo(
    () =>
      parseDashboardAiGovernanceActionDismissals(
        governanceActionDismissalsRaw,
        {
          actions: aiGovernanceSummary.actionQueue,
        }
      ),
    [
      aiGovernanceSummary.actionQueue,
      governanceActionDismissalsRaw,
      governanceActionDismissalClock,
    ]
  );
  const aiGovernanceActionCompletions = useMemo(
    () =>
      parseDashboardAiGovernanceActionCompletions(
        governanceActionCompletionsRaw,
        {
          actions: aiGovernanceSummary.actionQueue,
        }
      ),
    [aiGovernanceSummary.actionQueue, governanceActionCompletionsRaw]
  );
  const actionableGovernanceActionQueue = useMemo(
    () =>
      filterCompletedDashboardAiGovernanceActionQueue(
        aiGovernanceSummary.actionQueue,
        aiGovernanceActionCompletions
      ),
    [aiGovernanceActionCompletions, aiGovernanceSummary.actionQueue]
  );
  const visibleGovernanceActionQueue = useMemo(
    () =>
      filterDashboardAiGovernanceActionQueue(
        actionableGovernanceActionQueue,
        aiGovernanceActionDismissals
      ),
    [actionableGovernanceActionQueue, aiGovernanceActionDismissals]
  );
  const dismissedGovernanceActions = useMemo(
    () =>
      listDismissedDashboardAiGovernanceActions(
        actionableGovernanceActionQueue,
        aiGovernanceActionDismissals
      ),
    [actionableGovernanceActionQueue, aiGovernanceActionDismissals]
  );
  const completedGovernanceActions = useMemo(
    () =>
      listCompletedDashboardAiGovernanceActions(
        aiGovernanceSummary.actionQueue,
        aiGovernanceActionCompletions
      ),
    [aiGovernanceActionCompletions, aiGovernanceSummary.actionQueue]
  );
  const rawRecommendedAiActions = useMemo(
    () =>
      listRecommendedAiPlaybookActions(aiPlaybookActions, {
        latestFile: latestAiActionFile,
        firstPendingRun: firstPendingAiActionRun,
        customRecords,
        governanceActionStatus: {
          activeCount: visibleGovernanceActionQueue.length,
          dismissedCount: dismissedGovernanceActions.length,
          completedCount: completedGovernanceActions.length,
        },
        customRecommendationRules: aiCustomRecommendationRules,
        recommendationFeedbacks: aiRecommendationFeedbacks,
      }),
    [
      aiPlaybookActions,
      aiCustomRecommendationRules,
      aiRecommendationFeedbacks,
      customRecords,
      dismissedGovernanceActions.length,
      completedGovernanceActions.length,
      firstPendingAiActionRun,
      latestAiActionFile,
      visibleGovernanceActionQueue.length,
    ]
  );
  const recommendedAiActions = useMemo(
    () =>
      filterAiPlaybookRecommendationsByDismissals(
        rawRecommendedAiActions,
        aiRecommendationDismissals
      ),
    [aiRecommendationDismissals, rawRecommendedAiActions]
  );
  const aiPlanEvidenceSupportRecommendation = useMemo(
    () =>
      recommendedAiActions.find(
        recommendation =>
          recommendation.action.id === "quick-ai-plan-evidence" &&
          recommendation.scoreBreakdown.some(
            item => item.label === "AI 计划证据缺支撑"
          )
      ) ?? null,
    [recommendedAiActions]
  );
  const hiddenAiRecommendationCount =
    rawRecommendedAiActions.length - recommendedAiActions.length;
  const aiRecommendationDiagnostics = useMemo(
    () =>
      buildAiPlaybookRecommendationDiagnostics({
        actions: aiPlaybookActions,
        recommendations: rawRecommendedAiActions,
        visibleRecommendations: recommendedAiActions,
        dismissals: aiRecommendationDismissals,
        feedbacks: aiRecommendationFeedbacks,
        customRuleEvaluations: aiCustomRecommendationRuleEvaluations,
      }),
    [
      aiCustomRecommendationRuleEvaluations,
      aiRecommendationDismissals,
      aiRecommendationFeedbacks,
      aiPlaybookActions,
      rawRecommendedAiActions,
      recommendedAiActions,
    ]
  );
  const activeAiMemoryCards = useMemo(
    () => aiWorkspaceAssets.memoryCards.filter(card => !card.archived),
    [aiWorkspaceAssets.memoryCards]
  );
  const pinnedAiMemoryCards = useMemo(
    () =>
      [...activeAiMemoryCards]
        .filter(card => card.pinned)
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
        .slice(0, 2),
    [activeAiMemoryCards]
  );
  const currentAiInsight = aiInsightSeries[aiInsightSeries.length - 1] ?? {
    reviewEntries: 0,
    planEntries: 0,
    totalEntries: 0,
    activeDays: 0,
  };
  const currentAiFocusDistribution = useMemo(
    () => buildCurrentAiFocusDistribution(customRecords, aiInsightBuckets),
    [aiInsightBuckets, customRecords]
  );
  const recentAiInsights = useMemo(
    () => listRecentAiInsightRecords(customRecords, 3),
    [customRecords]
  );
  const primaryPendingRun = aiApprovalState.recentPendingPreviewRuns[0] ?? null;
  const latestAiInsight = recentAiInsights[0] ?? null;

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setNotificationPermission("unsupported");
      return;
    }
    setNotificationPermission(Notification.permission);
  }, []);

  useEffect(() => {
    const nextExpiry = getNextAiPlaybookRecommendationDismissalExpiry(
      aiRecommendationDismissals,
      { validIds: aiPlaybookActionIds }
    );
    if (!nextExpiry) return;

    const delay = Math.max(0, nextExpiry - Date.now() + 250);
    const timeoutId = window.setTimeout(
      () => {
        setRecommendationDismissalClock(value => value + 1);
      },
      Math.min(delay, 2_147_483_647)
    );

    return () => window.clearTimeout(timeoutId);
  }, [aiPlaybookActionIds, aiRecommendationDismissals]);

  useEffect(() => {
    const activeDismissals = aiGovernanceActionDismissals
      .map(item => new Date(item.dismissedUntil).getTime())
      .filter(time => Number.isFinite(time) && time > Date.now());
    if (activeDismissals.length === 0) return;

    const nextExpiry = Math.min(...activeDismissals);
    const delay = Math.max(0, nextExpiry - Date.now() + 250);
    const timeoutId = window.setTimeout(
      () => {
        setGovernanceActionDismissalClock(value => value + 1);
      },
      Math.min(delay, 2_147_483_647)
    );

    return () => window.clearTimeout(timeoutId);
  }, [aiGovernanceActionDismissals]);

  const handleRequestNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setNotificationPermission("unsupported");
      return;
    }
    const nextPermission = await Notification.requestPermission();
    setNotificationPermission(nextPermission);
  };

  const persistAiRecommendationDismissals = (
    nextDismissals: ReturnType<typeof parseAiPlaybookRecommendationDismissals>
  ) => {
    const previousSerialized = serializeAiPlaybookRecommendationDismissals(
      aiRecommendationDismissals,
      { validIds: aiPlaybookActionIds }
    );
    const serialized = serializeAiPlaybookRecommendationDismissals(
      nextDismissals,
      { validIds: aiPlaybookActionIds }
    );

    recommendationDismissalsRollbackRef.current = {
      previousSerialized,
      pendingSerialized: serialized,
    };
    utils.settings.get.setData(
      { key: AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY },
      serialized
    );
    saveRecommendationDismissalsSettingMutation.mutate({
      key: AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY,
      value: serialized,
    });
  };

  const handleSnoozeAiRecommendation = (
    actionId: string,
    preset: AiPlaybookRecommendationSnoozePreset
  ) => {
    persistAiRecommendationDismissals(
      snoozeAiPlaybookRecommendation(aiRecommendationDismissals, actionId, {
        validIds: aiPlaybookActionIds,
        preset,
      })
    );
  };

  const handleResetAiRecommendationSnoozes = () => {
    persistAiRecommendationDismissals([]);
  };

  const persistAiRecommendationFeedbacks = (
    nextFeedbacks: ReturnType<typeof parseAiPlaybookRecommendationFeedbacks>
  ) => {
    const previousSerialized = serializeAiPlaybookRecommendationFeedbacks(
      aiRecommendationFeedbacks,
      { validIds: aiPlaybookActionIds }
    );
    const serialized = serializeAiPlaybookRecommendationFeedbacks(
      nextFeedbacks,
      { validIds: aiPlaybookActionIds }
    );

    recommendationFeedbacksRollbackRef.current = {
      previousSerialized,
      pendingSerialized: serialized,
    };
    utils.settings.get.setData(
      { key: AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_KEY },
      serialized
    );
    saveRecommendationFeedbacksSettingMutation.mutate({
      key: AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_KEY,
      value: serialized,
    });
  };

  const handleFeedbackAiRecommendation = (
    actionId: string,
    reason: AiPlaybookRecommendationFeedbackReason
  ) => {
    persistAiRecommendationFeedbacks(
      addAiPlaybookRecommendationFeedback(
        aiRecommendationFeedbacks,
        actionId,
        reason,
        { validIds: aiPlaybookActionIds }
      )
    );
  };

  const handleResetAiRecommendationFeedbacks = () => {
    persistAiRecommendationFeedbacks(
      clearAiPlaybookRecommendationFeedbacks(aiRecommendationFeedbacks, {
        validIds: aiPlaybookActionIds,
      })
    );
  };

  const persistGovernanceActionDismissals = (
    nextDismissals: ReturnType<
      typeof parseDashboardAiGovernanceActionDismissals
    >
  ) => {
    const previousSerialized = serializeDashboardAiGovernanceActionDismissals(
      aiGovernanceActionDismissals,
      { actions: aiGovernanceSummary.actionQueue }
    );
    const serialized = serializeDashboardAiGovernanceActionDismissals(
      nextDismissals,
      { actions: aiGovernanceSummary.actionQueue }
    );

    governanceActionDismissalsRollbackRef.current = {
      previousSerialized,
      pendingSerialized: serialized,
    };
    utils.settings.get.setData(
      { key: AI_GOVERNANCE_ACTION_DISMISSALS_KEY },
      serialized
    );
    saveGovernanceActionDismissalsSettingMutation.mutate({
      key: AI_GOVERNANCE_ACTION_DISMISSALS_KEY,
      value: serialized,
    });
  };

  const handleDismissGovernanceAction = (
    actionId: string,
    preset: DashboardAiGovernanceActionDismissalPreset
  ) => {
    const action =
      aiGovernanceSummary.actionQueue.find(item => item.id === actionId) ??
      null;
    persistGovernanceActionDismissals(
      dismissDashboardAiGovernanceAction(
        aiGovernanceActionDismissals,
        actionId,
        {
          action,
          actions: aiGovernanceSummary.actionQueue,
          preset,
        }
      )
    );
  };

  const handleResetGovernanceActionDismissals = () => {
    persistGovernanceActionDismissals([]);
  };

  const handleRestoreGovernanceAction = (actionId: string) => {
    persistGovernanceActionDismissals(
      restoreDashboardAiGovernanceAction(
        aiGovernanceActionDismissals,
        actionId,
        {
          actions: aiGovernanceSummary.actionQueue,
        }
      )
    );
  };

  const persistGovernanceActionCompletions = (
    nextCompletions: ReturnType<
      typeof parseDashboardAiGovernanceActionCompletions
    >
  ) => {
    const previousSerialized = serializeDashboardAiGovernanceActionCompletions(
      aiGovernanceActionCompletions,
      { actions: aiGovernanceSummary.actionQueue }
    );
    const serialized = serializeDashboardAiGovernanceActionCompletions(
      nextCompletions,
      { actions: aiGovernanceSummary.actionQueue }
    );

    governanceActionCompletionsRollbackRef.current = {
      previousSerialized,
      pendingSerialized: serialized,
    };
    utils.settings.get.setData(
      { key: AI_GOVERNANCE_ACTION_COMPLETIONS_KEY },
      serialized
    );
    saveGovernanceActionCompletionsSettingMutation.mutate({
      key: AI_GOVERNANCE_ACTION_COMPLETIONS_KEY,
      value: serialized,
    });
  };

  const handleCompleteGovernanceAction = (actionId: string) => {
    const action =
      aiGovernanceSummary.actionQueue.find(item => item.id === actionId) ??
      null;
    if (!action) return;

    persistGovernanceActionDismissals(
      restoreDashboardAiGovernanceAction(
        aiGovernanceActionDismissals,
        actionId,
        {
          actions: actionableGovernanceActionQueue,
        }
      )
    );
    persistGovernanceActionCompletions(
      completeDashboardAiGovernanceAction(
        aiGovernanceActionCompletions,
        actionId,
        {
          action,
          actions: aiGovernanceSummary.actionQueue,
        }
      )
    );
  };

  const handleResetGovernanceActionCompletions = () => {
    persistGovernanceActionCompletions([]);
  };

  const handleRestoreGovernanceActionCompletion = (actionId: string) => {
    persistGovernanceActionCompletions(
      restoreDashboardAiGovernanceActionCompletion(
        aiGovernanceActionCompletions,
        actionId,
        {
          actions: aiGovernanceSummary.actionQueue,
        }
      )
    );
  };

  const persistAiRunLogPresets = (
    nextPresets: Parameters<typeof serializeAiRunLogPresets>[0]
  ) => {
    const previousSerialized = aiRunLogPresetsRaw;
    const serialized = serializeAiRunLogPresets(nextPresets);
    runLogPresetsRollbackRef.current = {
      previousSerialized,
      pendingSerialized: serialized,
    };
    utils.settings.get.setData({ key: AI_RUN_LOG_PRESETS_KEY }, serialized);
    saveRunLogPresetsSettingMutation.mutate({
      key: AI_RUN_LOG_PRESETS_KEY,
      value: serialized,
    });
  };

  const handleSaveAiRunLogPreset = (input: {
    label: string;
    presetId: string | null;
    sourceType?: AiRunLogPresetSourceType;
    sourceLabel?: string | null;
    state: AiRunLogPresetState;
  }) => {
    const existing =
      (input.presetId
        ? (aiRunLogPresets.find(preset => preset.id === input.presetId) ?? null)
        : null) ?? findMatchingAiRunLogPreset(aiRunLogPresets, input.state);
    persistAiRunLogPresets(
      upsertAiRunLogPreset(
        aiRunLogPresets,
        createAiRunLogPreset({
          label: input.label,
          state: input.state,
          existingId: existing?.id ?? null,
          sourceType: input.sourceType ?? existing?.sourceType,
          sourceLabel: input.sourceLabel ?? existing?.sourceLabel,
        })
      )
    );
    toast.success(
      existing
        ? `已更新${formatAiRunLogPresetSourceLabel(
            input.sourceType ?? existing?.sourceType ?? "manual",
            input.sourceLabel ?? existing?.sourceLabel
          )}运行日志预设`
        : `已保存${formatAiRunLogPresetSourceLabel(
            input.sourceType ?? "manual",
            input.sourceLabel
          )}运行日志预设`
    );
  };

  const handleOpenAiRunLogPreset = (presetId: string) => {
    persistAiRunLogPresets(markAiRunLogPresetOpened(aiRunLogPresets, presetId));
  };

  const handleApplySuggestedProviderRoutingPatch = async () => {
    if (!aiConfigState) return;
    if (aiGovernanceSummary.providerRoutingPatchSuggestions.length === 0)
      return;

    const currentRoutingPreferences = {
      configTest: aiConfigState.routingPreferences?.configTest ?? null,
      preview: aiConfigState.routingPreferences?.preview ?? null,
      records: aiConfigState.routingPreferences?.records ?? null,
      analysis: aiConfigState.routingPreferences?.analysis ?? null,
      review: aiConfigState.routingPreferences?.review ?? null,
      planning: aiConfigState.routingPreferences?.planning ?? null,
      memory: aiConfigState.routingPreferences?.memory ?? null,
      alerts: aiConfigState.routingPreferences?.alerts ?? null,
      workflow: aiConfigState.routingPreferences?.workflow ?? null,
    };
    const nextRoutingPreferences = applyAiProviderRoutingPatchSuggestions(
      currentRoutingPreferences,
      aiGovernanceSummary.providerRoutingPatchSuggestions
    );

    aiConfigRollbackRef.current = {
      previousData: aiConfigState,
      pendingRoutingPreferences: nextRoutingPreferences,
    };
    utils.ai.getConfig.setData(undefined, {
      ...aiConfigState,
      routingPreferences: nextRoutingPreferences,
    });
    await saveAiConfigMutation.mutateAsync({
      action: "set-routing",
      routingPreferences: nextRoutingPreferences,
    });
  };

  const handleCleanupStaleAiRunLogPresets = () => {
    const nextPresets = removeStaleAiRunLogPresets(aiRunLogPresets);
    const removedCount = aiRunLogPresets.length - nextPresets.length;
    if (removedCount <= 0) return;
    persistAiRunLogPresets(nextPresets);
    toast.success(`已清理 ${removedCount} 个长期未用的运行日志预设，已定位到维护结果`);
  };

  const handleMergeDuplicateAiRunLogPresets = () => {
    const nextPresets = mergeAiRunLogPresetDuplicateGroups(aiRunLogPresets);
    const mergedCount = aiRunLogPresets.length - nextPresets.length;
    if (mergedCount <= 0) return;
    persistAiRunLogPresets(nextPresets);
    toast.success(`已合并 ${mergedCount} 个重复运行日志预设，已定位到维护结果`);
  };

  const persistAiRunLogPresetRecommendationDismissals = (
    nextDismissals: Parameters<
      typeof serializeAiRunLogPresetRecommendationDismissals
    >[0]
  ) => {
    const previousSerialized = aiRunLogPresetRecommendationDismissalsRaw;
    const serialized =
      serializeAiRunLogPresetRecommendationDismissals(nextDismissals);
    runLogPresetRecommendationDismissalsRollbackRef.current = {
      previousSerialized,
      pendingSerialized: serialized,
    };
    utils.settings.get.setData(
      { key: AI_RUN_LOG_PRESET_RECOMMENDATION_DISMISSALS_KEY },
      serialized
    );
    saveRunLogPresetRecommendationDismissalsSettingMutation.mutate({
      key: AI_RUN_LOG_PRESET_RECOMMENDATION_DISMISSALS_KEY,
      value: serialized,
    });
    toast.success("已关闭当前运行日志预设推荐");
  };

  const handleDismissAiRunLogPresetRecommendation = (
    recommendationKey: string
  ) => {
    persistAiRunLogPresetRecommendationDismissals(
      dismissAiRunLogPresetRecommendation(
        aiRunLogPresetRecommendationDismissals,
        recommendationKey
      )
    );
  };

  const persistAiPlaybookRoutineProgress = (
    nextProgress: ReturnType<typeof parseAiPlaybookRoutineProgress>
  ) => {
    const previousSerialized = serializeAiPlaybookRoutineProgress(
      aiPlaybookRoutineProgress,
      {
        validIds: aiPlaybookActionIds,
        routines: aiPlaybookRoutines,
      }
    );
    const serialized = serializeAiPlaybookRoutineProgress(nextProgress, {
      validIds: aiPlaybookActionIds,
      routines: aiPlaybookRoutines,
    });

    routineProgressRollbackRef.current = {
      previousSerialized,
      pendingSerialized: serialized,
    };
    utils.settings.get.setData(
      { key: AI_PLAYBOOK_ROUTINE_PROGRESS_KEY },
      serialized
    );
    saveRoutineProgressSettingMutation.mutate({
      key: AI_PLAYBOOK_ROUTINE_PROGRESS_KEY,
      value: serialized,
    });
  };

  const handleCompleteAiPlaybookRoutineStep = (
    routineId: string,
    actionId: string
  ) => {
    persistAiPlaybookRoutineProgress(
      completeAiPlaybookRoutineStep(
        aiPlaybookRoutineProgress,
        routineId,
        actionId,
        {
          validIds: aiPlaybookActionIds,
          routines: aiPlaybookRoutines,
        }
      )
    );
  };

  const handleResetAiPlaybookRoutineProgress = (routineId: string) => {
    persistAiPlaybookRoutineProgress(
      resetAiPlaybookRoutineProgressForDate(aiPlaybookRoutineProgress, {
        routineId,
        validIds: aiPlaybookActionIds,
        routines: aiPlaybookRoutines,
      })
    );
  };

  // Current rating
  const latestContest =
    contests.length > 0
      ? [...contests].sort((a, b) => b.date.localeCompare(a.date))[0]
      : null;
  const currentRating = latestContest?.ratingAfter ?? 0;
  const lastRatingChange = latestContest?.ratingChange ?? 0;

  // This week problems
  const now = new Date();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - now.getDay());
  weekStart.setHours(0, 0, 0, 0);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const todayDay = now.getDay();
  const weekProblems = problems.filter(
    p => new Date(p.date) >= weekStart
  ).length;

  // Today's goal
  const todayStr = now.toISOString().split("T")[0];
  const todayGoal = dailyGoals.find(g => g.date === todayStr);
  const todayCompleted = todayGoal?.completedProblems ?? 0;
  const todayTarget = todayGoal?.targetProblems ?? 3;

  // Today's pomodoros
  const todayPomodoros = pomodoroSessions.filter(
    s => s.date === todayStr && s.completed
  ).length;

  // Sleep avg this week
  const weekSleep = sleepRecords.filter(r => new Date(r.date) >= weekStart);
  const avgSleepHours =
    weekSleep.length > 0
      ? weekSleep.reduce((sum, r) => {
          const bed = r.bedTime.split(":").map(Number);
          const wake = r.wakeTime.split(":").map(Number);
          let hours = wake[0] - bed[0] + (wake[1] - bed[1]) / 60;
          if (hours < 0) hours += 24;
          return sum + hours;
        }, 0) / weekSleep.length
      : 0;
  const dashboardReviewSignals = useMemo(
    () =>
      buildDashboardReviewSignals({
        now,
        problems,
        contests,
        pomodoroSessions,
        sleepRecords,
        dailyGoals,
      }),
    [contests, dailyGoals, now, pomodoroSessions, problems, sleepRecords]
  );
  const dashboardReviewFocus =
    dashboardReviewSignals.signals.length > 0
      ? `请围绕本周触发信号复盘：${dashboardReviewSignals.signals
          .map(signal => `${signal.label}：${signal.detail}`)
          .join("；")}`
      : "请复盘本周算法、目标、专注、睡眠和比赛节奏，提炼下一周期行动项。";
  const dashboardReviewSleepText =
    dashboardReviewSignals.metrics.avgSleepHours == null
      ? "暂无"
      : `${dashboardReviewSignals.metrics.avgSleepHours.toFixed(1)}h`;

  // Rating chart data
  const ratingData = [...contests]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(c => ({
      date: c.date.slice(5),
      rating: c.ratingAfter,
      change: c.ratingChange,
    }));

  // Problem difficulty distribution
  const difficultyBuckets: Record<string, number> = {};
  problems.forEach(p => {
    const bucket = String(p.difficulty);
    difficultyBuckets[bucket] = (difficultyBuckets[bucket] || 0) + 1;
  });
  const difficultyData = Object.entries(difficultyBuckets)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([diff, count]) => ({ difficulty: diff, count }));

  const todaysSchedule = [...scheduleBlocks]
    .filter(block => block.dayOfWeek === todayDay)
    .sort((a, b) => getBlockStartMinutes(a) - getBlockStartMinutes(b));
  const currentBlock =
    todaysSchedule.find(
      block =>
        getBlockStartMinutes(block) <= nowMinutes &&
        getBlockEndMinutes(block) > nowMinutes
    ) ?? null;
  const nextBlock =
    todaysSchedule.find(block => getBlockStartMinutes(block) > nowMinutes) ??
    null;
  const remainingBlocks = todaysSchedule.filter(
    block => getBlockEndMinutes(block) > nowMinutes
  );
  const focusBlock = currentBlock ?? nextBlock ?? null;

  const recentActivity: RecentActivityItem[] = [
    ...contests.map(contest => ({
      id: `contest-${contest.id}`,
      title: `${contest.platform === "codeforces" ? "CF" : contest.platform} ${contest.type}`,
      detail: `比赛记录 · Rating ${contest.ratingAfter} (${contest.ratingChange >= 0 ? "+" : ""}${contest.ratingChange})`,
      dateText: contest.date,
      href: "/algorithm",
      accentClassName: "text-indigo-500",
      icon: Trophy,
      time: toTimestamp(
        (contest as { createdAt?: unknown }).createdAt,
        contest.date
      ),
    })),
    ...problems.map(problem => ({
      id: `problem-${problem.id}`,
      title: problem.title,
      detail: `刷题记录 · ${problem.status} · ${problem.difficulty}`,
      dateText: problem.date,
      href: "/algorithm",
      accentClassName:
        problem.status === "AC" ? "text-emerald-500" : "text-red-500",
      icon: BookOpen,
      time: toTimestamp(
        (problem as { createdAt?: unknown }).createdAt,
        problem.date
      ),
    })),
    ...pomodoroSessions
      .filter(session => session.completed)
      .map(session => ({
        id: `pomodoro-${session.id}`,
        title: session.taskNote || "完成一轮番茄钟",
        detail: `番茄钟 · ${session.duration} 分钟 · ${session.category}`,
        dateText: session.date,
        href: "/pomodoro",
        accentClassName: "text-rose-500",
        icon: Timer,
        time: toTimestamp(
          (session as { createdAt?: unknown }).createdAt,
          session.date
        ),
      })),
    ...sleepRecords.map(record => ({
      id: `sleep-${record.id}`,
      title: `${record.bedTime} -> ${record.wakeTime}`,
      detail: `睡眠记录 · 质量 ${record.quality}/5`,
      dateText: record.date,
      href: "/sleep",
      accentClassName: "text-emerald-500",
      icon: BedDouble,
      time: toTimestamp(
        (record as { createdAt?: unknown }).createdAt,
        record.date
      ),
    })),
    ...customRecords.map(record => ({
      id: `custom-${record.id}`,
      title: record.title,
      detail: `自定义记录 · ${record.recordType}${
        record.value != null
          ? ` · ${record.value}${record.unit ? ` ${record.unit}` : ""}`
          : ""
      }`,
      dateText: record.date,
      href: buildCustomRecordsHref({
        recordId: record.id,
      }),
      accentClassName: "text-cyan-500",
      icon: FileText,
      time: toTimestamp(
        (record as { createdAt?: unknown }).createdAt,
        record.date
      ),
    })),
  ]
    .sort((a, b) => b.time - a.time)
    .slice(0, 6);

  const cardVariants = {
    hidden: { opacity: 0, y: 16 },
    visible: (i: number) => ({
      opacity: 1,
      y: 0,
      transition: {
        delay: i * 0.08,
        duration: 0.4,
        ease: [0, 0, 0.2, 1] as const,
      },
    }),
  };

  const showLocalBackupPrompt =
    authMode?.localServerMode === true &&
    user?.role === "admin" &&
    !localBackupsQuery.isPending &&
    (localBackupsQuery.data?.length ?? 0) === 0;
  const localBackupCount = localBackupsQuery.data?.length ?? 0;
  const latestLocalBackup = useMemo(() => {
    if (localBackupCount === 0) return null;
    return (
      [...(localBackupsQuery.data ?? [])].sort((a, b) => {
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      })[0] ?? null
    );
  }, [localBackupCount, localBackupsQuery.data]);
  const localSetupGuideState = useMemo(
    () => parseLocalSetupGuideState(localSetupGuideStateRaw),
    [localSetupGuideStateRaw]
  );
  const hasExportedUserDataRecoveryPath =
    localSetupGuideState.completedStepIds.includes("export-user-data");
  const showLocalBackupBaseline =
    authMode?.localServerMode === true &&
    user?.role === "admin" &&
    !localBackupsQuery.isPending &&
    localBackupCount > 0;

  return (
    <div className="pb-24 lg:pb-8">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0">
          <img
            src={HERO_IMG}
            alt=""
            className="w-full h-full object-cover opacity-20 dark:opacity-15"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-background/30 via-background/70 to-background" />
        </div>
        <div className="relative px-6 lg:px-8 pt-8 pb-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight">
              欢迎回来
            </h1>
            <p className="text-muted-foreground mt-1 text-sm lg:text-base">
              {now.toLocaleDateString("zh-CN", {
                year: "numeric",
                month: "long",
                day: "numeric",
                weekday: "long",
              })}
            </p>
          </motion.div>
        </div>
      </div>

      <div className="px-4 lg:px-8 space-y-6">
        {showLocalBackupPrompt ? (
          <Card
            className="glass-card border-0 border-amber-300/60 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/20"
            data-testid="local-backup-callout"
          >
            <CardContent className="p-4 lg:p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="max-w-3xl">
                  <div className="flex items-center gap-2 text-amber-900 dark:text-amber-100">
                    <ShieldCheck size={18} />
                    <p className="text-sm font-semibold">
                      本地模式首次使用建议：
                      {LOCAL_SAFETY_BASELINE_FIRST_STEP_LABEL}
                    </p>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-amber-900/80 dark:text-amber-100/80">
                    你当前已经是本地模式管理员，但还没有任何服务器快照。建议先到“数据安全”完成这一步，再开始长期记录、导入或附件整理。完成后，这条提醒会自动消失。
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-amber-900/80 dark:text-amber-100/80">
                    {LOCAL_SAFETY_BASELINE_FIRST_STEP_DESCRIPTION}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button asChild size="sm" variant="outline">
                    <Link href="/data">前往数据安全</Link>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : null}

        {showLocalBackupBaseline ? (
          <Card
            className="glass-card border-0 border-emerald-300/60 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/20"
            data-testid="local-backup-baseline"
          >
            <CardContent className="p-4 lg:p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="max-w-3xl">
                  <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-100">
                    <ShieldCheck size={18} />
                    <p className="text-sm font-semibold">
                      {LOCAL_SAFETY_BASELINE_ESTABLISHED_LABEL}
                    </p>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-emerald-900/80 dark:text-emerald-100/80">
                    当前实例已存在 {localBackupCount} 个本地快照，
                    {latestLocalBackup
                      ? `最近一份是 ${latestLocalBackup.filename}。`
                      : "结构化数据和本地附件已经有恢复点。"}{" "}
                    {hasExportedUserDataRecoveryPath
                      ? "当前已经具备“本地快照 + 用户导出”的双恢复路径。继续长期使用前，建议定期复查“数据安全”页的路径、保留策略和导出链路。"
                      : "当前已经有本地快照恢复点；建议继续到“数据安全”页再导出一次当前用户数据，把恢复准备度从“基础”提升到“双恢复路径”。"}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Badge variant="outline">
                    {hasExportedUserDataRecoveryPath
                      ? "恢复准备度：双恢复路径"
                      : "恢复准备度：基础"}
                  </Badge>
                  <Button asChild size="sm" variant="outline">
                    <Link href="/data">
                      {hasExportedUserDataRecoveryPath
                        ? "查看数据安全"
                        : "继续完善恢复准备度"}
                    </Link>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : null}

        {/* Metric Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
          {[
            {
              title: "CF Rating",
              value: currentRating,
              change: lastRatingChange,
              icon: <Trophy size={18} />,
              color: "text-indigo-500",
              bgColor: "bg-indigo-50 dark:bg-indigo-950/30",
            },
            {
              title: "本周刷题",
              value: weekProblems,
              suffix: " 题",
              target: 15,
              icon: <Code2 size={18} />,
              color: "text-blue-500",
              bgColor: "bg-blue-50 dark:bg-blue-950/30",
            },
            {
              title: "今日番茄",
              value: todayPomodoros,
              suffix: ` / 8`,
              icon: <Timer size={18} />,
              color: "text-rose-500",
              bgColor: "bg-rose-50 dark:bg-rose-950/30",
            },
            {
              title: "周均睡眠",
              value: Number(avgSleepHours.toFixed(1)),
              suffix: " h",
              icon: <BedDouble size={18} />,
              color: "text-emerald-500",
              bgColor: "bg-emerald-50 dark:bg-emerald-950/30",
            },
          ].map((metric, i) => (
            <motion.div
              key={metric.title}
              custom={i}
              initial="hidden"
              animate="visible"
              variants={cardVariants}
            >
              <Card className="glass-card border-0">
                <CardContent className="p-4 lg:p-5">
                  <div className="flex items-center justify-between mb-3">
                    <span className={`p-2 rounded-lg ${metric.bgColor}`}>
                      <span className={metric.color}>{metric.icon}</span>
                    </span>
                    {"change" in metric && metric.change !== undefined && (
                      <span
                        className={`flex items-center gap-0.5 text-xs font-medium ${
                          metric.change >= 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-red-500"
                        }`}
                      >
                        {metric.change >= 0 ? (
                          <ArrowUpRight size={14} />
                        ) : (
                          <ArrowDownRight size={14} />
                        )}
                        {metric.change >= 0 ? "+" : ""}
                        {metric.change}
                      </span>
                    )}
                  </div>
                  <div className="text-2xl lg:text-3xl font-bold tracking-tight">
                    <AnimatedNumber
                      value={metric.value}
                      suffix={metric.suffix || ""}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {metric.title}
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.22, duration: 0.4 }}
        >
          <Card
            className="glass-card overflow-hidden border-0"
            data-testid="dashboard-weekly-review-trigger"
          >
            <CardContent className="p-4 lg:p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant="outline"
                      className={getDashboardReviewSignalClassName(
                        dashboardReviewSignals.severity
                      )}
                    >
                      {dashboardReviewSignals.severity === "critical"
                        ? "需要复盘"
                        : dashboardReviewSignals.severity === "watch"
                          ? "建议关注"
                          : "节奏稳定"}
                    </Badge>
                    <p className="text-sm font-semibold">
                      {dashboardReviewSignals.headline}
                    </p>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {dashboardReviewSignals.summary}
                  </p>
                  <div className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2 lg:grid-cols-4">
                    <span>
                      本周刷题 {dashboardReviewSignals.metrics.weekProblems} 题
                    </span>
                    <span>
                      今日目标{" "}
                      {dashboardReviewSignals.metrics.todayCompletedProblems}/
                      {dashboardReviewSignals.metrics.todayTargetProblems}
                    </span>
                    <span>
                      今日番茄 {dashboardReviewSignals.metrics.todayPomodoros}{" "}
                      轮
                    </span>
                    <span>周均睡眠 {dashboardReviewSleepText}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {dashboardReviewSignals.signals.map(signal => (
                      <span
                        key={signal.id}
                        className={`rounded-full border px-2 py-1 text-xs ${getDashboardReviewSignalClassName(signal.severity)}`}
                      >
                        {signal.label}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button asChild size="sm" variant="outline">
                    <Link href={buildReviewHref({ period: "week" })}>
                      查看趋势
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="secondary">
                    <Link
                      href={buildAiAssistantHref({
                        action: "review",
                        autoRun: true,
                        reviewPeriod: "week",
                        reviewFocus: dashboardReviewFocus,
                      })}
                    >
                      生成本周复盘
                    </Link>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Today Hub */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.65fr_1fr] gap-4">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25, duration: 0.4 }}
          >
            <Card className="glass-card border-0">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Calendar size={18} className="text-amber-500" />
                  今日工作台
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-border/60 bg-background/60 p-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                      当前 / 下一步
                    </p>
                    {focusBlock ? (
                      <div className="mt-3 space-y-2">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-lg font-semibold tracking-tight">
                              {focusBlock.title}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {formatScheduleRange(focusBlock)}
                            </p>
                          </div>
                          <span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-medium text-primary">
                            {currentBlock ? "进行中" : "下一项"}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {currentBlock
                            ? "直接开始本轮专注，结束后再回顾今天的节奏。"
                            : `今天还剩 ${remainingBlocks.length} 个时间块。`}
                        </p>
                        <Button asChild size="sm" className="mt-1">
                          <Link href={getPomodoroPrefillHref(focusBlock)}>
                            <CirclePlay />
                            开始专注
                          </Link>
                        </Button>
                      </div>
                    ) : (
                      <div className="mt-3 space-y-2">
                        <p className="text-sm text-muted-foreground">
                          今天还没有时间块安排。先规划一下，你后面的记录和番茄数据会更有价值。
                        </p>
                        <Button asChild size="sm" variant="outline">
                          <Link href="/schedule">
                            前往日程管理
                            <ArrowRight />
                          </Link>
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-border/60 bg-background/60 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                        今日时间块
                      </p>
                      <span className="text-xs text-muted-foreground">
                        {todaysSchedule.length} 项
                      </span>
                    </div>
                    <div className="mt-3 space-y-2">
                      {todaysSchedule.slice(0, 4).map(block => {
                        const isCurrent = currentBlock?.id === block.id;
                        const isNext = !isCurrent && nextBlock?.id === block.id;

                        return (
                          <div
                            key={block.id}
                            className={`rounded-lg border px-3 py-2 transition-colors ${
                              isCurrent
                                ? "border-primary/40 bg-primary/5"
                                : isNext
                                  ? "border-amber-500/30 bg-amber-500/5"
                                  : "border-border/60 bg-background/50"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div>
                                <p className="text-sm font-medium">
                                  {block.title}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {formatScheduleRange(block)}
                                </p>
                              </div>
                              <Button asChild size="sm" variant="ghost">
                                <Link href={getPomodoroPrefillHref(block)}>
                                  开始
                                </Link>
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                      {todaysSchedule.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                          今天暂时没有时间块安排。
                        </p>
                      ) : null}
                      {todaysSchedule.length > 4 ? (
                        <p className="text-xs text-muted-foreground">
                          还有 {todaysSchedule.length - 4} 个时间块未展开
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.4 }}
          >
            <Card className="glass-card border-0 h-full">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <CirclePlay size={18} className="text-indigo-500" />
                  快捷动作
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-2">
                {[
                  {
                    href: getPomodoroPrefillHref(focusBlock ?? undefined),
                    label: "开始一轮专注",
                    icon: Timer,
                    note: focusBlock ? focusBlock.title : "直接进入番茄钟",
                  },
                  {
                    href: "/algorithm",
                    label: "记录算法训练",
                    icon: Code2,
                    note: "比赛、刷题、今日目标",
                  },
                  {
                    href: "/schedule?new=1",
                    label: "调整今日安排",
                    icon: Calendar,
                    note: "补齐时间块和节奏",
                  },
                  {
                    href: "/sleep?new=1",
                    label: "回填睡眠记录",
                    icon: BedDouble,
                    note: "保持作息数据完整",
                  },
                  {
                    href: buildCustomRecordsHref({
                      createNew: true,
                    }),
                    label: "添加自定义记录",
                    icon: FileText,
                    note: "阅读、体重、习惯、项目节点",
                  },
                  aiPlanEvidenceAction
                    ? {
                        href: aiPlanEvidenceAction.href,
                        label: aiPlanEvidenceAction.label,
                        icon: GitBranchPlus,
                        note:
                          getAiPlaybookActionLaunchHint(aiPlanEvidenceAction) ||
                          aiPlanEvidenceAction.description,
                      }
                    : null,
                  {
                    href: "/projects",
                    label: "打开项目目标",
                    icon: GitBranchPlus,
                    note: "看板、下一步动作、AI 计划归档",
                  },
                  {
                    href: "/data",
                    label: "导出与备份",
                    icon: ShieldCheck,
                    note: "导出、导入、服务器快照",
                  },
                  {
                    href: buildFileManagerHref({
                      openUpload: true,
                    }),
                    label: "整理资料附件",
                    icon: Files,
                    note: "截图、笔记、参考文件",
                  },
                ]
                  .filter((action): action is NonNullable<typeof action> =>
                    Boolean(action)
                  )
                  .map(action => (
                    <Button
                      key={action.label}
                      asChild
                      variant="outline"
                      className="h-auto justify-between px-4 py-3"
                    >
                      <Link href={action.href}>
                        <span className="flex items-center gap-3">
                          <action.icon className="text-primary" />
                          <span className="text-left">
                            <span className="block text-sm font-medium">
                              {action.label}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                              {action.note}
                            </span>
                          </span>
                        </span>
                        <ArrowRight className="text-muted-foreground" />
                      </Link>
                    </Button>
                  ))}
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {user ? (
          <>
            <motion.div
              id="dashboard-ai-governance"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.305, duration: 0.4 }}
            >
              <DashboardAiGovernanceCard
                summary={{
                  ...aiGovernanceSummary,
                  actionQueue: visibleGovernanceActionQueue,
                }}
                persistenceScopeKey={user ? `user-${user.id}` : null}
                runLogPresets={aiRunLogPresets}
                onSaveRunLogPreset={handleSaveAiRunLogPreset}
                onOpenRunLogPreset={handleOpenAiRunLogPreset}
                onCleanupStaleRunLogPresets={handleCleanupStaleAiRunLogPresets}
                onMergeDuplicateRunLogPresets={
                  handleMergeDuplicateAiRunLogPresets
                }
                onApplyProviderRoutingPatch={
                  handleApplySuggestedProviderRoutingPatch
                }
                onDismissGovernanceAction={handleDismissGovernanceAction}
                onCompleteGovernanceAction={handleCompleteGovernanceAction}
                onResetGovernanceActionDismissals={
                  handleResetGovernanceActionDismissals
                }
                onResetGovernanceActionCompletions={
                  handleResetGovernanceActionCompletions
                }
                onRestoreGovernanceAction={handleRestoreGovernanceAction}
                onRestoreGovernanceActionCompletion={
                  handleRestoreGovernanceActionCompletion
                }
                dismissedGovernanceActions={dismissedGovernanceActions}
                dismissedGovernanceActionCount={
                  actionableGovernanceActionQueue.length -
                  visibleGovernanceActionQueue.length
                }
                completedGovernanceActions={completedGovernanceActions}
                completedGovernanceActionCount={
                  aiGovernanceSummary.actionQueue.length -
                  actionableGovernanceActionQueue.length
                }
                dismissedRunLogPresetRecommendationKeys={
                  dismissedAiRunLogPresetRecommendationKeys
                }
                onDismissRunLogPresetRecommendation={
                  handleDismissAiRunLogPresetRecommendation
                }
                isSavingRunLogPreset={
                  saveRunLogPresetsSettingMutation.isPending
                }
              />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.31, duration: 0.4 }}
            >
              <DashboardAiRecommendationsCard
                recommendations={recommendedAiActions}
                recommendationDiagnostics={aiRecommendationDiagnostics}
                hiddenRecommendationCount={hiddenAiRecommendationCount}
                recommendationFeedbackCount={aiRecommendationFeedbacks.length}
                customRecommendationRuleCount={
                  aiCustomRecommendationRuleEvaluations.length
                }
                activeCustomRecommendationRuleCount={
                  aiCustomRecommendationRuleEvaluations.filter(
                    evaluation => evaluation.active
                  ).length
                }
                routineLabelsByActionId={aiRoutineLabelsByActionId}
                onSnoozeRecommendation={handleSnoozeAiRecommendation}
                onResetRecommendationSnoozes={
                  handleResetAiRecommendationSnoozes
                }
                onFeedbackRecommendation={handleFeedbackAiRecommendation}
                onResetRecommendationFeedbacks={
                  handleResetAiRecommendationFeedbacks
                }
              />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.32, duration: 0.4 }}
            >
              <DashboardAiRoutinesCard
                routines={enabledAiPlaybookRoutines}
                routineProgressSummaries={aiPlaybookRoutineProgressSummaries}
                routineMomentum={aiPlaybookRoutineMomentum}
                onCompleteRoutineStep={handleCompleteAiPlaybookRoutineStep}
                onResetRoutineProgress={handleResetAiPlaybookRoutineProgress}
              />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.33, duration: 0.4 }}
            >
              <DashboardAiFavoritesCard actions={favoriteAiActions} />
            </motion.div>

            <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.34, duration: 0.4 }}
              >
                <AiApprovalCenterCard
                  runs={aiRuns}
                  notificationPermission={notificationPermission}
                  onRequestNotifications={() => {
                    void handleRequestNotifications();
                  }}
                />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.36, duration: 0.4 }}
              >
                <Card className="glass-card border-0 h-full">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base font-semibold flex items-center gap-2">
                      <Bot size={18} className="text-sky-500" />
                      AI 沉淀
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <AutomationSystemHealthStrip
                      health={automationSystemHealth}
                      isLoading={systemHealthQuery.isPending}
                      href="/operations"
                    />

                    {aiPlanEvidenceSupportRecommendation &&
                    aiPlanEvidenceGapQueue.nextItem ? (
                      <div
                        className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3"
                        data-testid="dashboard-ai-plan-evidence-support-alert"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex min-w-0 gap-3">
                            <ShieldCheck
                              size={18}
                              className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-300"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-medium">
                                计划证据需要补强
                              </p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {aiPlanEvidenceSupportRecommendation.reason}
                              </p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {aiPlanEvidenceGapQueue.debtSummary}
                              </p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {aiPlanEvidenceGapQueue.slaSummary}
                              </p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                确认成本：待确认{" "}
                                {aiPlanEvidenceGapQueue.needsConfirmationTotal}{" "}
                                条，必须确认{" "}
                                {aiPlanEvidenceGapQueue.mustConfirmTotal}{" "}
                                条，可直接补{" "}
                                {aiPlanEvidenceGapQueue.directFillTotal} 条。
                              </p>
                              {aiPlanEvidenceGapQueue.quickWinTotal > 0 ? (
                                <p className="mt-1 text-xs text-muted-foreground">
                                  快赢补证据：
                                  {aiPlanEvidenceGapQueue.quickWinTotal}{" "}
                                  条，预计{" "}
                                  {aiPlanEvidenceGapQueue.quickWinMinutes}{" "}
                                  分钟。
                                </p>
                              ) : null}
                              <p className="mt-1 text-xs text-muted-foreground">
                                15 分钟冲刺：
                                {aiPlanEvidenceGapQueue.items
                                  .slice(0, 3)
                                  .map(item => item.effortLabel)
                                  .join("、")}
                              </p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                下一条：
                                {aiPlanEvidenceGapQueue.nextItem.title} ·{" "}
                                {aiPlanEvidenceGapQueue.nextItem.priorityLabel}{" "}
                                · {aiPlanEvidenceGapQueue.nextItem.ageLabel} ·
                                {aiPlanEvidenceGapQueue.nextItem.riskLabel} ·
                                缺少
                                {
                                  aiPlanEvidenceGapQueue.nextItem.supportGapText
                                }{" "}
                                ·{" "}
                                {
                                  aiPlanEvidenceGapQueue.nextItem
                                    .confirmationLabel
                                }
                              </p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                排序原因：
                                {aiPlanEvidenceGapQueue.nextItem.rankReason}
                              </p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                最小完成：
                                {
                                  aiPlanEvidenceGapQueue.nextItem
                                    .minimumDoneText
                                }
                              </p>
                              {aiPlanEvidenceGapQueue.staleTotal > 0 ? (
                                <p className="mt-1 text-xs text-muted-foreground">
                                  长期积压 {aiPlanEvidenceGapQueue.staleTotal}{" "}
                                  条，最久
                                  {aiPlanEvidenceGapQueue.oldestItem?.ageLabel}
                                  。
                                </p>
                              ) : null}
                              {aiPlanEvidenceGapHealthAdvice.length > 0 ? (
                                <div className="mt-2 flex flex-col gap-1">
                                  {aiPlanEvidenceGapHealthAdvice.map(advice => (
                                    <p
                                      key={advice.id}
                                      className={`rounded-lg border px-2 py-1 text-xs ${getDashboardAiPlanEvidenceAdviceClassName(advice.severity)}`}
                                    >
                                      {advice.title}：{advice.body}
                                    </p>
                                  ))}
                                </div>
                              ) : null}
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <Button asChild size="sm" variant="outline">
                              <Link href={AI_PLAN_EVIDENCE_GAP_SEARCH_HREF}>
                                查看缺口
                              </Link>
                            </Button>
                            <Button asChild size="sm" variant="secondary">
                              <Link
                                href={aiPlanEvidenceGapQueue.nextItem.fillHref}
                              >
                                处理下一条
                              </Link>
                            </Button>
                            <Button asChild size="sm" variant="outline">
                              <Link
                                href={
                                  aiPlanEvidenceGapQueue.nextItem.aiHelpHref
                                }
                              >
                                AI 帮补下一条
                              </Link>
                            </Button>
                            {aiPlanEvidenceGapQueue.aiTriageHref ? (
                              <Button asChild size="sm" variant="outline">
                                <Link
                                  href={aiPlanEvidenceGapQueue.aiTriageHref}
                                >
                                  AI 生成补齐计划
                                </Link>
                              </Button>
                            ) : null}
                            {aiPlanEvidenceGapQueue.dailyWorklistHref ? (
                              <Button asChild size="sm" variant="outline">
                                <Link
                                  href={
                                    aiPlanEvidenceGapQueue.dailyWorklistHref
                                  }
                                >
                                  AI 生成今日清单
                                </Link>
                              </Button>
                            ) : null}
                            {aiPlanEvidenceSprintHref ? (
                              <Button asChild size="sm" variant="outline">
                                <Link href={aiPlanEvidenceSprintHref}>
                                  AI 生成15分钟冲刺
                                </Link>
                              </Button>
                            ) : null}
                            {aiPlanEvidenceGapQueue.quickWinHref ? (
                              <Button asChild size="sm" variant="outline">
                                <Link
                                  href={aiPlanEvidenceGapQueue.quickWinHref}
                                >
                                  AI 生成快赢清单
                                </Link>
                              </Button>
                            ) : null}
                            {aiPlanEvidenceGapQueue.confirmationQuestionsHref ? (
                              <Button asChild size="sm" variant="outline">
                                <Link
                                  href={
                                    aiPlanEvidenceGapQueue.confirmationQuestionsHref
                                  }
                                >
                                  AI 生成待确认问题
                                </Link>
                              </Button>
                            ) : null}
                            {aiPlanEvidenceHighRiskTriageHref ? (
                              <Button asChild size="sm" variant="outline">
                                <Link href={aiPlanEvidenceHighRiskTriageHref}>
                                  AI 生成高风险计划
                                </Link>
                              </Button>
                            ) : null}
                            {aiPlanEvidenceStaleTriageHref ? (
                              <Button asChild size="sm" variant="outline">
                                <Link href={aiPlanEvidenceStaleTriageHref}>
                                  AI 生成积压清理计划
                                </Link>
                              </Button>
                            ) : null}
                          </div>
                        </div>

                        <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                          {aiPlanEvidenceSupportRecommendation.details
                            .slice(1, 3)
                            .map(detail => (
                              <p key={detail}>{detail}</p>
                            ))}
                        </div>
                      </div>
                    ) : null}

                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-lg border border-border/60 bg-background/40 p-3">
                        <p className="text-xs text-muted-foreground">
                          本周 AI 复盘
                        </p>
                        <p className="mt-2 text-xl font-semibold">
                          {currentAiInsight.reviewEntries}
                        </p>
                      </div>
                      <div className="rounded-lg border border-border/60 bg-background/40 p-3">
                        <p className="text-xs text-muted-foreground">
                          本周 AI 计划
                        </p>
                        <p className="mt-2 text-xl font-semibold">
                          {currentAiInsight.planEntries}
                        </p>
                      </div>
                      <div className="rounded-lg border border-border/60 bg-background/40 p-3">
                        <p className="text-xs text-muted-foreground">
                          待审批草稿
                        </p>
                        <p className="mt-2 text-xl font-semibold">
                          {aiApprovalState.summary.pendingPreviewCount}
                        </p>
                      </div>
                      <div className="rounded-lg border border-border/60 bg-background/40 p-3">
                        <p className="text-xs text-muted-foreground">
                          积压超 12 小时
                        </p>
                        <p className="mt-2 text-xl font-semibold">
                          {aiApprovalState.summary.stalePreviewCount}
                        </p>
                      </div>
                      <div className="rounded-lg border border-border/60 bg-background/40 p-3">
                        <p className="text-xs text-muted-foreground">
                          记忆卡片
                        </p>
                        <p className="mt-2 text-xl font-semibold">
                          {activeAiMemoryCards.length}
                        </p>
                      </div>
                      <div className="rounded-lg border border-border/60 bg-background/40 p-3">
                        <p className="text-xs text-muted-foreground">
                          置顶记忆
                        </p>
                        <p className="mt-2 text-xl font-semibold">
                          {pinnedAiMemoryCards.length}
                        </p>
                      </div>
                    </div>

                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="rounded-lg border border-border/60 bg-background/30 p-3">
                        <p className="text-xs text-muted-foreground">
                          热门关注点
                        </p>
                        {currentAiFocusDistribution.length > 0 ? (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {currentAiFocusDistribution
                              .slice(0, 3)
                              .map(item => (
                                <Badge key={item.tag} variant="outline">
                                  {item.tag} {item.count}
                                </Badge>
                              ))}
                          </div>
                        ) : (
                          <p className="mt-2 text-sm font-medium">暂无</p>
                        )}
                      </div>

                      <div className="rounded-lg border border-border/60 bg-background/30 p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs text-muted-foreground">
                              最新沉淀
                            </p>
                            {latestAiInsight ? (
                              <>
                                <p className="mt-2 truncate text-sm font-medium">
                                  {latestAiInsight.title}
                                </p>
                                <p className="mt-1 text-[11px] text-muted-foreground">
                                  {latestAiInsight.date}
                                </p>
                                <AiPlanEvidenceSupportBadges
                                  item={latestAiInsight}
                                />
                              </>
                            ) : (
                              <p className="mt-2 text-sm font-medium">暂无</p>
                            )}
                          </div>

                          {latestAiInsight ? (
                            <Button asChild size="sm" variant="ghost">
                              <Link
                                href={buildCustomRecordsHref({
                                  recordId: latestAiInsight.id,
                                })}
                              >
                                打开
                              </Link>
                            </Button>
                          ) : null}
                        </div>

                        {latestAiInsight?.summary ? (
                          <p className="mt-2 line-clamp-3 text-xs text-muted-foreground">
                            {latestAiInsight.summary}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs text-muted-foreground">最近沉淀</p>
                      {recentAiInsights.length > 0 ? (
                        recentAiInsights.map(item => (
                          <div
                            key={item.id}
                            className="rounded-lg border border-border/60 bg-background/40 p-3"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-sm font-medium">
                                  {item.title}
                                </p>
                                <p className="mt-1 text-[11px] text-muted-foreground">
                                  {item.date}
                                </p>
                                <AiPlanEvidenceSupportBadges item={item} />
                                {item.summary ? (
                                  <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
                                    {item.summary}
                                  </p>
                                ) : null}
                              </div>
                              <Button asChild size="sm" variant="ghost">
                                <Link
                                  href={buildCustomRecordsHref({
                                    recordId: item.id,
                                  })}
                                >
                                  查看
                                </Link>
                              </Button>
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          还没有保存过 AI 周报/月报或计划。
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs text-muted-foreground">置顶记忆</p>
                      {pinnedAiMemoryCards.length > 0 ? (
                        pinnedAiMemoryCards.map(card => (
                          <div
                            key={card.id}
                            className="rounded-lg border border-border/60 bg-background/40 p-3"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-sm font-medium">
                                  {card.title}
                                </p>
                                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                                  {card.summary}
                                </p>
                              </div>
                              <Brain
                                size={16}
                                className="shrink-0 text-emerald-500"
                              />
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          还没有置顶的 AI 记忆卡片。
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button asChild size="sm" variant="outline">
                        <Link
                          href={buildAiAssistantHref({
                            action: "review",
                            autoRun: true,
                            reviewPeriod: "week",
                          })}
                        >
                          生成复盘
                        </Link>
                      </Button>
                      <Button asChild size="sm" variant="outline">
                        <Link
                          href={
                            primaryPendingRun
                              ? buildAiAssistantHref({
                                  runId: primaryPendingRun.id,
                                })
                              : buildAiAssistantHref({
                                  sectionId: "ai-approval-inbox",
                                })
                          }
                        >
                          {primaryPendingRun ? "查看待审批" : "打开 AI 工作台"}
                        </Link>
                      </Button>
                      <Button asChild size="sm" variant="outline">
                        <Link
                          href={buildAiAssistantHref({
                            action: "memory-query",
                            autoRun: true,
                            memoryQuestion:
                              "我最近两周最值得复盘的变化是什么？",
                          })}
                        >
                          问问趋势
                        </Link>
                      </Button>
                      <Button asChild size="sm" variant="outline">
                        <Link href="/review">查看趋势</Link>
                      </Button>
                      <Button asChild size="sm" variant="outline">
                        <Link href="/ai">打开记忆库</Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            </div>
          </>
        ) : null}

        {/* Today's Progress */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.4 }}
        >
          <Card className="glass-card border-0">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Target size={18} className="text-amber-500" />
                今日目标
              </CardTitle>
            </CardHeader>
            <CardContent className="pb-5">
              <div className="flex items-center gap-4">
                <div className="flex-1">
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-muted-foreground">刷题进度</span>
                    <span className="font-mono font-medium">
                      {todayCompleted} / {todayTarget}
                    </span>
                  </div>
                  <div className="h-2.5 bg-muted rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-gradient-to-r from-indigo-500 to-blue-500 rounded-full"
                      initial={{ width: 0 }}
                      animate={{
                        width: `${Math.min(
                          (todayCompleted / todayTarget) * 100,
                          100
                        )}%`,
                      }}
                      transition={{
                        duration: 0.8,
                        ease: [0, 0, 0.2, 1] as const,
                        delay: 0.5,
                      }}
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <DeferredSection
          fallback={
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {["rating", "difficulty"].map(item => (
                <Card key={item} className="glass-card border-0">
                  <CardContent className="h-[292px] flex items-center justify-center text-sm text-muted-foreground">
                    分析图表加载中...
                  </CardContent>
                </Card>
              ))}
            </div>
          }
        >
          <Suspense
            fallback={
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {["rating", "difficulty"].map(item => (
                  <Card key={item} className="glass-card border-0">
                    <CardContent className="h-[292px] flex items-center justify-center text-sm text-muted-foreground">
                      分析图表加载中...
                    </CardContent>
                  </Card>
                ))}
              </div>
            }
          >
            <DashboardCharts
              ratingData={ratingData}
              difficultyData={difficultyData}
            />
          </Suspense>
        </DeferredSection>

        {/* Recent Activity */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6, duration: 0.4 }}
        >
          <Card className="glass-card border-0">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">
                最近动态
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {recentActivity.map(activity => {
                  const Icon = activity.icon;
                  return (
                    <div
                      key={activity.id}
                      className="flex items-center justify-between py-2 border-b border-border/50 last:border-0"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-muted/50 flex items-center justify-center">
                          <Icon
                            size={14}
                            className={activity.accentClassName}
                          />
                        </div>
                        <div>
                          <p className="text-sm font-medium">
                            {activity.title}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {activity.detail}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <p className="text-xs text-muted-foreground">
                          {activity.dateText}
                        </p>
                        <Button asChild size="sm" variant="ghost">
                          <Link href={activity.href}>前往</Link>
                        </Button>
                      </div>
                    </div>
                  );
                })}
                {recentActivity.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    还没有最近活动，先从今天的计划或一轮专注开始。
                  </p>
                ) : null}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
