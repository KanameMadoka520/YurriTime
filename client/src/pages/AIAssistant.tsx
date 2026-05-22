import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import DeferredSection from "@/components/DeferredSection";
import { AiProviderConfigPanel } from "@/components/ai/AiProviderConfigPanel";
import { AiPlaybookCenter } from "@/components/ai/AiPlaybookCenter";
import { useScrollTargetRegistry } from "@/hooks/useScrollTargetRegistry";
import { trpc } from "@/lib/trpc";
import { streamAiText } from "@/lib/aiStream";
import {
  applyAutomationRouteOverrides,
  createAutomationRuleFromRecipe,
  createStarterAutomationRule,
} from "@/lib/aiAutomationRecipes";
import type { AutomationRule } from "@shared/automation";
import type {
  AiAppliedOperation,
  AiConfig,
  AiProviderConfigImportMode,
  AiProviderRouteScope,
  AiProviderType,
  AiRunRecord,
} from "@shared/ai";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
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
import { formatFeatureLabel, getTodayDateString } from "@/lib/aiDisplay";
import {
  AI_ASSISTANT_ASSETS_KEY,
  AI_WORKSPACE_IMPORT_HISTORY_KEY,
  AI_WORKSPACE_IMPORT_PROFILES_KEY,
  applyAiWorkspaceImport,
  applyAiMemoryBulkAction,
  appendAiMemoryFollowUpEvent,
  appendAiWorkspaceImportHistory,
  applyAiMemoryManagementSuggestions,
  applyAiMemoryReviewResult,
  AI_ASSISTANT_DRAFTS_KEY,
  clearAiWorkspaceImportHistory,
  createAiMemoryCardFromCustomRecord,
  createAiMemoryCardFromRun,
  createDraftInboxItem,
  listAiMemoryFollowUpSuggestions,
  listAiMemoryManagementSuggestions,
  listAiMemoryReviewSuggestions,
  listAiMemoryTimelineEvents,
  listAiMemorySuggestions,
  markAiMemoryCardReviewed,
  createPreviewTemplateFromRun,
  createPromptPresetFromRun,
  createRunRecipeFromRun,
  deleteAiWorkspaceImportProfile,
  getDefaultAiWorkspaceAssets,
  parseAiAssistantDrafts,
  pickAiWorkspaceAssets,
  parseAiWorkspaceImportHistory,
  parseAiWorkspaceImportProfiles,
  parseAiWorkspaceAssets,
  formatAiWorkspaceImportHistorySummary,
  summarizeAiWorkspaceAssets,
  serializeAiAssistantDrafts,
  serializeAiWorkspaceImportHistory,
  serializeAiWorkspaceImportProfiles,
  serializeAiWorkspaceAssets,
  trimAiWorkspaceImportHistory,
  type AiAssistantDrafts,
  type AiDraftInboxItem,
  type AiMemoryBulkAction,
  type AiMemoryManagementSuggestion,
  type AiWorkspaceAssetKind,
  type AiWorkspaceImportHistoryItem,
  type AiWorkspaceImportProfile,
  type AiPromptPreset,
  type AiPreviewTemplate,
  type AiRunRecipe,
  type AiWorkspaceAssets,
  updateAiMemoryCardTags,
  upsertAiWorkspaceImportProfile,
  upsertAiMemoryCard,
  upsertDraftInboxItem,
  upsertPreviewTemplate,
  upsertPromptPreset,
  upsertRunRecipe,
} from "@/lib/aiWorkspace";
import {
  CUSTOM_RECORD_TEMPLATES_KEY,
  getStarterCustomRecordTemplates,
  parseCustomRecordTemplates,
  parseStructuredCustomRecordNotes,
  summarizeStructuredTemplateFields,
} from "@/lib/customRecordTemplates";
import {
  createCustomRecordPayloadFromAiRun,
  listCapturedAiRunStructuredRecordIds,
} from "@/lib/aiRunStructuredRecords";
import { buildAiArtifactRecordPayload } from "@/lib/aiArtifactRecords";
import { buildAiArtifactFileUploadInput } from "@/lib/aiArtifactFiles";
import {
  getAiAssistantRouteActionSection,
  parseAiAssistantRoute,
  type AiAssistantRouteIntent,
} from "@/lib/aiAssistantRoute";
import { buildCustomRecordsHref } from "@/lib/recordsRoute";
import { buildAlgorithmTrainingHref } from "@/lib/algorithmRoute";
import {
  buildLearningObservabilityHref,
  clearPersistedLearningObservabilityRouteSeed,
  formatLearningObservabilityRouteSeedLabel,
  hasMeaningfulLearningObservabilityRouteSeed,
  readPersistedLearningObservabilityRouteSeed,
  type LearningObservabilityRouteSeed,
} from "@/lib/learningObservabilityRouteState";
import {
  buildAiPlaybookActions,
  listRecommendedAiPlaybookActions,
  pickLatestAiActionFile,
  pickNextPendingAiActionRun,
} from "@/lib/aiActionRegistry";
import {
  AI_PLAYBOOK_FAVORITES_KEY,
  parseAiPlaybookFavoriteIds,
  serializeAiPlaybookFavoriteIds,
  toggleAiPlaybookFavoriteId,
} from "@/lib/aiPlaybookFavorites";
import {
  AI_PLAYBOOK_ROUTINE_PROGRESS_KEY,
  AI_PLAYBOOK_ROUTINES_KEY,
  completeAiPlaybookRoutineStep,
  getAiPlaybookRoutineMomentum,
  deleteAiPlaybookRoutine,
  duplicateAiPlaybookRoutine,
  getAiPlaybookRoutineProgressSummaries,
  listAiPlaybookRoutineDiagnostics,
  listEnabledAiPlaybookRoutines,
  mergeAiPlaybookRoutines,
  moveAiPlaybookRoutine,
  parseAiPlaybookRoutineProgress,
  parseAiPlaybookRoutines,
  resetAiPlaybookRoutineProgressForDate,
  serializeAiPlaybookRoutineProgress,
  serializeAiPlaybookRoutines,
  toggleAiPlaybookRoutineArchived,
  toggleAiPlaybookRoutine,
  upsertAiPlaybookRoutine,
  type AiPlaybookRoutine,
  type AiPlaybookRoutineProgressEntry,
  type AiPlaybookRoutineInput,
} from "@/lib/aiPlaybookRoutines";
import {
  AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY,
  filterAiPlaybookRecommendationsByDismissals,
  getNextAiPlaybookRecommendationDismissalExpiry,
  parseAiPlaybookRecommendationDismissals,
  pruneAiPlaybookRecommendationDismissals,
  serializeAiPlaybookRecommendationDismissals,
  snoozeAiPlaybookRecommendation,
  type AiPlaybookRecommendationDismissal,
  type AiPlaybookRecommendationSnoozePreset,
} from "@/lib/aiRecommendationDismissals";
import {
  AI_GOVERNANCE_ACTION_DISMISSALS_KEY,
  filterDashboardAiGovernanceActionQueue,
  listDismissedDashboardAiGovernanceActions,
  parseDashboardAiGovernanceActionDismissals,
} from "@/lib/dashboardAiGovernanceActionDismissals";
import {
  AI_GOVERNANCE_ACTION_COMPLETIONS_KEY,
  filterCompletedDashboardAiGovernanceActionQueue,
  listCompletedDashboardAiGovernanceActions,
  parseDashboardAiGovernanceActionCompletions,
} from "@/lib/dashboardAiGovernanceActionCompletions";
import {
  AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_KEY,
  addAiPlaybookRecommendationFeedback,
  clearAiPlaybookRecommendationFeedbacks,
  getAiPlaybookRecommendationFeedbackLabel,
  parseAiPlaybookRecommendationFeedbacks,
  serializeAiPlaybookRecommendationFeedbacks,
  type AiPlaybookRecommendationFeedback,
  type AiPlaybookRecommendationFeedbackReason,
} from "@/lib/aiRecommendationFeedbacks";
import {
  AI_PLAYBOOK_CUSTOM_RECOMMENDATION_RULES_KEY,
  deleteAiPlaybookCustomRecommendationRule,
  listAiPlaybookCustomRecommendationRuleEvaluations,
  mergeAiPlaybookCustomRecommendationRules,
  parseAiPlaybookCustomRecommendationRules,
  serializeAiPlaybookCustomRecommendationRules,
  toggleAiPlaybookCustomRecommendationRule,
  upsertAiPlaybookCustomRecommendationRule,
  type AiPlaybookCustomRecommendationRule,
  type AiPlaybookCustomRecommendationRuleInput,
} from "@/lib/aiRecommendationCustomRules";
import { buildAiPlaybookRecommendationDiagnostics } from "@/lib/aiRecommendationDiagnostics";
import { buildDashboardAiGovernanceSummary } from "@/lib/dashboardAiGovernance";
import { buildProjectsHubHref } from "@/lib/projectsRoute";
import { parseAiRunReplayPlan, type AiRunReplayPlan } from "@/lib/aiRunReplay";
import {
  AI_RUN_LOG_PRESETS_KEY,
  createAiRunLogPreset,
  findMatchingAiRunLogPreset,
  formatAiRunLogPresetSourceLabel,
  markAiRunLogPresetOpened,
  mergeAiRunLogPresetDuplicateGroups,
  parseAiRunLogPresets,
  removeAiRunLogPreset,
  removeStaleAiRunLogPresets,
  serializeAiRunLogPresets,
  toggleAiRunLogPresetPinned,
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
import { getAiPreviewQueueState } from "@/lib/aiPreviewQueue";
import {
  NOTIFICATION_CENTER_STATE_KEY,
  markNotificationRead,
  parseNotificationCenterState,
  serializeNotificationCenterState,
} from "@/lib/notificationCenter";
import {
  buildAiProviderSetupHint,
  formatAiProviderConnectionTestPlanMarkdown,
  formatAiProviderSetupHintJson,
  formatAiProviderSetupHintMarkdown,
  formatAiProviderTroubleshootingPrompt,
  getAiProviderSetupBlockingMessage,
  summarizeAiProviderValidationChecks,
  validateAiConfigPreflight,
} from "@/lib/aiProviderSetup";
import {
  AI_PROVIDER_ROUTE_SCOPE_OPTIONS,
  AI_PROVIDER_ROUTING_PRESETS,
  buildSuggestedRoutingPreferences,
  type AiProviderRoutingProfile,
  type AiProviderRoutingPreferences,
} from "@/lib/aiProviderRouting";
import {
  applyRoutingPreset,
  assignRoutingScope,
  clearProfileRouting,
  fillUnassignedRouting,
} from "@/lib/aiProviderRoutingMutations";
import {
  buildAiProviderConfigImportImpact,
  buildAiProviderConfigImportPreview,
  formatAiProviderConfigImportError,
  parseAiProviderConfigImportPayload,
  type AiProviderConfigImportImpact,
  type AiProviderConfigImportPreview,
} from "@/lib/aiProviderConfigImport";
import { motion } from "framer-motion";
import {
  Bot,
  Copy,
  Plus,
  Save,
  Sparkles,
  Star,
  TestTube2,
  Trash2,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { useLocation, useSearch } from "wouter";

type AiConfigForm = {
  enabled: boolean;
  providerType: AiProviderType;
  providerLabel: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  anthropicVersion: string;
  extraHeadersJson: string;
  systemPrompt: string;
  temperature: string;
};

type AiConfigProfileView = AiConfig & {
  id: string;
  createdAt: string;
  updatedAt: string;
  hasApiKey: boolean;
  isActive: boolean;
  isFallback: boolean;
  latestTestedAt: string | null;
  latestRunAt: string | null;
  latestRunStatus: AiRunRecord["status"] | null;
  latestError: string | null;
};

const NEW_AI_PROVIDER_PROFILE_ID = "__new__";

type AiAutomationRouteSeed = {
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
  jobStatusScope?: "all" | "pending" | "running" | "completed" | "failed";
  jobSourceScope?: "all" | "project" | "other";
  searchQuery?: string;
};

type AiRouteProtectedDraftFields = Partial<
  Record<keyof AiAssistantDrafts, true>
>;

const AI_ASSISTANT_SCROLL_SECTION_MAP = {
  "ai-automation-operations": "ai-automation-panel",
  "ai-automation-rules": "ai-automation-panel",
  "ai-automation-evaluations": "ai-automation-panel",
  "ai-automation-jobs": "ai-automation-panel",
  "ai-provider-config": "ai-provider-config",
  "ai-learning-plan-center": "ai-learning-plan-center",
} as const;

const QUICK_PROMPTS = [
  "昨天做了 3 个 25 分钟番茄，读了 28 页论文，凌晨 1 点睡，7 点 20 起。",
  "周三晚上 8 点到 10 点安排算法训练，周六上午 9 点到 11 点做深度学习复习。",
  "今天刷了两题，一题图论 AC，一题 DP WA，另外记一下体重 63.2kg。",
] as const;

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

function downloadTextFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function createClientIdempotencyKey(prefix: string) {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}`;
}

const loadAiPreviewCard = () =>
  import("@/components/ai/AiPreviewCard").then(module => ({
    default: module.AiPreviewCard,
  }));

const loadAiRunLogPanel = () =>
  import("@/components/ai/AiRunLogPanel").then(module => ({
    default: module.AiRunLogPanel,
  }));

const loadAiMemoryFilePanels = () =>
  import("@/components/ai/AiMemoryFilePanels").then(module => ({
    default: module.AiMemoryFilePanels,
  }));

const loadAiAlertsWorkflowPanels = () =>
  import("@/components/ai/AiAlertsWorkflowPanels").then(module => ({
    default: module.AiAlertsWorkflowPanels,
  }));

const loadAiReviewPlanningPanels = () =>
  import("@/components/ai/AiReviewPlanningPanels").then(module => ({
    default: module.AiReviewPlanningPanels,
  }));

const loadAiLearningPlanCenter = () =>
  import("@/components/ai/AiLearningPlanCenter").then(module => ({
    default: module.AiLearningPlanCenter,
  }));

const loadAiWorkspacePanel = () =>
  import("@/components/ai/AiWorkspacePanel").then(module => ({
    default: module.AiWorkspacePanel,
  }));

const loadAiAutomationPanel = () =>
  import("@/components/ai/AiAutomationPanel").then(module => ({
    default: module.AiAutomationPanel,
  }));

const loadAiWorkbenchPanel = () =>
  import("@/components/ai/AiWorkbenchPanel").then(module => ({
    default: module.AiWorkbenchPanel,
  }));

const loadAiApprovalInboxPanel = () =>
  import("@/components/ai/AiApprovalInboxPanel").then(module => ({
    default: module.AiApprovalInboxPanel,
  }));

const AiPreviewCard = lazy(loadAiPreviewCard);
const AiRunLogPanel = lazy(loadAiRunLogPanel);
const AiMemoryFilePanels = lazy(loadAiMemoryFilePanels);
const AiAlertsWorkflowPanels = lazy(loadAiAlertsWorkflowPanels);

function buildAppliedOperationHref(
  operation: Pick<AiAppliedOperation, "kind" | "entityId"> | null
) {
  if (!operation) return null;

  switch (operation.kind) {
    case "addContest":
      return buildAlgorithmTrainingHref({ contestId: operation.entityId });
    case "addProblem":
      return buildAlgorithmTrainingHref({ problemId: operation.entityId });
    case "addCustomRecord":
      return buildCustomRecordsHref({ recordId: operation.entityId });
    case "addPomodoroSession":
      return `/pomodoro?sessionId=${operation.entityId}`;
    case "addSleepRecord":
      return `/sleep?sleepId=${operation.entityId}`;
    case "addScheduleBlock":
      return `/schedule?blockId=${operation.entityId}`;
    case "setDailyGoal":
      return buildAlgorithmTrainingHref({ tab: "overview" });
    default:
      return null;
  }
}
const AiReviewPlanningPanels = lazy(loadAiReviewPlanningPanels);
const AiLearningPlanCenter = lazy(loadAiLearningPlanCenter);
const AiWorkspacePanel = lazy(loadAiWorkspacePanel);
const AiAutomationPanel = lazy(loadAiAutomationPanel);
const AiWorkbenchPanel = lazy(loadAiWorkbenchPanel);
const AiApprovalInboxPanel = lazy(loadAiApprovalInboxPanel);

function createDefaultConfigForm(): AiConfigForm {
  return {
    enabled: false,
    providerType: "openai-compatible-chat",
    providerLabel: "Custom",
    baseUrl: "",
    apiKey: "",
    model: "",
    anthropicVersion: "2023-06-01",
    extraHeadersJson: "",
    systemPrompt: "",
    temperature: "0.2",
  };
}

function toConfigForm(config?: Partial<AiConfigForm>): AiConfigForm {
  return {
    ...createDefaultConfigForm(),
    ...config,
  };
}

function getEditableProfileId(editingProfileId: string | null) {
  return editingProfileId && editingProfileId !== NEW_AI_PROVIDER_PROFILE_ID
    ? editingProfileId
    : undefined;
}

function SectionFallback({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <Card className="glass-card border-0">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold">{title}</CardTitle>
      </CardHeader>
      <CardContent className="pb-5">
        <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-6 text-sm text-muted-foreground">
          {description}
        </div>
      </CardContent>
    </Card>
  );
}

function SectionGridFallback({
  items,
}: {
  items: Array<{ title: string; description: string }>;
}) {
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      {items.map(item => (
        <SectionFallback
          key={item.title}
          title={item.title}
          description={item.description}
        />
      ))}
    </div>
  );
}

function SectionStackFallback({
  items,
}: {
  items: Array<{ title: string; description: string }>;
}) {
  return (
    <div className="space-y-6">
      {items.map(item => (
        <SectionFallback
          key={item.title}
          title={item.title}
          description={item.description}
        />
      ))}
    </div>
  );
}

function preloadAiPanels() {
  return Promise.allSettled([
    loadAiReviewPlanningPanels(),
    loadAiLearningPlanCenter(),
    loadAiMemoryFilePanels(),
    loadAiAlertsWorkflowPanels(),
    loadAiPreviewCard(),
    loadAiRunLogPanel(),
    loadAiWorkspacePanel(),
    loadAiAutomationPanel(),
    loadAiWorkbenchPanel(),
    loadAiApprovalInboxPanel(),
  ]);
}

function getAiAssistantScrollTargetId(sectionId: string) {
  return (
    AI_ASSISTANT_SCROLL_SECTION_MAP[
      sectionId as keyof typeof AI_ASSISTANT_SCROLL_SECTION_MAP
    ] ?? sectionId
  );
}

export default function AIAssistant() {
  const [, setLocation] = useLocation();
  const routeSearch = useSearch();
  const { loading, user } = useAuth({ redirectOnUnauthenticated: true });
  const learningObservabilityScopeKey = user ? `user-${user.id}` : null;
  const { registerScrollTarget, scrollToTarget } =
    useScrollTargetRegistry<string>();
  const utils = trpc.useUtils();
  const configQuery = trpc.ai.getConfig.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  });
  const providerProfiles = useMemo(
    () =>
      (configQuery.data?.profiles ?? []).map(
        profile =>
          ({
            ...profile,
            temperature:
              typeof profile.temperature === "number"
                ? profile.temperature
                : 0.2,
          }) satisfies AiConfigProfileView
      ),
    [configQuery.data?.profiles]
  );
  const runsQuery = trpc.ai.listRuns.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  });
  const learningCenterQuery = trpc.ai.getLearningCenter.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  });
  const aiDraftsQuery = trpc.settings.get.useQuery(
    { key: AI_ASSISTANT_DRAFTS_KEY },
    {
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const aiPlaybookFavoritesQuery = trpc.settings.get.useQuery(
    { key: AI_PLAYBOOK_FAVORITES_KEY },
    {
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const aiPlaybookRoutinesQuery = trpc.settings.get.useQuery(
    { key: AI_PLAYBOOK_ROUTINES_KEY },
    {
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const aiPlaybookRoutineProgressQuery = trpc.settings.get.useQuery(
    { key: AI_PLAYBOOK_ROUTINE_PROGRESS_KEY },
    {
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const aiRecommendationDismissalsQuery = trpc.settings.get.useQuery(
    { key: AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY },
    {
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const aiRecommendationFeedbacksQuery = trpc.settings.get.useQuery(
    { key: AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_KEY },
    {
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const aiCustomRecommendationRulesQuery = trpc.settings.get.useQuery(
    { key: AI_PLAYBOOK_CUSTOM_RECOMMENDATION_RULES_KEY },
    {
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const governanceActionDismissalsQuery = trpc.settings.get.useQuery(
    { key: AI_GOVERNANCE_ACTION_DISMISSALS_KEY },
    {
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const governanceActionCompletionsQuery = trpc.settings.get.useQuery(
    { key: AI_GOVERNANCE_ACTION_COMPLETIONS_KEY },
    {
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const aiAssetsQuery = trpc.settings.get.useQuery(
    { key: AI_ASSISTANT_ASSETS_KEY },
    {
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const aiWorkspaceImportProfilesQuery = trpc.settings.get.useQuery(
    { key: AI_WORKSPACE_IMPORT_PROFILES_KEY },
    {
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const aiWorkspaceImportHistoryQuery = trpc.settings.get.useQuery(
    { key: AI_WORKSPACE_IMPORT_HISTORY_KEY },
    {
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const customRecordTemplatesQuery = trpc.settings.get.useQuery(
    { key: CUSTOM_RECORD_TEMPLATES_KEY },
    {
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const aiRunLogPresetsQuery = trpc.settings.get.useQuery(
    { key: AI_RUN_LOG_PRESETS_KEY },
    {
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const aiRunLogPresetRecommendationDismissalsQuery =
    trpc.settings.get.useQuery(
      { key: AI_RUN_LOG_PRESET_RECOMMENDATION_DISMISSALS_KEY },
      {
        retry: false,
        refetchOnWindowFocus: false,
      }
    );
  const automationRulesQuery = trpc.automation.listRules.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: 30_000,
  });
  const automationJobsQuery = trpc.automation.listJobs.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: 30_000,
  });
  const automationDiagnosticsQuery = trpc.automation.getDiagnostics.useQuery(
    undefined,
    {
      retry: false,
      refetchOnWindowFocus: false,
      refetchInterval: 30_000,
    }
  );
  const automationEvaluationsQuery = trpc.automation.listEvaluations.useQuery(
    undefined,
    {
      retry: false,
      refetchOnWindowFocus: false,
      refetchInterval: 30_000,
    }
  );
  const notificationStateQuery = trpc.settings.get.useQuery(
    { key: NOTIFICATION_CENTER_STATE_KEY },
    {
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const files =
    trpc.file.list.useQuery(undefined, {
      retry: false,
      refetchOnWindowFocus: false,
    }).data ?? [];
  const customRecords =
    trpc.customRecord.list.useQuery(undefined, {
      retry: false,
      refetchOnWindowFocus: false,
    }).data ?? [];

  const [form, setForm] = useState<AiConfigForm>(createDefaultConfigForm);
  const [draftText, setDraftText] = useState("");
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const confirmPreviewSuccessModeRef = useRef<"default" | "next-preview">(
    "default"
  );
  const [reviewPeriod, setReviewPeriod] = useState<"week" | "month">("week");
  const [reviewFocus, setReviewFocus] = useState("");
  const [planHorizon, setPlanHorizon] = useState<"day" | "week">("week");
  const [planGoal, setPlanGoal] = useState("");
  const [memoryQuestion, setMemoryQuestion] = useState("");
  const [selectedFileId, setSelectedFileId] = useState<string>("");
  const [filePrompt, setFilePrompt] = useState("");
  const [fileQuestion, setFileQuestion] = useState("");
  const [workflowPeriod, setWorkflowPeriod] = useState<"week" | "month">(
    "week"
  );
  const [workflowHorizon, setWorkflowHorizon] = useState<"day" | "week">(
    "week"
  );
  const [workflowObjective, setWorkflowObjective] = useState("");
  const [streamingReviewText, setStreamingReviewText] = useState("");
  const [streamingMemoryText, setStreamingMemoryText] = useState("");
  const [streamingFileText, setStreamingFileText] = useState("");
  const [streamingFileQuestionText, setStreamingFileQuestionText] =
    useState("");
  const [streamingAlertsText, setStreamingAlertsText] = useState("");
  const [streamingReview, setStreamingReview] = useState(false);
  const [streamingMemory, setStreamingMemory] = useState(false);
  const [streamingFile, setStreamingFile] = useState(false);
  const [streamingFileQuestion, setStreamingFileQuestion] = useState(false);
  const [streamingAlerts, setStreamingAlerts] = useState(false);
  const [importConfigDialogOpen, setImportConfigDialogOpen] = useState(false);
  const [importConfigJson, setImportConfigJson] = useState("");
  const [importConfigMode, setImportConfigMode] =
    useState<AiProviderConfigImportMode>("replace");
  const [importConfigPreview, setImportConfigPreview] =
    useState<AiProviderConfigImportPreview | null>(null);
  const [importConfigImpact, setImportConfigImpact] =
    useState<AiProviderConfigImportImpact | null>(null);
  const [importConfigError, setImportConfigError] = useState<string | null>(
    null
  );
  const [routingPreferences, setRoutingPreferences] =
    useState<AiProviderRoutingPreferences>({
      configTest: null,
      preview: null,
      records: null,
      analysis: null,
      review: null,
      planning: null,
      memory: null,
      alerts: null,
      workflow: null,
    });
  const unassignedRoutingScopes = useMemo(
    () =>
      AI_PROVIDER_ROUTE_SCOPE_OPTIONS.filter(
        option => !routingPreferences[option.scope]
      ),
    [routingPreferences]
  );
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [selectedFallbackProfileIds, setSelectedFallbackProfileIds] = useState<
    string[]
  >([]);
  const [workspaceAssets, setWorkspaceAssets] = useState<AiWorkspaceAssets>(
    getDefaultAiWorkspaceAssets
  );
  const [locallyCapturedStructuredRunIds, setLocallyCapturedStructuredRunIds] =
    useState<Set<string>>(() => new Set());
  const [workspaceImportProfiles, setWorkspaceImportProfiles] = useState<
    AiWorkspaceImportProfile[]
  >([]);
  const [workspaceImportHistory, setWorkspaceImportHistory] = useState<
    AiWorkspaceImportHistoryItem[]
  >([]);
  const [memoryReviewTargetCardId, setMemoryReviewTargetCardId] = useState<
    string | null
  >(null);
  const [automationEditorSeed, setAutomationEditorSeed] = useState<{
    key: string;
    rule: AutomationRule;
  } | null>(null);
  const [automationRouteSeed, setAutomationRouteSeed] =
    useState<AiAutomationRouteSeed | null>(null);
  const [learningPlanRouteSeed, setLearningPlanRouteSeed] =
    useState<LearningObservabilityRouteSeed | null>(null);
  const [persistedLearningPlanRouteSeed, setPersistedLearningPlanRouteSeed] =
    useState<LearningObservabilityRouteSeed | null>(null);
  const [hasHydratedDrafts, setHasHydratedDrafts] = useState(false);
  const [aiPlaybookFavoriteIds, setAiPlaybookFavoriteIds] = useState<string[]>(
    []
  );
  const [hasHydratedPlaybookFavorites, setHasHydratedPlaybookFavorites] =
    useState(false);
  const [aiPlaybookRoutines, setAiPlaybookRoutines] = useState<
    AiPlaybookRoutine[]
  >([]);
  const [hasHydratedPlaybookRoutines, setHasHydratedPlaybookRoutines] =
    useState(false);
  const [aiPlaybookRoutineProgress, setAiPlaybookRoutineProgress] = useState<
    AiPlaybookRoutineProgressEntry[]
  >([]);
  const [
    hasHydratedPlaybookRoutineProgress,
    setHasHydratedPlaybookRoutineProgress,
  ] = useState(false);
  const [aiRecommendationDismissals, setAiRecommendationDismissals] = useState<
    AiPlaybookRecommendationDismissal[]
  >([]);
  const [
    hasHydratedRecommendationDismissals,
    setHasHydratedRecommendationDismissals,
  ] = useState(false);
  const [aiRecommendationFeedbacks, setAiRecommendationFeedbacks] = useState<
    AiPlaybookRecommendationFeedback[]
  >([]);
  const [
    hasHydratedRecommendationFeedbacks,
    setHasHydratedRecommendationFeedbacks,
  ] = useState(false);
  const [aiCustomRecommendationRules, setAiCustomRecommendationRules] =
    useState<AiPlaybookCustomRecommendationRule[]>([]);
  const [
    hasHydratedCustomRecommendationRules,
    setHasHydratedCustomRecommendationRules,
  ] = useState(false);
  const [hasHydratedAssets, setHasHydratedAssets] = useState(false);
  const [hasHydratedImportProfiles, setHasHydratedImportProfiles] =
    useState(false);
  const [hasHydratedImportHistory, setHasHydratedImportHistory] =
    useState(false);

  useEffect(() => {
    setPersistedLearningPlanRouteSeed(
      readPersistedLearningObservabilityRouteSeed(learningObservabilityScopeKey)
    );
  }, [learningObservabilityScopeKey]);

  const routeIntent = useMemo(
    () => parseAiAssistantRoute(routeSearch),
    [routeSearch]
  );
  const routeProtectedDraftFieldsRef = useRef<AiRouteProtectedDraftFields>({});
  const pendingRouteAutoRunRef = useRef<{
    key: string;
    timeoutId: number;
  } | null>(null);
  const recommendationDismissalsRollbackRef = useRef<{
    previousDismissals: AiPlaybookRecommendationDismissal[];
    previousSerialized: string;
    pendingSerialized: string;
  } | null>(null);
  const recommendationFeedbacksRollbackRef = useRef<{
    previousFeedbacks: AiPlaybookRecommendationFeedback[];
    previousSerialized: string;
    pendingSerialized: string;
  } | null>(null);
  const customRecommendationRulesRollbackRef = useRef<{
    previousRules: AiPlaybookCustomRecommendationRule[];
    previousSerialized: string;
    pendingSerialized: string;
  } | null>(null);
  const aiPlaybookRoutinesRollbackRef = useRef<{
    previousRoutines: AiPlaybookRoutine[];
    previousSerialized: string;
    pendingSerialized: string;
  } | null>(null);
  const aiPlaybookRoutineProgressRollbackRef = useRef<{
    previousProgress: AiPlaybookRoutineProgressEntry[];
    previousSerialized: string;
    pendingSerialized: string;
  } | null>(null);
  const runLogPresetsRollbackRef = useRef<{
    previousSerialized: string | null | undefined;
    pendingSerialized: string;
  } | null>(null);
  const runLogPresetRecommendationDismissalsRollbackRef = useRef<{
    previousSerialized: string | null | undefined;
    pendingSerialized: string;
  } | null>(null);

  useEffect(() => {
    if (!configQuery.data) return;
    const profiles = Array.isArray(configQuery.data.profiles)
      ? configQuery.data.profiles
      : [];
    const activeProfileId =
      configQuery.data.activeProfileId ??
      profiles.find(profile => profile.isActive)?.id ??
      null;
    const editingProfile =
      (editingProfileId && editingProfileId !== NEW_AI_PROVIDER_PROFILE_ID
        ? profiles.find(profile => profile.id === editingProfileId)
        : null) ??
      (activeProfileId
        ? profiles.find(profile => profile.id === activeProfileId)
        : null);

    setSelectedFallbackProfileIds(
      Array.isArray(configQuery.data.fallbackProfileIds)
        ? configQuery.data.fallbackProfileIds
        : profiles
            .filter(profile => profile.isFallback)
            .map(profile => profile.id)
    );
    setRoutingPreferences(prev => ({
      ...prev,
      ...(configQuery.data.routingPreferences ?? {}),
    }));
    setEditingProfileId(current =>
      current === NEW_AI_PROVIDER_PROFILE_ID
        ? current
        : (editingProfile?.id ?? activeProfileId)
    );
    setForm(
      toConfigForm({
        ...(editingProfile ?? configQuery.data.config),
        apiKey: "",
        temperature: String(
          (editingProfile ?? configQuery.data.config).temperature ?? 0.2
        ),
      })
    );
  }, [configQuery.data, editingProfileId]);

  useEffect(() => {
    if (!aiDraftsQuery.isSuccess || hasHydratedDrafts) return;
    const drafts = parseAiAssistantDrafts(aiDraftsQuery.data);
    const protectedFields = routeProtectedDraftFieldsRef.current;
    if (!protectedFields.draftText) setDraftText(drafts.draftText);
    if (!protectedFields.reviewPeriod) setReviewPeriod(drafts.reviewPeriod);
    if (!protectedFields.reviewFocus) setReviewFocus(drafts.reviewFocus);
    if (!protectedFields.planHorizon) setPlanHorizon(drafts.planHorizon);
    if (!protectedFields.planGoal) setPlanGoal(drafts.planGoal);
    if (!protectedFields.memoryQuestion) {
      setMemoryQuestion(drafts.memoryQuestion);
    }
    if (!protectedFields.selectedFileId) {
      setSelectedFileId(drafts.selectedFileId);
    }
    if (!protectedFields.filePrompt) setFilePrompt(drafts.filePrompt);
    if (!protectedFields.fileQuestion) setFileQuestion(drafts.fileQuestion);
    if (!protectedFields.workflowPeriod) {
      setWorkflowPeriod(drafts.workflowPeriod);
    }
    if (!protectedFields.workflowHorizon) {
      setWorkflowHorizon(drafts.workflowHorizon);
    }
    if (!protectedFields.workflowObjective) {
      setWorkflowObjective(drafts.workflowObjective);
    }
    setHasHydratedDrafts(true);
  }, [aiDraftsQuery.data, aiDraftsQuery.isSuccess, hasHydratedDrafts]);

  useEffect(() => {
    if (
      !aiWorkspaceImportProfilesQuery.isSuccess ||
      hasHydratedImportProfiles
    ) {
      return;
    }

    setWorkspaceImportProfiles(
      parseAiWorkspaceImportProfiles(aiWorkspaceImportProfilesQuery.data)
    );
    setHasHydratedImportProfiles(true);
  }, [
    aiWorkspaceImportProfilesQuery.data,
    aiWorkspaceImportProfilesQuery.isSuccess,
    hasHydratedImportProfiles,
  ]);

  useEffect(() => {
    if (!aiWorkspaceImportHistoryQuery.isSuccess || hasHydratedImportHistory) {
      return;
    }

    setWorkspaceImportHistory(
      parseAiWorkspaceImportHistory(aiWorkspaceImportHistoryQuery.data)
    );
    setHasHydratedImportHistory(true);
  }, [
    aiWorkspaceImportHistoryQuery.data,
    aiWorkspaceImportHistoryQuery.isSuccess,
    hasHydratedImportHistory,
  ]);

  useEffect(() => {
    if (!aiAssetsQuery.isSuccess || hasHydratedAssets) return;
    setWorkspaceAssets(parseAiWorkspaceAssets(aiAssetsQuery.data));
    setHasHydratedAssets(true);
  }, [aiAssetsQuery.data, aiAssetsQuery.isSuccess, hasHydratedAssets]);

  useEffect(() => {
    return () => {
      if (pendingRouteAutoRunRef.current) {
        window.clearTimeout(pendingRouteAutoRunRef.current.timeoutId);
        pendingRouteAutoRunRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const hasRouteParams = routeSearch.trim().length > 0;
    const shouldAutoRunRoute = routeIntent.autoRun && routeIntent.action;

    if (
      pendingRouteAutoRunRef.current &&
      pendingRouteAutoRunRef.current.key !== routeSearch
    ) {
      window.clearTimeout(pendingRouteAutoRunRef.current.timeoutId);
      pendingRouteAutoRunRef.current = null;
    }

    if (hasRouteParams) {
      routeProtectedDraftFieldsRef.current = {
        ...routeProtectedDraftFieldsRef.current,
        selectedFileId: true,
        filePrompt: true,
        fileQuestion: true,
        ...(routeIntent.draftText ? { draftText: true } : {}),
        ...(routeIntent.reviewPeriod ? { reviewPeriod: true } : {}),
        ...(routeIntent.reviewFocus ? { reviewFocus: true } : {}),
        ...(routeIntent.planHorizon ? { planHorizon: true } : {}),
        ...(routeIntent.planGoal ? { planGoal: true } : {}),
        ...(routeIntent.memoryQuestion ? { memoryQuestion: true } : {}),
        ...(routeIntent.workflowPeriod ? { workflowPeriod: true } : {}),
        ...(routeIntent.workflowHorizon ? { workflowHorizon: true } : {}),
        ...(routeIntent.workflowObjective ? { workflowObjective: true } : {}),
      };
      setSelectedFileId(routeIntent.fileId ?? "");
      setActiveRunId(routeIntent.runId);
      setFilePrompt(routeIntent.filePrompt);
      setFileQuestion(routeIntent.fileQuestion);
    }
    if (routeIntent.draftText) {
      setDraftText(routeIntent.draftText);
    }
    if (routeIntent.reviewPeriod) {
      setReviewPeriod(routeIntent.reviewPeriod);
    }
    if (routeIntent.reviewFocus) {
      setReviewFocus(routeIntent.reviewFocus);
    }
    if (routeIntent.planHorizon) {
      setPlanHorizon(routeIntent.planHorizon);
    }
    if (routeIntent.planGoal) {
      setPlanGoal(routeIntent.planGoal);
    }
    if (routeIntent.memoryQuestion) {
      setMemoryQuestion(routeIntent.memoryQuestion);
    }
    if (routeIntent.workflowPeriod) {
      setWorkflowPeriod(routeIntent.workflowPeriod);
    }
    if (routeIntent.workflowHorizon) {
      setWorkflowHorizon(routeIntent.workflowHorizon);
    }
    if (routeIntent.workflowObjective) {
      setWorkflowObjective(routeIntent.workflowObjective);
    }
    if (routeIntent.automationStarter) {
      const starterRule = applyAutomationRouteOverrides(
        createStarterAutomationRule(routeIntent.automationStarter),
        {
          label: routeIntent.automationLabel,
          reviewPeriod: routeIntent.reviewPeriod ?? undefined,
          focus: routeIntent.reviewFocus,
          planHorizon: routeIntent.planHorizon ?? undefined,
          planGoal: routeIntent.planGoal,
          workflowPeriod: routeIntent.workflowPeriod ?? undefined,
          workflowHorizon: routeIntent.workflowHorizon ?? undefined,
          workflowObjective: routeIntent.workflowObjective,
        }
      );
      const inferredProjectSourceRuleKind =
        routeIntent.automationStarter === "planning"
          ? "planning"
          : routeIntent.automationStarter === "workflow"
            ? "workflow"
            : null;
      const canSeedProjectSource =
        routeIntent.automationSourceKind === "project" &&
        routeIntent.automationSourceRecordId != null &&
        inferredProjectSourceRuleKind != null &&
        (routeIntent.automationSourceRuleKind == null ||
          routeIntent.automationSourceRuleKind ===
            inferredProjectSourceRuleKind);
      const seededRule = canSeedProjectSource
        ? {
            ...starterRule,
            sourceKind: "project" as const,
            sourceRecordId: routeIntent.automationSourceRecordId!,
            sourceRuleKind:
              routeIntent.automationSourceRuleKind ??
              inferredProjectSourceRuleKind,
          }
        : starterRule;
      setAutomationEditorSeed({
        key: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        rule: seededRule,
      });
    } else if (hasRouteParams) {
      setAutomationEditorSeed(null);
    }

    const hasAutomationProjectFilter =
      routeIntent.automationSourceKind === "project" &&
      routeIntent.automationSourceRecordId != null;
    const hasAutomationDrilldownFilters = Boolean(
      routeIntent.automationRuleId ||
        routeIntent.automationRuleView ||
        routeIntent.automationJobId ||
        routeIntent.automationEvaluationId ||
        hasAutomationProjectFilter ||
        routeIntent.automationEvaluationScope ||
        routeIntent.automationJobStatus ||
        routeIntent.automationJobSource ||
        routeIntent.automationSearch
    );

    if (hasAutomationDrilldownFilters) {
      const automationSectionId =
        routeIntent.sectionId === "ai-automation-panel" ||
        routeIntent.sectionId === "ai-automation-operations" ||
        routeIntent.sectionId === "ai-automation-rules" ||
        routeIntent.sectionId === "ai-automation-evaluations" ||
        routeIntent.sectionId === "ai-automation-jobs"
          ? routeIntent.sectionId
          : undefined;
      setAutomationRouteSeed({
        key: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        sectionId: automationSectionId,
        ruleView: routeIntent.automationRuleView ?? undefined,
        ruleId: routeIntent.automationRuleId ?? undefined,
        jobId: routeIntent.automationJobId ?? undefined,
        evaluationId: routeIntent.automationEvaluationId ?? undefined,
        runId: routeIntent.runId ?? undefined,
        sourceRecordId: routeIntent.automationSourceRecordId ?? undefined,
        sourceRuleKind: routeIntent.automationSourceRuleKind ?? undefined,
        evaluationScope: routeIntent.automationEvaluationScope ?? undefined,
        jobStatusScope: routeIntent.automationJobStatus ?? undefined,
        jobSourceScope: routeIntent.automationJobSource ?? undefined,
        searchQuery: routeIntent.automationSearch || undefined,
      });
    } else if (hasRouteParams) {
      setAutomationRouteSeed(null);
    }

    const hasLearningRouteFilters = Boolean(
      routeIntent.learningView ||
        routeIntent.learningPlanStepId ||
        routeIntent.learningEvidenceStatusFilter ||
        routeIntent.learningDraftId ||
        routeIntent.learningGovernanceActionId ||
        routeIntent.learningAuditEventId ||
        routeIntent.learningAgentEnvelopeId ||
        routeIntent.learningReceiptKey ||
        routeIntent.learningObservabilitySearch ||
        routeIntent.learningDraftStateFilter ||
        routeIntent.learningGovernanceStatusFilter ||
        routeIntent.learningAuditEventFilter ||
        routeIntent.learningAgentStatusFilter ||
        routeIntent.learningReceiptActionFilter
    );

    if (hasLearningRouteFilters) {
      const nextLearningRouteSeed: LearningObservabilityRouteSeed = {
        key: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        view: routeIntent.learningView ?? undefined,
        planStepId: routeIntent.learningPlanStepId ?? undefined,
        evidenceStatusFilter:
          routeIntent.learningEvidenceStatusFilter &&
          routeIntent.learningEvidenceStatusFilter !== "all"
            ? routeIntent.learningEvidenceStatusFilter
            : undefined,
        draftId: routeIntent.learningDraftId ?? undefined,
        governanceActionId: routeIntent.learningGovernanceActionId ?? undefined,
        auditEventId: routeIntent.learningAuditEventId ?? undefined,
        agentEnvelopeId: routeIntent.learningAgentEnvelopeId ?? undefined,
        receiptKey: routeIntent.learningReceiptKey ?? undefined,
        observabilitySearch:
          routeIntent.learningObservabilitySearch || undefined,
        draftStateFilter: routeIntent.learningDraftStateFilter || undefined,
        governanceStatusFilter:
          routeIntent.learningGovernanceStatusFilter || undefined,
        auditEventFilter: routeIntent.learningAuditEventFilter || undefined,
        agentStatusFilter: routeIntent.learningAgentStatusFilter || undefined,
        receiptActionFilter:
          routeIntent.learningReceiptActionFilter || undefined,
      };
      setLearningPlanRouteSeed(
        hasMeaningfulLearningObservabilityRouteSeed(nextLearningRouteSeed)
          ? nextLearningRouteSeed
          : null
      );
    } else if (hasRouteParams) {
      setLearningPlanRouteSeed(null);
    }

    if (routeIntent.consumed && !shouldAutoRunRoute) {
      setLocation("/ai", { replace: true });
    }

    const sectionId =
      routeIntent.sectionId ??
      (routeIntent.automationStarter
        ? "ai-automation-panel"
        : hasAutomationDrilldownFilters
          ? "ai-automation-panel"
          : hasLearningRouteFilters
            ? "ai-learning-plan-center"
            : routeIntent.action
              ? getAiAssistantRouteActionSection(routeIntent.action)
              : null);
    if (sectionId) {
      window.setTimeout(() => {
        scrollToSection(sectionId, {
          remainingAttempts: 8,
          retryMs: 80,
        });
      }, 120);
    }

    if (shouldAutoRunRoute) {
      if (pendingRouteAutoRunRef.current) {
        window.clearTimeout(pendingRouteAutoRunRef.current.timeoutId);
      }

      const routeAutoRunKey = routeSearch;
      const timeoutId = window.setTimeout(() => {
        if (pendingRouteAutoRunRef.current?.key !== routeAutoRunKey) return;
        pendingRouteAutoRunRef.current = null;
        if (routeIntent.consumed) {
          setLocation("/ai", { replace: true });
        }
        void executeRouteIntent(routeIntent);
      }, 80);
      pendingRouteAutoRunRef.current = {
        key: routeAutoRunKey,
        timeoutId,
      };
    }
  }, [routeSearch]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    let isPreloaded = false;
    const triggerPreload = () => {
      if (isPreloaded) return;
      isPreloaded = true;
      void preloadAiPanels();
    };

    const listenerOptions: AddEventListenerOptions = {
      once: true,
      passive: true,
    };

    window.addEventListener("pointerdown", triggerPreload, listenerOptions);
    window.addEventListener("touchstart", triggerPreload, listenerOptions);
    window.addEventListener("scroll", triggerPreload, listenerOptions);
    window.addEventListener("keydown", triggerPreload, { once: true });
    window.addEventListener("focusin", triggerPreload, { once: true });

    const timeoutId = window.setTimeout(triggerPreload, 1800);

    return () => {
      window.clearTimeout(timeoutId);
      window.removeEventListener("pointerdown", triggerPreload);
      window.removeEventListener("touchstart", triggerPreload);
      window.removeEventListener("scroll", triggerPreload);
      window.removeEventListener("keydown", triggerPreload);
      window.removeEventListener("focusin", triggerPreload);
    };
  }, []);

  const invalidateProductData = async () => {
    await Promise.all([
      utils.contest.list.invalidate(),
      utils.problem.list.invalidate(),
      utils.customRecord.list.invalidate(),
      utils.pomodoro.list.invalidate(),
      utils.sleep.list.invalidate(),
      utils.schedule.list.invalidate(),
      utils.dailyGoal.list.invalidate(),
      utils.ai.listRuns.invalidate(),
      utils.ai.getConfig.invalidate(),
    ]);
  };

  const saveConfigMutation = trpc.ai.setConfig.useMutation({
    onSuccess: async (result, variables) => {
      await utils.ai.getConfig.invalidate();
      const revealsSavedProfile =
        (variables?.action === "upsert" ||
          variables?.action === "clone-profile" ||
          variables?.action === "set-primary") &&
        Boolean(result.activeProfileId);
      if (
        variables?.action === "upsert" ||
        variables?.action === "clone-profile" ||
        variables?.action === "set-primary"
      ) {
        setEditingProfileId(result.activeProfileId ?? null);
      }
      setForm(prev => ({ ...prev, apiKey: "" }));
      toast.success(
        revealsSavedProfile ? "AI 配置已保存，已定位到当前档案" : "AI 配置已保存"
      );
    },
    onError: error => toast.error(error.message),
  });
  const exportConfigPackageMutation = trpc.ai.exportConfigPackage.useMutation({
    onError: error => toast.error(error.message),
  });
  const importConfigPackageMutation = trpc.ai.importConfigPackage.useMutation({
    onSuccess: async result => {
      await utils.ai.getConfig.invalidate();
      setEditingProfileId(result.activeProfileId ?? null);
      toast.success(
        result.activeProfileId
          ? "AI Provider 配置已导入，已定位到当前档案"
          : "AI Provider 配置已导入"
      );
    },
    onError: error => toast.error(error.message),
  });

  const testConnectionMutation = trpc.ai.testConnection.useMutation({
    onSuccess: async result => {
      await utils.ai.listRuns.invalidate();
      if (result.run?.id) {
        setActiveRunId(result.run.id);
        scrollToSection("ai-run-log", {
          remainingAttempts: 6,
          retryMs: 80,
        });
      }
      if (result.ok) {
        toast.success("连接测试成功，正在打开运行日志");
      } else {
        toast.error(`${result.message}，正在打开运行日志`);
      }
    },
    onError: error => toast.error(error.message),
  });

  const revealPendingPreview = useCallback(
    (runId: string, successMessage: string) => {
      setActiveRunId(runId);
      scrollToSection("ai-pending-preview");
      toast.success(`${successMessage}，正在打开草稿`);
    },
    [scrollToSection]
  );

  const revealRunLogResult = useCallback(
    (runId: string, successMessage: string) => {
      setActiveRunId(runId);
      scrollToSection("ai-run-log");
      toast.success(`${successMessage}，正在打开运行日志`);
    },
    [scrollToSection]
  );

  const previewMutation = trpc.ai.previewInbox.useMutation({
    onSuccess: async run => {
      await utils.ai.listRuns.invalidate();
      revealPendingPreview(run.id, "已生成 AI 草稿");
    },
    onError: error => toast.error(error.message),
  });
  const previewFileMutation = trpc.ai.previewFileRecords.useMutation({
    onSuccess: async run => {
      await utils.ai.listRuns.invalidate();
      revealPendingPreview(run.id, "已从文件生成记录草稿");
    },
    onError: error => toast.error(error.message),
  });
  const fileWorkflowMutation = trpc.ai.runFileWorkflow.useMutation({
    onSuccess: async run => {
      await utils.ai.listRuns.invalidate();
      revealPendingPreview(run.id, "文件工作流草稿已生成");
    },
    onError: error => toast.error(error.message),
  });
  const planningMutation = trpc.ai.generatePlan.useMutation({
    onSuccess: async run => {
      await utils.ai.listRuns.invalidate();
      revealPendingPreview(run.id, "AI 计划草稿已生成");
    },
    onError: error => toast.error(error.message),
  });
  const workflowMutation = trpc.ai.runWorkflow.useMutation({
    onSuccess: async run => {
      await utils.ai.listRuns.invalidate();
      revealPendingPreview(run.id, "Agent workflow 草稿已生成");
    },
    onError: error => toast.error(error.message),
  });
  const approveLearningPlanDraftMutation =
    trpc.ai.approveLearningPlanDraft.useMutation({
      onSuccess: async result => {
        await utils.ai.getLearningCenter.invalidate();
        focusLearningObservability({
          view: "governance",
          draftId: result.draft.id,
          governanceActionId: result.governanceAction.id,
        });
        toast.success("学习计划草稿已审批，正在打开治理结果");
      },
      onError: error => toast.error(error.message),
    });
  const activateLearningPlanDraftMutation =
    trpc.ai.activateLearningPlanDraft.useMutation({
      onSuccess: async result => {
        await Promise.all([
          utils.ai.getLearningCenter.invalidate(),
          utils.automation.listRules.invalidate(),
        ]);
        focusLearningObservability({
          view: "governance",
          draftId: result.draft.id,
          governanceActionId: result.governanceAction.id,
        });
        toast.success("学习计划已执行，正在打开治理结果");
      },
      onError: error => toast.error(error.message),
    });
  const resolveLearningGovernanceActionMutation =
    trpc.ai.resolveLearningGovernanceAction.useMutation({
      onSuccess: async result => {
        await utils.ai.getLearningCenter.invalidate();
        focusLearningObservability({
          view: "governance",
          governanceActionId: result.governanceAction.id,
        });
        toast.success("治理动作已更新，正在打开治理结果");
      },
      onError: error => toast.error(error.message),
    });
  const applyLearningAutomationRecommendationMutation =
    trpc.ai.applyLearningAutomationRecommendation.useMutation({
      onSuccess: async result => {
        await Promise.all([
          utils.ai.getLearningCenter.invalidate(),
          utils.automation.listRules.invalidate(),
        ]);
        focusAutomationRule(result.automationRuleId);
        toast.success("自动化推荐已应用，正在打开规则");
      },
      onError: error => toast.error(error.message),
    });
  const undoLearningAutomationRecommendationMutation =
    trpc.ai.undoLearningAutomationRecommendation.useMutation({
      onSuccess: async () => {
        await Promise.all([
          utils.ai.getLearningCenter.invalidate(),
          utils.automation.listRules.invalidate(),
        ]);
        toast.success("自动化推荐已撤销");
      },
      onError: error => toast.error(error.message),
    });
  const saveDraftsSettingMutation = trpc.settings.set.useMutation({
    onError: error => toast.error(error.message),
  });
  const saveAssetsSettingMutation = trpc.settings.set.useMutation({
    onError: error => toast.error(error.message),
  });
  const saveRunLogPresetsSettingMutation = trpc.settings.set.useMutation({
    onError: (error, variables) => {
      const rollback = runLogPresetsRollbackRef.current;
      if (
        rollback &&
        variables?.key === AI_RUN_LOG_PRESETS_KEY &&
        variables.value === rollback.pendingSerialized
      ) {
        utils.settings.get.setData(
          { key: AI_RUN_LOG_PRESETS_KEY },
          rollback.previousSerialized ?? null
        );
        runLogPresetsRollbackRef.current = null;
        toast.error(`运行日志预设保存失败：${error.message}`);
      }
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
      onError: (error, variables) => {
        const rollback =
          runLogPresetRecommendationDismissalsRollbackRef.current;
        if (
          rollback &&
          variables?.key === AI_RUN_LOG_PRESET_RECOMMENDATION_DISMISSALS_KEY &&
          variables.value === rollback.pendingSerialized
        ) {
          utils.settings.get.setData(
            { key: AI_RUN_LOG_PRESET_RECOMMENDATION_DISMISSALS_KEY },
            rollback.previousSerialized ?? null
          );
          runLogPresetRecommendationDismissalsRollbackRef.current = null;
          toast.error(`运行日志预设推荐关闭失败：${error.message}`);
        }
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
  const savePlaybookFavoritesSettingMutation = trpc.settings.set.useMutation({
    onError: error => toast.error(error.message),
  });
  const savePlaybookRoutinesSettingMutation = trpc.settings.set.useMutation({
    onError: (error, variables) => {
      const rollback = aiPlaybookRoutinesRollbackRef.current;
      if (
        rollback &&
        variables?.key === AI_PLAYBOOK_ROUTINES_KEY &&
        variables.value === rollback.pendingSerialized
      ) {
        setAiPlaybookRoutines(rollback.previousRoutines);
        utils.settings.get.setData(
          { key: AI_PLAYBOOK_ROUTINES_KEY },
          rollback.previousSerialized
        );
        aiPlaybookRoutinesRollbackRef.current = null;
        toast.error(`AI 例程保存失败：${error.message}`);
      }
    },
    onSuccess: (_result, variables) => {
      const rollback = aiPlaybookRoutinesRollbackRef.current;
      if (
        rollback &&
        variables?.key === AI_PLAYBOOK_ROUTINES_KEY &&
        variables.value === rollback.pendingSerialized
      ) {
        aiPlaybookRoutinesRollbackRef.current = null;
      }
    },
  });
  const savePlaybookRoutineProgressSettingMutation =
    trpc.settings.set.useMutation({
      onError: (error, variables) => {
        const rollback = aiPlaybookRoutineProgressRollbackRef.current;
        if (
          rollback &&
          variables?.key === AI_PLAYBOOK_ROUTINE_PROGRESS_KEY &&
          variables.value === rollback.pendingSerialized
        ) {
          setAiPlaybookRoutineProgress(rollback.previousProgress);
          utils.settings.get.setData(
            { key: AI_PLAYBOOK_ROUTINE_PROGRESS_KEY },
            rollback.previousSerialized
          );
          aiPlaybookRoutineProgressRollbackRef.current = null;
          toast.error(`AI 例程进度保存失败：${error.message}`);
        }
      },
      onSuccess: (_result, variables) => {
        const rollback = aiPlaybookRoutineProgressRollbackRef.current;
        if (
          rollback &&
          variables?.key === AI_PLAYBOOK_ROUTINE_PROGRESS_KEY &&
          variables.value === rollback.pendingSerialized
        ) {
          aiPlaybookRoutineProgressRollbackRef.current = null;
        }
      },
    });
  const saveRecommendationDismissalsSettingMutation =
    trpc.settings.set.useMutation({
      onError: (error, variables) => {
        const rollback = recommendationDismissalsRollbackRef.current;
        if (
          rollback &&
          variables?.key === AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY &&
          variables.value === rollback.pendingSerialized
        ) {
          setAiRecommendationDismissals(rollback.previousDismissals);
          utils.settings.get.setData(
            { key: AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY },
            rollback.previousSerialized
          );
          recommendationDismissalsRollbackRef.current = null;
          toast.error(`AI 推荐隐藏保存失败：${error.message}`);
        }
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
  const saveRecommendationFeedbacksSettingMutation =
    trpc.settings.set.useMutation({
      onError: (error, variables) => {
        const rollback = recommendationFeedbacksRollbackRef.current;
        if (
          rollback &&
          variables?.key === AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_KEY &&
          variables.value === rollback.pendingSerialized
        ) {
          setAiRecommendationFeedbacks(rollback.previousFeedbacks);
          utils.settings.get.setData(
            { key: AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_KEY },
            rollback.previousSerialized
          );
          recommendationFeedbacksRollbackRef.current = null;
          toast.error(`AI 推荐反馈保存失败：${error.message}`);
        }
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
  const saveCustomRecommendationRulesSettingMutation =
    trpc.settings.set.useMutation({
      onError: (error, variables) => {
        const rollback = customRecommendationRulesRollbackRef.current;
        if (
          rollback &&
          variables?.key === AI_PLAYBOOK_CUSTOM_RECOMMENDATION_RULES_KEY &&
          variables.value === rollback.pendingSerialized
        ) {
          setAiCustomRecommendationRules(rollback.previousRules);
          utils.settings.get.setData(
            { key: AI_PLAYBOOK_CUSTOM_RECOMMENDATION_RULES_KEY },
            rollback.previousSerialized
          );
          customRecommendationRulesRollbackRef.current = null;
          toast.error(`自定义推荐规则保存失败：${error.message}`);
        }
      },
      onSuccess: (_result, variables) => {
        const rollback = customRecommendationRulesRollbackRef.current;
        if (
          rollback &&
          variables?.key === AI_PLAYBOOK_CUSTOM_RECOMMENDATION_RULES_KEY &&
          variables.value === rollback.pendingSerialized
        ) {
          customRecommendationRulesRollbackRef.current = null;
        }
      },
    });
  const saveNotificationStateMutation = trpc.settings.set.useMutation();
  const saveAutomationRulesMutation = trpc.automation.saveRules.useMutation({
    onSuccess: async () => {
      await utils.automation.listRules.invalidate();
      toast.success("自动化规则已保存");
    },
    onError: error => toast.error(error.message),
  });
  const runAutomationRuleNowMutation = trpc.automation.runRuleNow.useMutation({
    onSuccess: async job => {
      await Promise.all([
        utils.automation.listJobs.invalidate(),
        utils.automation.listEvaluations.invalidate(),
        utils.automation.listRules.invalidate(),
        utils.automation.getDiagnostics.invalidate(),
        utils.ai.listRuns.invalidate(),
      ]);
      const latestAssets = await aiAssetsQuery.refetch();
      setWorkspaceAssets(parseAiWorkspaceAssets(latestAssets.data));
      toast.success(
        job?.id
          ? "自动化任务已加入执行队列，正在打开任务"
          : "自动化任务已加入执行队列"
      );
    },
    onError: error => toast.error(error.message),
  });
  const tickAutomationMutation = trpc.automation.tickNow.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.automation.listJobs.invalidate(),
        utils.automation.listEvaluations.invalidate(),
        utils.automation.listRules.invalidate(),
        utils.automation.getDiagnostics.invalidate(),
        utils.ai.listRuns.invalidate(),
      ]);
      const latestAssets = await aiAssetsQuery.refetch();
      setWorkspaceAssets(parseAiWorkspaceAssets(latestAssets.data));
      toast.success("已完成一次自动化扫描");
    },
    onError: error => toast.error(error.message),
  });
  const saveRunMutation = trpc.ai.saveRunAsRecord.useMutation({
    onSuccess: async () => {
      await utils.customRecord.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const batchSaveRunsMutation = trpc.ai.saveRunsAsRecordsBatch.useMutation({
    onSuccess: async result => {
      await utils.customRecord.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const saveArtifactMutation = trpc.customRecord.add.useMutation({
    onSuccess: async () => {
      await utils.customRecord.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const saveArtifactFileMutation = trpc.file.upload.useMutation({
    onSuccess: async () => {
      await utils.file.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const saveStructuredRecordMutation = trpc.customRecord.add.useMutation({
    onSuccess: async () => {
      await utils.customRecord.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  useEffect(() => {
    if (!hasHydratedDrafts) return;

    const draftsPayload = serializeAiAssistantDrafts({
      draftText,
      reviewPeriod,
      reviewFocus,
      planHorizon,
      planGoal,
      memoryQuestion,
      selectedFileId,
      filePrompt,
      fileQuestion,
      workflowPeriod,
      workflowHorizon,
      workflowObjective,
    });

    const timeoutId = window.setTimeout(() => {
      utils.settings.get.setData(
        { key: AI_ASSISTANT_DRAFTS_KEY },
        draftsPayload
      );
      saveDraftsSettingMutation.mutate({
        key: AI_ASSISTANT_DRAFTS_KEY,
        value: draftsPayload,
      });
    }, 500);

    return () => window.clearTimeout(timeoutId);
  }, [
    draftText,
    reviewPeriod,
    reviewFocus,
    planHorizon,
    planGoal,
    memoryQuestion,
    selectedFileId,
    filePrompt,
    fileQuestion,
    workflowPeriod,
    workflowHorizon,
    workflowObjective,
    hasHydratedDrafts,
    saveDraftsSettingMutation,
    utils.settings.get,
  ]);

  const confirmMutation = trpc.ai.confirmRun.useMutation({
    onSuccess: async result => {
      const successMode = confirmPreviewSuccessModeRef.current;
      confirmPreviewSuccessModeRef.current = "default";
      setActiveRunId(null);
      await invalidateProductData();
      if (successMode === "next-preview") {
        toast.success("AI 草稿已写入系统，已打开下一份草稿");
        return;
      }
      const targetHref =
        result.appliedOperations.length === 1
          ? buildAppliedOperationHref(result.appliedOperations[0] ?? null)
          : null;
      toast.success(
        targetHref ? "AI 草稿已写入系统，正在打开结果" : "AI 草稿已写入系统"
      );
      if (targetHref) {
        setLocation(targetHref);
      }
    },
    onError: error => toast.error(error.message),
  });
  const batchConfirmMutation = trpc.ai.confirmRunsBatch.useMutation({
    onSuccess: async result => {
      setActiveRunId(null);
      await invalidateProductData();
      const targetHref =
        result.confirmedRuns.length === 1
          ? buildAppliedOperationHref(
              result.confirmedRuns[0]?.firstAppliedOperation ?? null
            )
          : null;
      toast.success(
        targetHref
          ? `已批量写入 ${result.confirmedCount} 份草稿，共 ${result.totalAppliedOperations} 条操作，正在打开结果`
          : `已批量写入 ${result.confirmedCount} 份草稿，共 ${result.totalAppliedOperations} 条操作`
      );
      if (targetHref) {
        setLocation(targetHref);
      }
    },
    onError: error => toast.error(error.message),
  });
  const updatePreviewMutation = trpc.ai.updatePreviewRun.useMutation({
    onSuccess: async run => {
      await utils.ai.listRuns.invalidate();
      setActiveRunId(run.id);
      scrollToSection("ai-pending-preview");
      toast.success("草稿已更新，已定位到草稿");
    },
    onError: error => toast.error(error.message),
  });

  const undoMutation = trpc.ai.undoRun.useMutation({
    onSuccess: async () => {
      await invalidateProductData();
      toast.success("最近一次 AI 写入已撤销");
    },
    onError: error => toast.error(error.message),
  });

  const runs = runsQuery.data ?? [];
  const providerSetupHint = useMemo(
    () =>
      buildAiProviderSetupHint({
        providerType: form.providerType,
        baseUrl: form.baseUrl,
        apiKey: form.apiKey,
        model: form.model,
        anthropicVersion: form.anthropicVersion,
      }),
    [
      form.anthropicVersion,
      form.apiKey,
      form.baseUrl,
      form.model,
      form.providerType,
    ]
  );
  const providerValidationSummary = useMemo(
    () =>
      summarizeAiProviderValidationChecks(providerSetupHint.validationChecks),
    [providerSetupHint.validationChecks]
  );
  const latestAiActionFile = useMemo(
    () => pickLatestAiActionFile(files),
    [files]
  );
  const firstPendingRun = useMemo(
    () => pickNextPendingAiActionRun(runs),
    [runs]
  );
  const aiPlaybookActions = useMemo(
    () =>
      buildAiPlaybookActions({
        latestFile: latestAiActionFile,
        firstPendingRun,
      }),
    [firstPendingRun, latestAiActionFile]
  );
  const governanceRunsReady = useMemo(
    () =>
      runs.every(
        run =>
          Array.isArray(run.warnings) &&
          run.provider &&
          typeof run.provider.providerLabel === "string" &&
          typeof run.provider.model === "string"
      ),
    [runs]
  );
  const aiGovernanceSummary = useMemo(
    () =>
      governanceRunsReady
        ? buildDashboardAiGovernanceSummary({
            runs,
            workspaceAssets,
            learningCenterState: learningCenterQuery.data ?? null,
            governanceSnapshotRecords: customRecords,
          })
        : null,
    [
      customRecords,
      governanceRunsReady,
      learningCenterQuery.data,
      runs,
      workspaceAssets,
    ]
  );
  const aiGovernanceActionDismissals = useMemo(
    () =>
      aiGovernanceSummary
        ? parseDashboardAiGovernanceActionDismissals(
            governanceActionDismissalsQuery.data,
            {
              actions: aiGovernanceSummary.actionQueue,
            }
          )
        : [],
    [aiGovernanceSummary, governanceActionDismissalsQuery.data]
  );
  const aiGovernanceActionCompletions = useMemo(
    () =>
      aiGovernanceSummary
        ? parseDashboardAiGovernanceActionCompletions(
            governanceActionCompletionsQuery.data,
            {
              actions: aiGovernanceSummary.actionQueue,
            }
          )
        : [],
    [aiGovernanceSummary, governanceActionCompletionsQuery.data]
  );
  const actionableGovernanceActionQueue = useMemo(
    () =>
      filterCompletedDashboardAiGovernanceActionQueue(
        aiGovernanceSummary?.actionQueue ?? [],
        aiGovernanceActionCompletions
      ),
    [aiGovernanceActionCompletions, aiGovernanceSummary]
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
        aiGovernanceSummary?.actionQueue ?? [],
        aiGovernanceActionCompletions
      ),
    [aiGovernanceActionCompletions, aiGovernanceSummary]
  );
  const rawAiPlaybookRecommendations = useMemo(
    () =>
      listRecommendedAiPlaybookActions(aiPlaybookActions, {
        latestFile: latestAiActionFile,
        firstPendingRun,
        customRecords,
        governanceActionStatus: aiGovernanceSummary
          ? {
              activeCount: visibleGovernanceActionQueue.length,
              dismissedCount: dismissedGovernanceActions.length,
              completedCount: completedGovernanceActions.length,
            }
          : null,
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
      firstPendingRun,
      latestAiActionFile,
      visibleGovernanceActionQueue.length,
    ]
  );
  const aiPlaybookActionIds = useMemo(
    () => aiPlaybookActions.map(action => action.id),
    [aiPlaybookActions]
  );
  const enabledAiPlaybookRoutines = useMemo(
    () => listEnabledAiPlaybookRoutines(aiPlaybookRoutines, aiPlaybookActions),
    [aiPlaybookActions, aiPlaybookRoutines]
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
  const aiPlaybookRoutineDiagnostics = useMemo(
    () =>
      listAiPlaybookRoutineDiagnostics(aiPlaybookRoutines, aiPlaybookActions),
    [aiPlaybookActions, aiPlaybookRoutines]
  );
  const aiCustomRecommendationRuleEvaluations = useMemo(
    () =>
      listAiPlaybookCustomRecommendationRuleEvaluations(
        aiCustomRecommendationRules,
        { customRecords }
      ),
    [aiCustomRecommendationRules, customRecords]
  );
  const aiPlaybookRecommendations = useMemo(
    () =>
      filterAiPlaybookRecommendationsByDismissals(
        rawAiPlaybookRecommendations,
        aiRecommendationDismissals
      ),
    [aiRecommendationDismissals, rawAiPlaybookRecommendations]
  );
  const hiddenAiPlaybookRecommendationCount =
    rawAiPlaybookRecommendations.length - aiPlaybookRecommendations.length;
  const aiPlaybookRecommendationDiagnostics = useMemo(
    () =>
      buildAiPlaybookRecommendationDiagnostics({
        actions: aiPlaybookActions,
        recommendations: rawAiPlaybookRecommendations,
        visibleRecommendations: aiPlaybookRecommendations,
        dismissals: aiRecommendationDismissals,
        feedbacks: aiRecommendationFeedbacks,
        customRuleEvaluations: aiCustomRecommendationRuleEvaluations,
      }),
    [
      aiCustomRecommendationRuleEvaluations,
      aiPlaybookRecommendations,
      aiPlaybookActions,
      aiRecommendationDismissals,
      aiRecommendationFeedbacks,
      rawAiPlaybookRecommendations,
    ]
  );
  const aiRunLogPresets = useMemo(
    () => parseAiRunLogPresets(aiRunLogPresetsQuery.data),
    [aiRunLogPresetsQuery.data]
  );
  const aiRunLogPresetRecommendationDismissals = useMemo(
    () =>
      parseAiRunLogPresetRecommendationDismissals(
        aiRunLogPresetRecommendationDismissalsQuery.data
      ),
    [aiRunLogPresetRecommendationDismissalsQuery.data]
  );
  const dismissedAiRunLogPresetRecommendationKeys = useMemo(
    () =>
      toAiRunLogPresetRecommendationDismissalKeySet(
        aiRunLogPresetRecommendationDismissals
      ),
    [aiRunLogPresetRecommendationDismissals]
  );

  useEffect(() => {
    if (!aiPlaybookFavoritesQuery.isSuccess || hasHydratedPlaybookFavorites) {
      return;
    }

    setAiPlaybookFavoriteIds(
      parseAiPlaybookFavoriteIds(
        aiPlaybookFavoritesQuery.data,
        aiPlaybookActionIds
      )
    );
    setHasHydratedPlaybookFavorites(true);
  }, [
    aiPlaybookActionIds,
    aiPlaybookFavoritesQuery.data,
    aiPlaybookFavoritesQuery.isSuccess,
    hasHydratedPlaybookFavorites,
  ]);

  useEffect(() => {
    if (!aiPlaybookRoutinesQuery.isSuccess || hasHydratedPlaybookRoutines) {
      return;
    }

    setAiPlaybookRoutines(
      parseAiPlaybookRoutines(aiPlaybookRoutinesQuery.data)
    );
    setHasHydratedPlaybookRoutines(true);
  }, [
    aiPlaybookRoutinesQuery.data,
    aiPlaybookRoutinesQuery.isSuccess,
    hasHydratedPlaybookRoutines,
  ]);

  useEffect(() => {
    if (
      !aiPlaybookRoutineProgressQuery.isSuccess ||
      hasHydratedPlaybookRoutineProgress
    ) {
      return;
    }

    setAiPlaybookRoutineProgress(
      parseAiPlaybookRoutineProgress(aiPlaybookRoutineProgressQuery.data, {
        validIds: aiPlaybookActionIds,
        routines: aiPlaybookRoutines,
      })
    );
    setHasHydratedPlaybookRoutineProgress(true);
  }, [
    aiPlaybookActionIds,
    aiPlaybookRoutineProgressQuery.data,
    aiPlaybookRoutineProgressQuery.isSuccess,
    aiPlaybookRoutines,
    hasHydratedPlaybookRoutineProgress,
  ]);

  useEffect(() => {
    if (
      !aiRecommendationDismissalsQuery.isSuccess ||
      hasHydratedRecommendationDismissals
    ) {
      return;
    }

    setAiRecommendationDismissals(
      parseAiPlaybookRecommendationDismissals(
        aiRecommendationDismissalsQuery.data,
        { validIds: aiPlaybookActionIds }
      )
    );
    setHasHydratedRecommendationDismissals(true);
  }, [
    aiPlaybookActionIds,
    aiRecommendationDismissalsQuery.data,
    aiRecommendationDismissalsQuery.isSuccess,
    hasHydratedRecommendationDismissals,
  ]);

  useEffect(() => {
    if (
      !aiRecommendationFeedbacksQuery.isSuccess ||
      hasHydratedRecommendationFeedbacks
    ) {
      return;
    }

    setAiRecommendationFeedbacks(
      parseAiPlaybookRecommendationFeedbacks(
        aiRecommendationFeedbacksQuery.data,
        { validIds: aiPlaybookActionIds }
      )
    );
    setHasHydratedRecommendationFeedbacks(true);
  }, [
    aiPlaybookActionIds,
    aiRecommendationFeedbacksQuery.data,
    aiRecommendationFeedbacksQuery.isSuccess,
    hasHydratedRecommendationFeedbacks,
  ]);

  useEffect(() => {
    if (
      !aiCustomRecommendationRulesQuery.isSuccess ||
      hasHydratedCustomRecommendationRules
    ) {
      return;
    }

    setAiCustomRecommendationRules(
      parseAiPlaybookCustomRecommendationRules(
        aiCustomRecommendationRulesQuery.data,
        { validIds: aiPlaybookActionIds }
      )
    );
    setHasHydratedCustomRecommendationRules(true);
  }, [
    aiPlaybookActionIds,
    aiCustomRecommendationRulesQuery.data,
    aiCustomRecommendationRulesQuery.isSuccess,
    hasHydratedCustomRecommendationRules,
  ]);

  useEffect(() => {
    const nextExpiry = getNextAiPlaybookRecommendationDismissalExpiry(
      aiRecommendationDismissals,
      { validIds: aiPlaybookActionIds }
    );
    if (!nextExpiry) return;

    const delay = Math.max(0, nextExpiry - Date.now() + 250);
    const timeoutId = window.setTimeout(
      () => {
        setAiRecommendationDismissals(current =>
          pruneAiPlaybookRecommendationDismissals(current, {
            validIds: aiPlaybookActionIds,
          })
        );
      },
      Math.min(delay, 2_147_483_647)
    );

    return () => window.clearTimeout(timeoutId);
  }, [aiPlaybookActionIds, aiRecommendationDismissals]);

  const latestReviewRun = useMemo(
    () => runs.find(run => run.feature === "review" && run.status !== "failed"),
    [runs]
  );
  const latestPlanningRun = useMemo(
    () =>
      runs.find(run => run.feature === "planning" && run.status !== "failed"),
    [runs]
  );
  const latestMemoryRun = useMemo(
    () =>
      runs.find(
        run => run.feature === "memory-query" && run.status !== "failed"
      ),
    [runs]
  );
  const latestFileRun = useMemo(
    () =>
      runs.find(
        run => run.feature === "file-analysis" && run.status !== "failed"
      ),
    [runs]
  );
  const latestFileQueryRun = useMemo(
    () =>
      runs.find(run => run.feature === "file-query" && run.status !== "failed"),
    [runs]
  );
  const latestAlertsRun = useMemo(
    () => runs.find(run => run.feature === "alerts" && run.status !== "failed"),
    [runs]
  );
  const scrollToSection = useCallback(
    (
      sectionId: string,
      input?: {
        remainingAttempts?: number;
        retryMs?: number;
      }
    ) => {
      if (typeof window === "undefined") return;

      const targetId = getAiAssistantScrollTargetId(sectionId);
      window.requestAnimationFrame(() => {
        const didScroll = scrollToTarget(targetId, {
          behavior: "smooth",
          block: "start",
        });
        if (didScroll) return;

        const remainingAttempts = input?.remainingAttempts ?? 0;
        if (remainingAttempts <= 0) return;

        window.setTimeout(() => {
          scrollToSection(sectionId, {
            remainingAttempts: remainingAttempts - 1,
            retryMs: input?.retryMs,
          });
        }, input?.retryMs ?? 80);
      });
    },
    [scrollToTarget]
  );
  const focusAutomationRule = useCallback(
    (
      ruleId: string,
      input?: { sectionId?: AiAutomationRouteSeed["sectionId"] }
    ) => {
      setAutomationRouteSeed({
        key: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        sectionId: input?.sectionId ?? "ai-automation-rules",
        ruleView:
          input?.sectionId === "ai-automation-jobs" ? undefined : "list",
        ruleId,
      });
      scrollToSection("ai-automation-panel", {
        remainingAttempts: 6,
        retryMs: 80,
      });
    },
    [scrollToSection]
  );
  const focusAutomationJob = useCallback(
    (jobId: string, ruleId: string) => {
      setAutomationRouteSeed({
        key: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        sectionId: "ai-automation-jobs",
        ruleId,
        jobId,
      });
      scrollToSection("ai-automation-panel", {
        remainingAttempts: 6,
        retryMs: 80,
      });
    },
    [scrollToSection]
  );
  const focusLearningObservability = useCallback(
    (seed: Omit<LearningObservabilityRouteSeed, "key">) => {
      setLearningPlanRouteSeed({
        key: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        ...seed,
      });
      scrollToSection("ai-learning-plan-center", {
        remainingAttempts: 6,
        retryMs: 80,
      });
    },
    [scrollToSection]
  );
  const automationRules = automationRulesQuery.data ?? [];
  const automationJobs = automationJobsQuery.data ?? [];
  const automationDiagnostics = automationDiagnosticsQuery.data ?? null;
  const automationEvaluations = automationEvaluationsQuery.data ?? [];
  const projectSources = useMemo(
    () =>
      customRecords
        .filter(record => record.recordType === "project")
        .map(record => ({
          id: record.id,
          title: record.title,
        })),
    [customRecords]
  );
  const customRecordTemplates = useMemo(
    () =>
      customRecordTemplatesQuery.isSuccess
        ? parseCustomRecordTemplates(customRecordTemplatesQuery.data)
        : getStarterCustomRecordTemplates(),
    [customRecordTemplatesQuery.data, customRecordTemplatesQuery.isSuccess]
  );
  const capturedStructuredRunIds = useMemo(() => {
    const captured = listCapturedAiRunStructuredRecordIds(customRecords);
    locallyCapturedStructuredRunIds.forEach(runId => captured.add(runId));
    return captured;
  }, [customRecords, locallyCapturedStructuredRunIds]);

  const previewQueue = useMemo(
    () => getAiPreviewQueueState(runs, activeRunId),
    [activeRunId, runs]
  );
  const activePreview = previewQueue.activePreview;
  const nextPendingPreview = previewQueue.nextPreview;
  const memorySuggestions = useMemo(
    () =>
      listAiMemorySuggestions({
        runs,
        records: customRecords.map(record => {
          const parsedNotes = parseStructuredCustomRecordNotes(record.notes);
          const matchedTemplate =
            customRecordTemplates.find(
              template => template.id === parsedNotes.meta?.templateId
            ) ?? null;
          return {
            id: record.id,
            title: record.title,
            recordType: record.recordType,
            plainNotes: parsedNotes.plainNotes,
            value: record.value,
            unit: record.unit,
            templateName:
              matchedTemplate?.name ?? parsedNotes.meta?.templateName ?? null,
            structuredFields: summarizeStructuredTemplateFields(
              matchedTemplate,
              parsedNotes.meta?.fieldValues ?? null
            ),
            createdAt: record.createdAt,
          };
        }),
        memoryCards: workspaceAssets.memoryCards,
      }),
    [customRecordTemplates, customRecords, runs, workspaceAssets.memoryCards]
  );
  const memoryManagementSuggestions = useMemo(
    () =>
      listAiMemoryManagementSuggestions({
        memoryCards: workspaceAssets.memoryCards,
      }),
    [workspaceAssets.memoryCards]
  );
  const memoryReviewTargetCard = useMemo(
    () =>
      memoryReviewTargetCardId
        ? (workspaceAssets.memoryCards.find(
            card => card.id === memoryReviewTargetCardId
          ) ?? null)
        : null,
    [memoryReviewTargetCardId, workspaceAssets.memoryCards]
  );
  const memoryReviewSuggestions = useMemo(
    () =>
      listAiMemoryReviewSuggestions({
        memoryCards: workspaceAssets.memoryCards,
      }),
    [workspaceAssets.memoryCards]
  );
  const memoryFollowUpSuggestions = useMemo(
    () =>
      listAiMemoryFollowUpSuggestions({
        memoryCards: workspaceAssets.memoryCards,
      }),
    [workspaceAssets.memoryCards]
  );
  const memoryTimelineItems = useMemo(
    () =>
      listAiMemoryTimelineEvents({
        memoryCards: workspaceAssets.memoryCards,
      }),
    [workspaceAssets.memoryCards]
  );

  useEffect(() => {
    if (!notificationStateQuery.isSuccess || !activePreview) return;

    const state = parseNotificationCenterState(notificationStateQuery.data);
    const notificationId = `approval:${activePreview.id}`;
    if (state.readIds.includes(notificationId)) return;

    const nextState = markNotificationRead(state, notificationId);
    const serialized = serializeNotificationCenterState(nextState);
    utils.settings.get.setData(
      { key: NOTIFICATION_CENTER_STATE_KEY },
      serialized
    );
    saveNotificationStateMutation.mutate({
      key: NOTIFICATION_CENTER_STATE_KEY,
      value: serialized,
    });
  }, [
    activePreview,
    notificationStateQuery.data,
    notificationStateQuery.isSuccess,
    saveNotificationStateMutation,
    utils.settings.get,
  ]);

  const handleWorkbenchOpenRun = (runId: string) => {
    const run = runs.find(item => item.id === runId);
    if (!run) return;

    setActiveRunId(runId);
    scrollToSection(
      run.status === "preview_ready" ? "ai-pending-preview" : "ai-run-log"
    );
  };

  const handleWorkbenchSelectFile = (fileId: string) => {
    setSelectedFileId(fileId);
    scrollToSection("ai-memory-file");
  };

  const handleBatchConfirmRuns = async (runIds: string[]) => {
    await batchConfirmMutation.mutateAsync({ runIds });
  };

  const handleConfirmAndOpenNext = async (input: {
    runId: string;
    selectedOperationIndexes: number[];
  }) => {
    const nextRun = getAiPreviewQueueState(runs, input.runId).nextPreview;
    confirmPreviewSuccessModeRef.current = nextRun ? "next-preview" : "default";
    try {
      await confirmMutation.mutateAsync(input);
    } finally {
      confirmPreviewSuccessModeRef.current = "default";
    }
    if (nextRun) {
      setActiveRunId(nextRun.id);
      scrollToSection("ai-pending-preview");
    }
  };

  const handleSkipToNextPreview = () => {
    if (!nextPendingPreview) return;
    setActiveRunId(nextPendingPreview.id);
    scrollToSection("ai-pending-preview");
  };

  const handleBatchSaveRunsAsRecords = async (runIds: string[]) => {
    const result = await batchSaveRunsMutation.mutateAsync({ runIds });

    if (result.savedCount === 1 && result.savedRecords[0]?.id) {
      toast.success(`已批量保存 1 份记录，正在打开记录`);
      setLocation(
        buildCustomRecordsHref({ recordId: result.savedRecords[0].id })
      );
      return;
    }

    toast.success(`已批量保存 ${result.savedCount} 份记录，正在打开记录列表`);
    setLocation(buildCustomRecordsHref());
  };

  const handleBatchSaveRunsAsRecipes = async (runIds: string[]) => {
    const selectedRuns = runs.filter(run => runIds.includes(run.id));
    const nextRecipes = selectedRuns
      .map(run => createRunRecipeFromRun(run))
      .filter((recipe): recipe is NonNullable<typeof recipe> => recipe != null);

    if (nextRecipes.length === 0) {
      toast.error("当前选择中没有可保存为运行配方的草稿");
      return;
    }

    const nextAssets = nextRecipes.reduce(
      (assets, recipe) => upsertRunRecipe(assets, recipe),
      workspaceAssets
    );

    await persistWorkspaceAssets(
      nextAssets,
      `已批量保存 ${nextRecipes.length} 份运行配方`
    );
  };

  const buildConfigMutationPayload = () => {
    const preflight = validateAiConfigPreflight(form);
    if (!preflight.ok) {
      return {
        ok: false as const,
        error: preflight.error,
      };
    }
    const blockingMessage =
      getAiProviderSetupBlockingMessage(providerSetupHint);
    if (blockingMessage) {
      return {
        ok: false as const,
        error: blockingMessage,
      };
    }

    return {
      ok: true as const,
      payload: {
        action: "upsert" as const,
        profileId: getEditableProfileId(editingProfileId),
        enabled: form.enabled,
        providerType: form.providerType,
        providerLabel: form.providerLabel.trim(),
        baseUrl: form.baseUrl.trim(),
        apiKey: form.apiKey.trim() || undefined,
        model: form.model.trim(),
        anthropicVersion: form.anthropicVersion.trim(),
        extraHeadersJson: form.extraHeadersJson,
        systemPrompt: form.systemPrompt,
        temperature: preflight.temperature,
      },
    };
  };

  const handleConfigSubmit = async () => {
    const result = buildConfigMutationPayload();
    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    await saveConfigMutation.mutateAsync(result.payload);
  };

  const handleTestConnection = async () => {
    const result = buildConfigMutationPayload();
    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    await testConnectionMutation.mutateAsync({
      ...result.payload,
    });
  };

  const handleGeneratePreview = async (inputText = draftText) => {
    const trimmedText = inputText.trim();
    if (!trimmedText) {
      toast.error("请先输入一段自然语言更新");
      return;
    }
    await previewMutation.mutateAsync({
      text: trimmedText,
    });
  };

  const handleCreateNewProviderDraft = () => {
    setEditingProfileId(NEW_AI_PROVIDER_PROFILE_ID);
    setForm(createDefaultConfigForm());
  };

  const handleSelectProviderProfile = (profile: AiConfigProfileView) => {
    setEditingProfileId(profile.id);
    setForm(
      toConfigForm({
        ...profile,
        apiKey: "",
        temperature: String(profile.temperature ?? 0.2),
      })
    );
  };

  const handleSetPrimaryProvider = async (profileId: string) => {
    await saveConfigMutation.mutateAsync({
      action: "set-primary",
      profileId,
    });
  };

  const handleToggleFallbackProvider = async (profileId: string) => {
    const nextFallbackIds = selectedFallbackProfileIds.includes(profileId)
      ? selectedFallbackProfileIds.filter(id => id !== profileId)
      : [...selectedFallbackProfileIds, profileId];
    setSelectedFallbackProfileIds(nextFallbackIds);
    await saveConfigMutation.mutateAsync({
      action: "set-fallbacks",
      fallbackProfileIds: nextFallbackIds,
    });
  };

  const handleDeleteProviderProfile = async (profileId: string) => {
    await saveConfigMutation.mutateAsync({
      action: "delete-profile",
      profileId,
    });
    if (editingProfileId === profileId) {
      setEditingProfileId(null);
    }
  };

  const handleCloneProviderProfile = async (profileId: string) => {
    await saveConfigMutation.mutateAsync({
      action: "clone-profile",
      profileId,
    });
  };

  const handleExportProviderConfigPackage = async (includeSecrets = false) => {
    if (
      includeSecrets &&
      !window.confirm(
        "导出含密钥配置会把已保存 API Key 一并写入文件，确定继续吗？"
      )
    ) {
      return;
    }
    const payload = await exportConfigPackageMutation.mutateAsync({
      includeSecrets,
    });
    downloadTextFile(
      includeSecrets
        ? "yurritime-ai-provider-config.secrets.json"
        : "yurritime-ai-provider-config.json",
      JSON.stringify(payload, null, 2),
      "application/json;charset=utf-8"
    );
    toast.success(
      includeSecrets
        ? "AI Provider 配置已连同密钥导出"
        : "AI Provider 配置已脱敏导出"
    );
  };

  const handleImportProviderConfigPackage = async () => {
    const raw = importConfigJson.trim();
    if (!raw) return;
    const parsedPayload = parseAiProviderConfigImportPayload(raw);

    await importConfigPackageMutation.mutateAsync({
      payload: parsedPayload,
      mode: importConfigMode,
    });
    setImportConfigDialogOpen(false);
    setImportConfigJson("");
    setImportConfigPreview(null);
    setImportConfigImpact(null);
    setImportConfigError(null);
  };

  const handleImportConfigJsonChange = (value: string) => {
    setImportConfigJson(value);
    const trimmed = value.trim();
    if (!trimmed) {
      setImportConfigPreview(null);
      setImportConfigImpact(null);
      setImportConfigError(null);
      return;
    }

    try {
      const payload = parseAiProviderConfigImportPayload(trimmed);
      setImportConfigPreview(buildAiProviderConfigImportPreview(payload));
      setImportConfigImpact(
        buildAiProviderConfigImportImpact({
          mode: importConfigMode,
          current: {
            activeProfileId: configQuery.data?.activeProfileId ?? null,
            fallbackProfileIds: selectedFallbackProfileIds,
            routingPreferences,
            profiles: providerProfiles.map(profile => ({ id: profile.id })),
          },
          incoming: payload,
        })
      );
      setImportConfigError(null);
    } catch {
      setImportConfigPreview(null);
      setImportConfigImpact(null);
      try {
        parseAiProviderConfigImportPayload(trimmed);
      } catch (error) {
        setImportConfigError(formatAiProviderConfigImportError(error));
      }
    }
  };

  const handleImportConfigModeChange = (mode: AiProviderConfigImportMode) => {
    setImportConfigMode(mode);
    const trimmed = importConfigJson.trim();
    if (!trimmed) return;

    try {
      const payload = parseAiProviderConfigImportPayload(trimmed);
      setImportConfigImpact(
        buildAiProviderConfigImportImpact({
          mode,
          current: {
            activeProfileId: configQuery.data?.activeProfileId ?? null,
            fallbackProfileIds: selectedFallbackProfileIds,
            routingPreferences,
            profiles: providerProfiles.map(profile => ({ id: profile.id })),
          },
          incoming: payload,
        })
      );
      setImportConfigError(null);
    } catch (error) {
      setImportConfigImpact(null);
      setImportConfigError(formatAiProviderConfigImportError(error));
    }
  };

  const handleImportConfigDialogOpenChange = (open: boolean) => {
    setImportConfigDialogOpen(open);
    if (open) return;
    setImportConfigJson("");
    setImportConfigPreview(null);
    setImportConfigImpact(null);
    setImportConfigError(null);
    setImportConfigMode("replace");
  };

  const persistRoutingPreferences = async (
    nextRoutingPreferences: AiProviderRoutingPreferences
  ) => {
    setRoutingPreferences(nextRoutingPreferences);
    await saveConfigMutation.mutateAsync({
      action: "set-routing",
      routingPreferences: nextRoutingPreferences,
    });
  };

  const handleRoutingPreferenceChange = async (
    scope: AiProviderRouteScope,
    profileId: string
  ) => {
    const nextRoutingPreferences = assignRoutingScope(
      routingPreferences,
      scope,
      profileId === "__default__" ? null : profileId
    );
    await persistRoutingPreferences(nextRoutingPreferences);
  };

  const handleQuickAssignRouting = async (
    scope: AiProviderRouteScope,
    profileId: string
  ) => {
    await persistRoutingPreferences(
      assignRoutingScope(routingPreferences, scope, profileId)
    );
  };

  const handleFillUnassignedRouting = async (profileId: string) => {
    await persistRoutingPreferences(
      fillUnassignedRouting(routingPreferences, profileId)
    );
  };

  const handleClearProfileRouting = async (profileId: string) => {
    await persistRoutingPreferences(
      clearProfileRouting(routingPreferences, profileId)
    );
  };

  const handleApplyRoutingPreset = async (
    resolvePreset: (
      profiles: AiProviderRoutingProfile[]
    ) => Partial<AiProviderRoutingPreferences>
  ) => {
    const routingProfiles = providerProfiles.map(profile => ({
      id: profile.id,
      baseUrl: profile.baseUrl,
    }));
    const nextRoutingPreferences = applyRoutingPreset(
      routingPreferences,
      routingProfiles,
      resolvePreset
    );
    await persistRoutingPreferences(nextRoutingPreferences);
  };

  const handleResetRoutingPreferences = async () => {
    await persistRoutingPreferences({
      configTest: null,
      preview: null,
      records: null,
      analysis: null,
      review: null,
      planning: null,
      memory: null,
      alerts: null,
      workflow: null,
    });
  };

  const handleCopyProviderSetupReport = async () => {
    try {
      await copyTextToClipboard(
        formatAiProviderSetupHintMarkdown(providerSetupHint)
      );
      toast.success("已复制 Provider 配置诊断");
    } catch {
      toast.error("复制 Provider 配置诊断失败");
    }
  };

  const handleCopyProviderSetupJson = async () => {
    try {
      await copyTextToClipboard(
        formatAiProviderSetupHintJson(providerSetupHint)
      );
      toast.success("已复制 Provider 脱敏 JSON");
    } catch {
      toast.error("复制 Provider 脱敏 JSON 失败");
    }
  };

  const handleCopyProviderConnectionTestPlan = async () => {
    try {
      await copyTextToClipboard(
        formatAiProviderConnectionTestPlanMarkdown(providerSetupHint)
      );
      toast.success("已复制 Provider 测试计划");
    } catch {
      toast.error("复制 Provider 测试计划失败");
    }
  };

  const handleCopyProviderTroubleshootingPrompt = async () => {
    try {
      await copyTextToClipboard(
        formatAiProviderTroubleshootingPrompt(providerSetupHint)
      );
      toast.success("已复制 Provider 排查提示");
    } catch {
      toast.error("复制 Provider 排查提示失败");
    }
  };

  const runReview = async (input: {
    period: "week" | "month";
    focus: string;
  }) => {
    setStreamingReview(true);
    setStreamingReviewText("");
    try {
      await streamAiText(
        {
          feature: "review",
          period: input.period,
          focus: input.focus.trim() || undefined,
        },
        {
          onDelta: text => setStreamingReviewText(prev => prev + text),
          onDone: async payload => {
            await utils.ai.listRuns.invalidate();
            revealRunLogResult(payload.runId, "AI 复盘已生成");
          },
          onError: message => {
            toast.error(message);
          },
        }
      );
    } finally {
      setStreamingReview(false);
    }
  };

  const handleGenerateReview = async () => {
    await runReview({
      period: reviewPeriod,
      focus: reviewFocus,
    });
  };

  const runPlanningPreview = async (input: {
    goal: string;
    horizon: "day" | "week";
  }) => {
    const trimmedGoal = input.goal.trim();
    if (!trimmedGoal) {
      toast.error("请先写下计划目标");
      return;
    }
    await planningMutation.mutateAsync({
      goal: trimmedGoal,
      horizon: input.horizon,
    });
  };

  const handleGeneratePlan = async () => {
    await runPlanningPreview({
      goal: planGoal,
      horizon: planHorizon,
    });
  };

  const runMemoryQuestion = async (question: string) => {
    const trimmedQuestion = question.trim();
    if (!trimmedQuestion) {
      toast.error("请先输入问题");
      return;
    }
    const reviewTargetCardId = memoryReviewTargetCardId;
    setStreamingMemory(true);
    setStreamingMemoryText("");
    try {
      await streamAiText(
        {
          feature: "memory-query",
          question: trimmedQuestion,
        },
        {
          onDelta: text => setStreamingMemoryText(prev => prev + text),
          onDone: async payload => {
            const latestRunsQuery = await runsQuery.refetch();
            const completedRun =
              latestRunsQuery.data?.find(run => run.id === payload.runId) ??
              null;

            if (reviewTargetCardId && completedRun) {
              await persistWorkspaceAssets(
                applyAiMemoryReviewResult(workspaceAssets, {
                  cardId: reviewTargetCardId,
                  reviewedAt: completedRun.createdAt,
                  summary:
                    completedRun.summary ||
                    completedRun.responseText ||
                    payload.summary,
                }),
                "已根据复查结果刷新原记忆卡片"
              );
              setMemoryReviewTargetCardId(null);
            } else {
              await utils.ai.listRuns.invalidate();
            }

            revealRunLogResult(payload.runId, "已生成数据问答结果");
          },
          onError: message => toast.error(message),
        }
      );
    } finally {
      setStreamingMemory(false);
    }
  };

  const handleAskMemory = async () => {
    await runMemoryQuestion(memoryQuestion);
  };

  const runFileAnalysis = async (input: { fileId: number; prompt: string }) => {
    if (!input.fileId) {
      toast.error("请先选择文件");
      return;
    }
    setStreamingFile(true);
    setStreamingFileText("");
    try {
      await streamAiText(
        {
          feature: "file-analysis",
          fileId: input.fileId,
          prompt: input.prompt.trim() || undefined,
        },
        {
          onDelta: text => setStreamingFileText(prev => prev + text),
          onDone: async payload => {
            await utils.ai.listRuns.invalidate();
            revealRunLogResult(payload.runId, "文件分析完成");
          },
          onError: message => toast.error(message),
        }
      );
    } finally {
      setStreamingFile(false);
    }
  };

  const handleAnalyzeFile = async () => {
    await runFileAnalysis({
      fileId: Number(selectedFileId),
      prompt: filePrompt,
    });
  };

  const runFilePreview = async (input: { fileId: number; prompt: string }) => {
    if (!input.fileId) {
      toast.error("请先选择文件");
      return;
    }
    await previewFileMutation.mutateAsync({
      fileId: input.fileId,
      prompt: input.prompt.trim() || undefined,
    });
  };

  const handlePreviewFileRecords = async () => {
    await runFilePreview({
      fileId: Number(selectedFileId),
      prompt: filePrompt,
    });
  };

  const runFileQuestion = async (input: {
    fileId: number;
    question: string;
  }) => {
    if (!input.fileId) {
      toast.error("请先选择文件");
      return;
    }
    const trimmedQuestion = input.question.trim();
    if (!trimmedQuestion) {
      toast.error("请先输入文件问题");
      return;
    }
    setStreamingFileQuestion(true);
    setStreamingFileQuestionText("");
    try {
      await streamAiText(
        {
          feature: "file-query",
          fileId: input.fileId,
          question: trimmedQuestion,
        },
        {
          onDelta: text => setStreamingFileQuestionText(prev => prev + text),
          onDone: async payload => {
            await utils.ai.listRuns.invalidate();
            revealRunLogResult(payload.runId, "文件问答完成");
          },
          onError: message => toast.error(message),
        }
      );
    } finally {
      setStreamingFileQuestion(false);
    }
  };

  const handleAskFileQuestion = async () => {
    await runFileQuestion({
      fileId: Number(selectedFileId),
      question: fileQuestion,
    });
  };

  const runFileWorkflowPreview = async (input: {
    fileId: number;
    prompt: string;
  }) => {
    if (!input.fileId) {
      toast.error("请先选择文件");
      return;
    }
    await fileWorkflowMutation.mutateAsync({
      fileId: input.fileId,
      prompt: input.prompt.trim() || undefined,
    });
  };

  const handleRunFileWorkflow = async () => {
    await runFileWorkflowPreview({
      fileId: Number(selectedFileId),
      prompt: filePrompt,
    });
  };

  const runAlerts = async () => {
    setStreamingAlerts(true);
    setStreamingAlertsText("");
    try {
      await streamAiText(
        {
          feature: "alerts",
        },
        {
          onDelta: text => setStreamingAlertsText(prev => prev + text),
          onDone: async payload => {
            await utils.ai.listRuns.invalidate();
            revealRunLogResult(payload.runId, "AI Alerts 已生成");
          },
          onError: message => toast.error(message),
        }
      );
    } finally {
      setStreamingAlerts(false);
    }
  };

  const handleGenerateAlerts = async () => {
    await runAlerts();
  };

  const runWorkflowPreview = async (input: {
    objective: string;
    period: "week" | "month";
    horizon: "day" | "week";
  }) => {
    const trimmedObjective = input.objective.trim();
    if (!trimmedObjective) {
      toast.error("请先写下工作流目标");
      return;
    }
    await workflowMutation.mutateAsync({
      objective: trimmedObjective,
      period: input.period,
      horizon: input.horizon,
    });
  };

  const handleRunWorkflow = async () => {
    await runWorkflowPreview({
      objective: workflowObjective,
      period: workflowPeriod,
      horizon: workflowHorizon,
    });
  };

  const executeRouteIntent = async (routeIntent: AiAssistantRouteIntent) => {
    if (!routeIntent.autoRun || !routeIntent.action) return;

    switch (routeIntent.action) {
      case "inbox-preview":
        await handleGeneratePreview(routeIntent.draftText);
        return;
      case "review":
        await runReview({
          period: routeIntent.reviewPeriod ?? "week",
          focus: routeIntent.reviewFocus,
        });
        return;
      case "planning":
        await runPlanningPreview({
          goal: routeIntent.planGoal,
          horizon: routeIntent.planHorizon ?? "week",
        });
        return;
      case "memory-query":
        await runMemoryQuestion(routeIntent.memoryQuestion);
        return;
      case "file-analysis":
        await runFileAnalysis({
          fileId: Number(routeIntent.fileId),
          prompt: routeIntent.filePrompt,
        });
        return;
      case "file-record-preview":
        await runFilePreview({
          fileId: Number(routeIntent.fileId),
          prompt: routeIntent.filePrompt,
        });
        return;
      case "file-query":
        await runFileQuestion({
          fileId: Number(routeIntent.fileId),
          question: routeIntent.fileQuestion,
        });
        return;
      case "file-workflow":
        await runFileWorkflowPreview({
          fileId: Number(routeIntent.fileId),
          prompt: routeIntent.filePrompt,
        });
        return;
      case "alerts":
        await runAlerts();
        return;
      case "workflow":
        await runWorkflowPreview({
          objective: routeIntent.workflowObjective,
          period: routeIntent.workflowPeriod ?? "week",
          horizon: routeIntent.workflowHorizon ?? "week",
        });
        return;
    }
  };

  const handleSaveRun = async (runId: string, fallbackTitle: string) => {
    const savedRecord = await saveRunMutation.mutateAsync({
      runId,
      title: fallbackTitle,
    });

    if (typeof savedRecord?.id === "number") {
      toast.success(`已保存到自定义记录：${savedRecord.title}，正在打开记录`);
      setLocation(buildCustomRecordsHref({ recordId: savedRecord.id }));
      return;
    }

    toast.success("已保存到自定义记录");
  };

  const handleSaveRunAsStructuredRecord = async (run: AiRunRecord) => {
    if (capturedStructuredRunIds.has(run.id)) {
      toast.info("这次 AI 运行已经沉淀为结构化记录");
      return;
    }

    const payload = createCustomRecordPayloadFromAiRun(run, {
      templates: customRecordTemplates,
    });
    if (!payload) {
      toast.error("当前 AI 运行暂不支持沉淀为结构化记录");
      return;
    }

    const savedRecord = await saveStructuredRecordMutation.mutateAsync(payload);
    setLocallyCapturedStructuredRunIds(current => {
      const next = new Set(current);
      next.add(run.id);
      return next;
    });
    if (typeof savedRecord?.id === "number") {
      toast.success(`已保存结构化记录：${payload.title}，正在打开记录`);
      setLocation(buildCustomRecordsHref({ recordId: savedRecord.id }));
      return;
    }

    toast.success(`已保存结构化记录：${payload.title}`);
  };

  const handleSaveReviewAsTemplateRecord = async () => {
    if (!latestReviewRun) {
      toast.error("当前还没有可保存的 AI 复盘文本");
      return;
    }
    await handleSaveRunAsStructuredRecord(latestReviewRun);
  };

  const handleSavePlanningAsTemplateRecord = async () => {
    if (!latestPlanningRun) {
      toast.error("当前还没有可保存的 AI 计划草稿");
      return;
    }
    await handleSaveRunAsStructuredRecord(latestPlanningRun);
  };

  const persistWorkspaceAssets = async (
    nextAssets: AiWorkspaceAssets,
    successMessage?: string
  ) => {
    const serialized = serializeAiWorkspaceAssets(nextAssets);
    setWorkspaceAssets(nextAssets);
    utils.settings.get.setData({ key: AI_ASSISTANT_ASSETS_KEY }, serialized);
    await saveAssetsSettingMutation.mutateAsync({
      key: AI_ASSISTANT_ASSETS_KEY,
      value: serialized,
    });
    if (successMessage) {
      toast.success(successMessage);
    }
  };

  const persistWorkspaceImportProfiles = async (
    nextProfiles: AiWorkspaceImportProfile[],
    successMessage?: string
  ) => {
    const serialized = serializeAiWorkspaceImportProfiles(nextProfiles);
    setWorkspaceImportProfiles(nextProfiles);
    utils.settings.get.setData(
      { key: AI_WORKSPACE_IMPORT_PROFILES_KEY },
      serialized
    );
    await saveAssetsSettingMutation.mutateAsync({
      key: AI_WORKSPACE_IMPORT_PROFILES_KEY,
      value: serialized,
    });
    if (successMessage) {
      toast.success(successMessage);
    }
  };

  const persistWorkspaceImportHistory = async (
    nextHistory: AiWorkspaceImportHistoryItem[]
  ) => {
    const serialized = serializeAiWorkspaceImportHistory(nextHistory);
    setWorkspaceImportHistory(nextHistory);
    utils.settings.get.setData(
      { key: AI_WORKSPACE_IMPORT_HISTORY_KEY },
      serialized
    );
    await saveAssetsSettingMutation.mutateAsync({
      key: AI_WORKSPACE_IMPORT_HISTORY_KEY,
      value: serialized,
    });
  };

  const handleTrimWorkspaceImportHistory = async (limit: number) => {
    await persistWorkspaceImportHistory(
      trimAiWorkspaceImportHistory(workspaceImportHistory, limit)
    );
    toast.success(`已仅保留最近 ${limit} 条导入记录`);
  };

  const handleClearWorkspaceImportHistory = async () => {
    await persistWorkspaceImportHistory(clearAiWorkspaceImportHistory());
    toast.success("AI 导入历史已清空");
  };

  const handleImportWorkspaceAssets = async (input: {
    assets: AiWorkspaceAssets;
    selectedKinds: AiWorkspaceAssetKind[];
    mode: "merge" | "replace";
    fileName?: string;
    source?: "workspace-bundle" | "workspace-assets" | "data-safety-export";
  }) => {
    const importedSummary = summarizeAiWorkspaceAssets(
      pickAiWorkspaceAssets(input.assets, input.selectedKinds)
    );
    const nextAssets = applyAiWorkspaceImport(
      workspaceAssets,
      input.assets,
      input.selectedKinds,
      input.mode
    );
    const summary = summarizeAiWorkspaceAssets(nextAssets);
    const successMessage =
      input.mode === "replace"
        ? `AI 工作区已替换，共 ${summary.total} 项资产`
        : `AI 工作区已合并，共 ${summary.total} 项资产`;

    await persistWorkspaceAssets(nextAssets);

    if (input.fileName && input.source) {
      try {
        await persistWorkspaceImportHistory(
          appendAiWorkspaceImportHistory(workspaceImportHistory, {
            fileName: input.fileName,
            source: input.source,
            mode: input.mode,
            selectedKinds: input.selectedKinds,
            importedTotal: importedSummary.total,
            resultTotal: summary.total,
          })
        );
        toast.success(`${successMessage}，已定位到最近导入`);
        toast.info(
          `最近导入：${formatAiWorkspaceImportHistorySummary({
            mode: input.mode,
            selectedKinds: input.selectedKinds,
            importedTotal: importedSummary.total,
            resultTotal: summary.total,
          })}`
        );
      } catch {
        toast.success(successMessage);
        toast.error("导入已完成，但最近导入记录写入失败");
      }
      return;
    }

    toast.success(successMessage);
  };

  const handleSaveWorkspaceImportProfile = async (input: {
    title: string;
    selectedKinds: AiWorkspaceAssetKind[];
    mode: "merge" | "replace";
    profileId?: string;
  }) => {
    await persistWorkspaceImportProfiles(
      upsertAiWorkspaceImportProfile(workspaceImportProfiles, input),
      input.profileId
        ? "导入方案已更新，已定位到方案"
        : "导入方案已保存，已定位到方案"
    );
  };

  const handleDeleteWorkspaceImportProfile = async (profileId: string) => {
    await persistWorkspaceImportProfiles(
      deleteAiWorkspaceImportProfile(workspaceImportProfiles, profileId),
      "导入方案已删除"
    );
  };

  const applyAiRunReplayPlan = (
    plan: AiRunReplayPlan,
    options: { scroll?: boolean; successMessage?: string } = {}
  ) => {
    switch (plan.feature) {
      case "inbox-preview":
        setDraftText(plan.draftText);
        break;
      case "review":
        setReviewPeriod(plan.reviewPeriod);
        setReviewFocus(plan.reviewFocus);
        break;
      case "planning":
        setPlanHorizon(plan.planHorizon);
        setPlanGoal(plan.planGoal);
        break;
      case "memory-query":
        setMemoryQuestion(plan.memoryQuestion);
        break;
      case "file-analysis":
      case "file-record-preview":
      case "file-workflow":
        setSelectedFileId(String(plan.fileId));
        setFilePrompt(plan.filePrompt);
        break;
      case "file-query":
        setSelectedFileId(String(plan.fileId));
        setFileQuestion(plan.fileQuestion);
        break;
      case "alerts":
        break;
      case "workflow":
        setWorkflowPeriod(plan.workflowPeriod);
        setWorkflowHorizon(plan.workflowHorizon);
        setWorkflowObjective(plan.workflowObjective);
        break;
    }

    if (options.scroll !== false) {
      scrollToSection(plan.sectionId);
    }
    if (options.successMessage) {
      toast.success(options.successMessage);
    }
  };

  const executeAiRunReplayPlan = async (plan: AiRunReplayPlan) => {
    switch (plan.feature) {
      case "inbox-preview":
        await handleGeneratePreview(plan.draftText);
        return;
      case "review":
        await runReview({
          period: plan.reviewPeriod,
          focus: plan.reviewFocus,
        });
        return;
      case "planning":
        await runPlanningPreview({
          goal: plan.planGoal,
          horizon: plan.planHorizon,
        });
        return;
      case "memory-query":
        await runMemoryQuestion(plan.memoryQuestion);
        return;
      case "file-analysis":
        await runFileAnalysis({
          fileId: plan.fileId,
          prompt: plan.filePrompt,
        });
        return;
      case "file-record-preview":
        await runFilePreview({
          fileId: plan.fileId,
          prompt: plan.filePrompt,
        });
        return;
      case "file-query":
        await runFileQuestion({
          fileId: plan.fileId,
          question: plan.fileQuestion,
        });
        return;
      case "file-workflow":
        await runFileWorkflowPreview({
          fileId: plan.fileId,
          prompt: plan.filePrompt,
        });
        return;
      case "alerts":
        await runAlerts();
        return;
      case "workflow":
        await runWorkflowPreview({
          objective: plan.workflowObjective,
          period: plan.workflowPeriod,
          horizon: plan.workflowHorizon,
        });
        return;
    }
  };

  const handleApplyRunRecipe = (recipe: AiRunRecipe) => {
    const replayPlan = parseAiRunReplayPlan(recipe);
    if (!replayPlan) {
      toast.error("当前运行配方无法回填");
      return;
    }
    applyAiRunReplayPlan(replayPlan, {
      successMessage: `已载入 ${recipe.title}`,
    });
  };

  const handleRunRecipe = async (recipe: AiRunRecipe) => {
    const replayPlan = parseAiRunReplayPlan(recipe);
    if (!replayPlan) {
      toast.error("当前运行配方无法执行");
      return;
    }
    applyAiRunReplayPlan(replayPlan, { scroll: true });
    await executeAiRunReplayPlan(replayPlan);
  };

  const handleCreateAutomationRule = async (recipe: AiRunRecipe) => {
    const rule = createAutomationRuleFromRecipe(recipe);
    if (!rule) {
      toast.error("当前运行配方暂不支持转成自动化规则");
      return;
    }

    await saveAutomationRulesMutation.mutateAsync([rule, ...automationRules]);
    focusAutomationRule(rule.id);
  };

  const handleOpenAutomationRuleEditor = (recipe: AiRunRecipe) => {
    const rule = createAutomationRuleFromRecipe(recipe);
    if (!rule) {
      toast.error("当前运行配方暂不支持转成自动化规则");
      return;
    }

    setAutomationEditorSeed({
      key: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      rule,
    });
    scrollToSection("ai-automation-panel");
  };

  const handleCreateAutomationRuleSeed = async (input: {
    cardId: string;
    rule: AutomationRule;
  }) => {
    await persistWorkspaceAssets(
      appendAiMemoryFollowUpEvent(workspaceAssets, {
        cardId: input.cardId,
        action: "follow-up-automation",
        label: "已生成自动化规则",
        detail: input.rule.label,
      })
    );
    await saveAutomationRulesMutation.mutateAsync([
      input.rule,
      ...automationRules,
    ]);
    focusAutomationRule(input.rule.id);
    toast.success("已根据记忆卡片生成自动化规则，已定位到规则");
  };

  const handleRunAutomationRuleNow = async (ruleId: string) => {
    const job = await runAutomationRuleNowMutation.mutateAsync({ ruleId });
    if (job?.id) {
      focusAutomationJob(job.id, ruleId);
    }
    return job;
  };

  const handleOpenAutomationRuleEditorSeed = async (input: {
    cardId: string;
    rule: AutomationRule;
  }) => {
    await persistWorkspaceAssets(
      appendAiMemoryFollowUpEvent(workspaceAssets, {
        cardId: input.cardId,
        action: "follow-up-automation",
        label: "已载入规则编辑器",
        detail: input.rule.label,
      })
    );
    setAutomationEditorSeed({
      key: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      rule: input.rule,
    });
    scrollToSection("ai-automation-panel");
  };

  const handleDeleteRunRecipe = async (recipeId: string) => {
    await persistWorkspaceAssets(
      {
        ...workspaceAssets,
        runRecipes: workspaceAssets.runRecipes.filter(
          recipe => recipe.id !== recipeId
        ),
      },
      "运行配方已删除"
    );
  };

  const handleSaveRunRecipe = async (
    run: Pick<AiRunRecord, "feature" | "inputText">
  ) => {
    const recipe = createRunRecipeFromRun(run);
    if (!recipe) {
      toast.error("当前运行输入不支持保存为可重放配方");
      return;
    }
    await persistWorkspaceAssets(
      upsertRunRecipe(workspaceAssets, recipe),
      "运行配方已保存"
    );
  };

  const handleSaveMemoryCard = async (
    run: Pick<
      AiRunRecord,
      "id" | "feature" | "summary" | "responseText" | "createdAt"
    >
  ) => {
    const card = createAiMemoryCardFromRun(run);
    if (!card) {
      toast.error("当前运行没有可保存的文本内容");
      return;
    }

    await persistWorkspaceAssets(
      upsertAiMemoryCard(workspaceAssets, card),
      "已保存为记忆卡片"
    );
  };

  const handleSaveMemoryCardByRunId = async (runId: string) => {
    const run = runs.find(item => item.id === runId);
    if (!run) {
      toast.error("未找到对应的 AI 运行");
      return;
    }
    await handleSaveMemoryCard(run);
  };

  const handleApplyMemoryCard = (card: {
    title: string;
    summary: string;
    content: string;
  }) => {
    setMemoryReviewTargetCardId(null);
    setMemoryQuestion(
      `围绕记忆卡片「${card.title}」继续分析：${card.summary}\n请结合我最近的数据，说明这条记忆是否仍然成立，以及接下来最值得关注的变化。`
    );
    scrollToSection("ai-memory-file");
    toast.success(`已载入记忆卡片：${card.title}，已定位到问答区`);
  };

  const handleReviewMemoryCard = (card: {
    id?: string;
    title: string;
    summary: string;
    content: string;
    lastReviewedAt?: string | null;
  }) => {
    if (card.id) {
      setMemoryReviewTargetCardId(card.id);
    }
    setMemoryQuestion(
      `请复查记忆卡片「${card.title}」：${card.summary}\n结合我最近的数据，判断这条记忆现在是否仍成立；如果不再成立，请指出变化原因，并给出新的观察结论。${card.lastReviewedAt ? `\n上次复查时间：${card.lastReviewedAt}` : ""}`
    );
    scrollToSection("ai-memory-file");
    toast.success(`已载入复查问题：${card.title}，已定位到问答区`);
  };

  const handleClearMemoryReviewTarget = () => {
    setMemoryReviewTargetCardId(null);
  };

  const handleApplyMemoryToPlanning = async (card: {
    id: string;
    title: string;
    summary: string;
  }) => {
    setPlanHorizon("week");
    setPlanGoal(
      `围绕记忆卡片「${card.title}」的最新复查结论制定下一周计划：${card.summary}`
    );
    await persistWorkspaceAssets(
      appendAiMemoryFollowUpEvent(workspaceAssets, {
        cardId: card.id,
        action: "follow-up-planning",
        label: "已转成规划目标",
        detail: card.summary,
      })
    );
    scrollToSection("ai-review-planning");
    toast.success(`已把记忆卡片转成规划目标：${card.title}，已定位到规划区`);
  };

  const handleApplyMemoryToWorkflow = async (card: {
    id: string;
    title: string;
    summary: string;
    tags?: string[];
  }) => {
    const normalizedTags = (card.tags ?? []).map(tag =>
      tag.trim().toLowerCase()
    );
    setWorkflowPeriod("week");
    setWorkflowHorizon(
      normalizedTags.some(tag =>
        ["sleep", "alert", "automation", "workflow"].includes(tag)
      )
        ? "day"
        : "week"
    );
    setWorkflowObjective(
      `围绕记忆卡片「${card.title}」执行下一步动作：${card.summary}`
    );
    await persistWorkspaceAssets(
      appendAiMemoryFollowUpEvent(workspaceAssets, {
        cardId: card.id,
        action: "follow-up-workflow",
        label: "已转成工作流目标",
        detail: card.summary,
      })
    );
    scrollToSection("ai-alerts-workflow");
    toast.success(
      `已把记忆卡片转成工作流目标：${card.title}，已定位到工作流区`
    );
  };

  const handleApplyMemoryToRecordPreview = async (card: {
    id: string;
    title: string;
    summary: string;
    tags?: string[];
    lastReviewedAt?: string | null;
  }) => {
    const normalizedTags = (card.tags ?? [])
      .map(tag => tag.trim())
      .filter(Boolean);
    const autoDraftText = [
      `请基于刚完成复查的记忆卡片生成一份可确认的结构化草稿。`,
      `记忆标题：${card.title}`,
      `最新结论：${card.summary}`,
      normalizedTags.length > 0
        ? `相关标签：${normalizedTags.join(", ")}`
        : null,
      card.lastReviewedAt ? `最近复查：${card.lastReviewedAt}` : null,
      `优先生成一条自定义记录；如果结论中包含明确下一步，也可以补充一条待办/行动型记录。`,
    ]
      .filter(Boolean)
      .join("\n");

    setDraftText(autoDraftText);
    await persistWorkspaceAssets(
      appendAiMemoryFollowUpEvent(workspaceAssets, {
        cardId: card.id,
        action: "follow-up-record-preview",
        label: "已生成结构化草稿",
        detail: card.summary,
      })
    );
    scrollToSection("ai-natural-language-draft");
    await handleGeneratePreview(autoDraftText);
  };

  const handleToggleMemoryCardPinned = async (cardId: string) => {
    const nextCard = workspaceAssets.memoryCards.find(
      card => card.id === cardId
    );
    if (!nextCard) return;

    await persistWorkspaceAssets(
      {
        ...workspaceAssets,
        memoryCards: workspaceAssets.memoryCards.map(card =>
          card.id === cardId
            ? {
                ...card,
                pinned: !card.pinned,
                updatedAt: new Date().toISOString(),
              }
            : card
        ),
      },
      nextCard.pinned ? "已取消置顶记忆卡片" : "已置顶记忆卡片"
    );
  };

  const handleToggleMemoryCardArchived = async (cardId: string) => {
    const nextCard = workspaceAssets.memoryCards.find(
      card => card.id === cardId
    );
    if (!nextCard) return;

    await persistWorkspaceAssets(
      {
        ...workspaceAssets,
        memoryCards: workspaceAssets.memoryCards.map(card =>
          card.id === cardId
            ? {
                ...card,
                archived: !card.archived,
                updatedAt: new Date().toISOString(),
              }
            : card
        ),
      },
      nextCard.archived ? "已恢复记忆卡片" : "已归档记忆卡片"
    );
  };

  const handleDeleteMemoryCard = async (cardId: string) => {
    await persistWorkspaceAssets(
      {
        ...workspaceAssets,
        memoryCards: workspaceAssets.memoryCards.filter(
          card => card.id !== cardId
        ),
      },
      "记忆卡片已删除"
    );
  };

  const handleUpdateMemoryCardTags = async (cardId: string, tags: string[]) => {
    await persistWorkspaceAssets(
      updateAiMemoryCardTags(workspaceAssets, {
        cardId,
        tags,
      }),
      "记忆标签已更新"
    );
  };

  const handleMarkMemoryCardReviewed = async (cardId: string) => {
    await persistWorkspaceAssets(
      markAiMemoryCardReviewed(workspaceAssets, { cardId }),
      "已标记为完成复查"
    );
  };

  const handleApplyMemoryBulkAction = async (input: {
    cardIds: string[];
    action: AiMemoryBulkAction;
  }) => {
    if (input.cardIds.length === 0) return;

    const successMessageMap: Record<AiMemoryBulkAction, string> = {
      pin: `已批量置顶 ${input.cardIds.length} 张记忆卡片`,
      unpin: `已批量取消置顶 ${input.cardIds.length} 张记忆卡片`,
      archive: `已批量归档 ${input.cardIds.length} 张记忆卡片`,
      restore: `已批量恢复 ${input.cardIds.length} 张记忆卡片`,
    };

    await persistWorkspaceAssets(
      applyAiMemoryBulkAction(workspaceAssets, input),
      successMessageMap[input.action]
    );
  };

  const handleApplyMemoryManagementSuggestion = async (
    suggestion: AiMemoryManagementSuggestion
  ) => {
    const targetCard = workspaceAssets.memoryCards.find(
      card => card.id === suggestion.cardId
    );
    if (!targetCard) {
      toast.error("未找到对应的记忆卡片");
      return;
    }

    await persistWorkspaceAssets(
      {
        ...workspaceAssets,
        memoryCards: workspaceAssets.memoryCards.map(card =>
          card.id === suggestion.cardId
            ? {
                ...card,
                pinned: suggestion.action === "pin" ? true : card.pinned,
                archived:
                  suggestion.action === "archive" ? true : card.archived,
                updatedAt: new Date().toISOString(),
              }
            : card
        ),
      },
      suggestion.action === "pin"
        ? "已按建议置顶记忆卡片"
        : "已按建议归档记忆卡片"
    );
  };

  const handleApplyAllMemoryManagementSuggestions = async (
    suggestions: AiMemoryManagementSuggestion[]
  ) => {
    if (suggestions.length === 0) return;

    await persistWorkspaceAssets(
      applyAiMemoryManagementSuggestions(workspaceAssets, suggestions),
      `已批量执行 ${suggestions.length} 条整理建议`
    );
  };

  const handleSaveMemorySuggestion = async (suggestion: {
    sourceType: "run" | "record";
    sourceRunId?: string;
    sourceRecordId?: number;
  }) => {
    if (suggestion.sourceType === "run" && suggestion.sourceRunId) {
      await handleSaveMemoryCardByRunId(suggestion.sourceRunId);
      return;
    }

    if (
      suggestion.sourceType === "record" &&
      suggestion.sourceRecordId != null
    ) {
      const record = customRecords.find(
        item => item.id === suggestion.sourceRecordId
      );
      if (!record) {
        toast.error("未找到对应的自定义记录");
        return;
      }

      const parsedNotes = parseStructuredCustomRecordNotes(record.notes);
      const matchedTemplate =
        customRecordTemplates.find(
          template => template.id === parsedNotes.meta?.templateId
        ) ?? null;
      const card = createAiMemoryCardFromCustomRecord({
        id: record.id,
        date: record.date,
        title: record.title,
        recordType: record.recordType,
        value: record.value,
        unit: record.unit,
        tags: record.tags,
        plainNotes: parsedNotes.plainNotes,
        templateName:
          matchedTemplate?.name ?? parsedNotes.meta?.templateName ?? null,
        structuredFields: summarizeStructuredTemplateFields(
          matchedTemplate,
          parsedNotes.meta?.fieldValues ?? null
        ),
        createdAt:
          record.createdAt instanceof Date
            ? record.createdAt.toISOString()
            : String(record.createdAt),
      });

      await persistWorkspaceAssets(
        upsertAiMemoryCard(workspaceAssets, card),
        "已保存为记忆卡片"
      );
    }
  };

  const handleReuseRunInput = (run: AiRunRecord) => {
    const replayPlan = parseAiRunReplayPlan(run);
    if (!replayPlan) {
      toast.error("当前运行不支持回填输入");
      return;
    }
    applyAiRunReplayPlan(replayPlan, {
      successMessage: `已回填 ${formatFeatureLabel(run.feature)} 的输入`,
    });
  };

  const handleRerunRun = async (run: AiRunRecord) => {
    const replayPlan = parseAiRunReplayPlan(run);
    if (!replayPlan) {
      toast.error("当前运行不支持重跑");
      return;
    }
    applyAiRunReplayPlan(replayPlan, { scroll: true });
    await executeAiRunReplayPlan(replayPlan);
  };

  const handleSaveDraftInboxItem = async () => {
    if (!draftText.trim()) {
      toast.error("请先输入一段草稿，再加入 Inbox");
      return;
    }

    await persistWorkspaceAssets(
      upsertDraftInboxItem(
        workspaceAssets,
        createDraftInboxItem(draftText.trim())
      ),
      "草稿已加入 Inbox"
    );
  };

  const handleApplyDraftInboxItem = (item: AiDraftInboxItem) => {
    setDraftText(item.content);
    scrollToSection("ai-natural-language-draft");
    toast.success(`已载入 ${item.title}`);
  };

  const handlePreviewDraftInboxItem = async (item: AiDraftInboxItem) => {
    setDraftText(item.content);
    await previewMutation.mutateAsync({
      text: item.content,
    });
    scrollToSection("ai-pending-preview");
  };

  const handleDeleteDraftInboxItem = async (itemId: string) => {
    await persistWorkspaceAssets(
      {
        ...workspaceAssets,
        draftInboxItems: workspaceAssets.draftInboxItems.filter(
          item => item.id !== itemId
        ),
      },
      "Inbox 草稿已删除"
    );
  };

  const handleRetryAutomationRule = async (ruleId: string) => {
    await runAutomationRuleNowMutation.mutateAsync({ ruleId });
  };

  const handleApplyPromptPreset = (preset: AiPromptPreset) => {
    switch (preset.target) {
      case "inbox":
        setDraftText(preset.content);
        break;
      case "review-focus":
        setReviewFocus(preset.content);
        break;
      case "plan-goal":
        setPlanGoal(preset.content);
        break;
      case "memory-question":
        setMemoryQuestion(preset.content);
        break;
      case "file-prompt":
        setFilePrompt(preset.content);
        break;
      case "file-question":
        setFileQuestion(preset.content);
        break;
      case "workflow-objective":
        setWorkflowObjective(preset.content);
        break;
    }
    toast.success(`已填入${preset.title}`);
  };

  const handleDeletePromptPreset = async (presetId: string) => {
    await persistWorkspaceAssets(
      {
        ...workspaceAssets,
        promptPresets: workspaceAssets.promptPresets.filter(
          preset => preset.id !== presetId
        ),
      },
      "提示词已删除"
    );
  };

  const handleDeletePreviewTemplate = async (templateId: string) => {
    await persistWorkspaceAssets(
      {
        ...workspaceAssets,
        previewTemplates: workspaceAssets.previewTemplates.filter(
          template => template.id !== templateId
        ),
      },
      "模板已删除"
    );
  };

  const handleSavePromptPreset = async (
    run: Pick<AiRunRecord, "feature" | "inputText">
  ) => {
    const preset = createPromptPresetFromRun(run);
    if (!preset) {
      toast.error("当前草稿没有可复用的原始输入，无法保存为提示词");
      return;
    }
    await persistWorkspaceAssets(
      upsertPromptPreset(workspaceAssets, preset),
      "提示词已保存"
    );
  };

  const handleSavePreviewTemplate = async (input: {
    run: Pick<
      AiRunRecord,
      "feature" | "summary" | "warnings" | "followUpQuestions" | "operations"
    >;
    selectedOperationIndexes: number[];
    preview: Pick<
      AiRunRecord,
      "summary" | "warnings" | "followUpQuestions" | "operations"
    >;
  }) => {
    const template = createPreviewTemplateFromRun(
      {
        ...input.run,
        summary: input.preview.summary,
        warnings: input.preview.warnings,
        followUpQuestions: input.preview.followUpQuestions,
        operations: input.preview.operations,
      },
      input.preview.operations.map((_operation, index) => index)
    );
    if (!template) {
      toast.error("请至少选择一条操作后再保存模板");
      return;
    }
    await persistWorkspaceAssets(
      upsertPreviewTemplate(workspaceAssets, template),
      "模板已保存"
    );
  };

  const handleApplyPreviewTemplate = async (template: AiPreviewTemplate) => {
    if (!activePreview) {
      toast.error("请先打开一个待确认草稿，再应用模板");
      return;
    }
    await updatePreviewMutation.mutateAsync({
      runId: activePreview.id,
      preview: template.preview,
    });
  };

  const handleSaveArtifact = async (
    run: AiRunRecord,
    title: string,
    content: string
  ) => {
    const payload = buildAiArtifactRecordPayload({
      run,
      title,
      content,
    });
    const savedRecord = await saveArtifactMutation.mutateAsync({
      date: getTodayDateString(),
      ...payload,
    });

    if (typeof savedRecord?.id === "number") {
      toast.success(
        `步骤内容已保存到自定义记录：${payload.title}，正在打开记录`
      );
      setLocation(buildCustomRecordsHref({ recordId: savedRecord.id }));
      return;
    }

    toast.success("步骤内容已保存到自定义记录");
  };

  const handleSaveArtifactFile = async (
    run: AiRunRecord,
    title: string,
    content: string
  ) => {
    const artifactFile = buildAiArtifactFileUploadInput({
      run,
      title,
      content,
    });
    if (!artifactFile.ok) {
      toast.error(artifactFile.error);
      return;
    }

    const result = await saveArtifactFileMutation.mutateAsync(
      artifactFile.input
    );
    toast.success("步骤内容已保存为文件附件，正在打开文件");
    setLocation(`/files?fileId=${result.id}`);
  };

  const handleOpenAiPlaybookAction = (href: string) => {
    setLocation(href);
  };

  const handleToggleAiPlaybookFavorite = (actionId: string) => {
    const nextFavoriteIds = toggleAiPlaybookFavoriteId(
      aiPlaybookFavoriteIds,
      actionId,
      aiPlaybookActionIds
    );
    const serialized = serializeAiPlaybookFavoriteIds(
      nextFavoriteIds,
      aiPlaybookActionIds
    );

    setAiPlaybookFavoriteIds(nextFavoriteIds);
    utils.settings.get.setData({ key: AI_PLAYBOOK_FAVORITES_KEY }, serialized);
    savePlaybookFavoritesSettingMutation.mutate({
      key: AI_PLAYBOOK_FAVORITES_KEY,
      value: serialized,
    });
  };

  const persistAiPlaybookRoutines = (
    nextRoutines: readonly AiPlaybookRoutine[],
    successMessage?: string
  ) => {
    const previousRoutines = aiPlaybookRoutines;
    const previousSerialized = serializeAiPlaybookRoutines(previousRoutines, {
      validIds: aiPlaybookActionIds,
    });
    const serialized = serializeAiPlaybookRoutines(nextRoutines, {
      validIds: aiPlaybookActionIds,
    });
    const normalized = parseAiPlaybookRoutines(serialized, {
      validIds: aiPlaybookActionIds,
    });

    aiPlaybookRoutinesRollbackRef.current = {
      previousRoutines,
      previousSerialized,
      pendingSerialized: serialized,
    };
    setAiPlaybookRoutines(normalized);
    utils.settings.get.setData({ key: AI_PLAYBOOK_ROUTINES_KEY }, serialized);
    savePlaybookRoutinesSettingMutation.mutate({
      key: AI_PLAYBOOK_ROUTINES_KEY,
      value: serialized,
    });
    if (successMessage) toast.success(successMessage);
  };

  const handleUpsertAiPlaybookRoutine = (input: AiPlaybookRoutineInput) => {
    persistAiPlaybookRoutines(
      upsertAiPlaybookRoutine(aiPlaybookRoutines, input, {
        validIds: aiPlaybookActionIds,
      }),
      "已保存 AI 例程"
    );
  };

  const handleToggleAiPlaybookRoutine = (routineId: string) => {
    persistAiPlaybookRoutines(
      toggleAiPlaybookRoutine(aiPlaybookRoutines, routineId, {
        validIds: aiPlaybookActionIds,
      })
    );
  };

  const handleDeleteAiPlaybookRoutine = (routineId: string) => {
    persistAiPlaybookRoutines(
      deleteAiPlaybookRoutine(aiPlaybookRoutines, routineId, {
        validIds: aiPlaybookActionIds,
      }),
      "已删除 AI 例程"
    );
  };

  const handleReplaceAiPlaybookRoutines = (
    routines: readonly AiPlaybookRoutine[]
  ) => {
    persistAiPlaybookRoutines(routines, "已替换 AI 例程");
  };

  const handleMergeAiPlaybookRoutines = (
    routines: readonly AiPlaybookRoutine[]
  ) => {
    persistAiPlaybookRoutines(
      mergeAiPlaybookRoutines(aiPlaybookRoutines, routines, {
        validIds: aiPlaybookActionIds,
      }),
      "已合并 AI 例程"
    );
  };

  const handleMoveAiPlaybookRoutine = (
    routineId: string,
    direction: "up" | "down"
  ) => {
    persistAiPlaybookRoutines(
      moveAiPlaybookRoutine(aiPlaybookRoutines, routineId, direction, {
        validIds: aiPlaybookActionIds,
      })
    );
  };

  const handleDuplicateAiPlaybookRoutine = (routineId: string) => {
    persistAiPlaybookRoutines(
      duplicateAiPlaybookRoutine(aiPlaybookRoutines, routineId, {
        validIds: aiPlaybookActionIds,
      }),
      "已复制 AI 例程"
    );
  };

  const handleToggleAiPlaybookRoutineArchived = (routineId: string) => {
    persistAiPlaybookRoutines(
      toggleAiPlaybookRoutineArchived(aiPlaybookRoutines, routineId, {
        validIds: aiPlaybookActionIds,
      })
    );
  };

  const persistAiPlaybookRoutineProgress = (
    nextProgress: readonly AiPlaybookRoutineProgressEntry[],
    successMessage?: string
  ) => {
    const previousProgress = aiPlaybookRoutineProgress;
    const previousSerialized = serializeAiPlaybookRoutineProgress(
      previousProgress,
      {
        validIds: aiPlaybookActionIds,
        routines: aiPlaybookRoutines,
      }
    );
    const serialized = serializeAiPlaybookRoutineProgress(nextProgress, {
      validIds: aiPlaybookActionIds,
      routines: aiPlaybookRoutines,
    });
    const normalized = parseAiPlaybookRoutineProgress(serialized, {
      validIds: aiPlaybookActionIds,
      routines: aiPlaybookRoutines,
    });

    aiPlaybookRoutineProgressRollbackRef.current = {
      previousProgress,
      previousSerialized,
      pendingSerialized: serialized,
    };
    setAiPlaybookRoutineProgress(normalized);
    utils.settings.get.setData(
      { key: AI_PLAYBOOK_ROUTINE_PROGRESS_KEY },
      serialized
    );
    savePlaybookRoutineProgressSettingMutation.mutate({
      key: AI_PLAYBOOK_ROUTINE_PROGRESS_KEY,
      value: serialized,
    });
    if (successMessage) toast.success(successMessage);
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
      }),
      "已重置今日 AI 例程进度"
    );
  };

  const persistAiRecommendationDismissals = (
    nextDismissals: readonly AiPlaybookRecommendationDismissal[]
  ) => {
    const previousDismissals = aiRecommendationDismissals;
    const previousSerialized = serializeAiPlaybookRecommendationDismissals(
      previousDismissals,
      { validIds: aiPlaybookActionIds }
    );
    const serialized = serializeAiPlaybookRecommendationDismissals(
      nextDismissals,
      { validIds: aiPlaybookActionIds }
    );

    const normalized = parseAiPlaybookRecommendationDismissals(serialized, {
      validIds: aiPlaybookActionIds,
    });

    recommendationDismissalsRollbackRef.current = {
      previousDismissals,
      previousSerialized,
      pendingSerialized: serialized,
    };
    setAiRecommendationDismissals(normalized);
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
    const messageByPreset: Record<
      AiPlaybookRecommendationSnoozePreset,
      string
    > = {
      day: "已将该 AI 推荐隐藏 1 天",
      week: "已将该 AI 推荐隐藏 7 天",
      forever: "已将该 AI 推荐设为不再推荐",
    };
    toast.success(messageByPreset[preset]);
  };

  const handleResetAiRecommendationSnoozes = () => {
    persistAiRecommendationDismissals([]);
    toast.success("已恢复 AI 推荐");
  };

  const persistAiRecommendationFeedbacks = (
    nextFeedbacks: readonly AiPlaybookRecommendationFeedback[]
  ) => {
    const previousFeedbacks = aiRecommendationFeedbacks;
    const previousSerialized = serializeAiPlaybookRecommendationFeedbacks(
      previousFeedbacks,
      { validIds: aiPlaybookActionIds }
    );
    const serialized = serializeAiPlaybookRecommendationFeedbacks(
      nextFeedbacks,
      { validIds: aiPlaybookActionIds }
    );
    const normalized = parseAiPlaybookRecommendationFeedbacks(serialized, {
      validIds: aiPlaybookActionIds,
    });

    recommendationFeedbacksRollbackRef.current = {
      previousFeedbacks,
      previousSerialized,
      pendingSerialized: serialized,
    };
    setAiRecommendationFeedbacks(normalized);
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
    toast.success(
      `已记录反馈：${getAiPlaybookRecommendationFeedbackLabel(reason)}`
    );
  };

  const handleResetAiRecommendationFeedbacks = () => {
    persistAiRecommendationFeedbacks(
      clearAiPlaybookRecommendationFeedbacks(aiRecommendationFeedbacks, {
        validIds: aiPlaybookActionIds,
      })
    );
    toast.success("已重置 AI 推荐反馈");
  };

  const persistAiCustomRecommendationRules = (
    nextRules: readonly AiPlaybookCustomRecommendationRule[],
    successMessage?: string
  ) => {
    const previousRules = aiCustomRecommendationRules;
    const previousSerialized = serializeAiPlaybookCustomRecommendationRules(
      previousRules,
      {
        validIds: aiPlaybookActionIds,
      }
    );
    const serialized = serializeAiPlaybookCustomRecommendationRules(nextRules, {
      validIds: aiPlaybookActionIds,
    });
    const normalized = parseAiPlaybookCustomRecommendationRules(serialized, {
      validIds: aiPlaybookActionIds,
    });

    customRecommendationRulesRollbackRef.current = {
      previousRules,
      previousSerialized,
      pendingSerialized: serialized,
    };
    setAiCustomRecommendationRules(normalized);
    utils.settings.get.setData(
      { key: AI_PLAYBOOK_CUSTOM_RECOMMENDATION_RULES_KEY },
      serialized
    );
    saveCustomRecommendationRulesSettingMutation.mutate({
      key: AI_PLAYBOOK_CUSTOM_RECOMMENDATION_RULES_KEY,
      value: serialized,
    });
    if (successMessage) toast.success(successMessage);
  };

  const handleUpsertAiCustomRecommendationRule = (
    input: AiPlaybookCustomRecommendationRuleInput
  ) => {
    persistAiCustomRecommendationRules(
      upsertAiPlaybookCustomRecommendationRule(
        aiCustomRecommendationRules,
        input,
        { validIds: aiPlaybookActionIds }
      ),
      "已保存自定义推荐规则"
    );
  };

  const handleToggleAiCustomRecommendationRule = (ruleId: string) => {
    persistAiCustomRecommendationRules(
      toggleAiPlaybookCustomRecommendationRule(
        aiCustomRecommendationRules,
        ruleId,
        { validIds: aiPlaybookActionIds }
      )
    );
  };

  const handleDeleteAiCustomRecommendationRule = (ruleId: string) => {
    persistAiCustomRecommendationRules(
      deleteAiPlaybookCustomRecommendationRule(
        aiCustomRecommendationRules,
        ruleId,
        { validIds: aiPlaybookActionIds }
      ),
      "已删除自定义推荐规则"
    );
  };

  const handleReplaceAiCustomRecommendationRules = (
    rules: readonly AiPlaybookCustomRecommendationRule[]
  ) => {
    persistAiCustomRecommendationRules(rules, "已替换自定义推荐规则");
  };

  const handleMergeAiCustomRecommendationRules = (
    rules: readonly AiPlaybookCustomRecommendationRule[]
  ) => {
    persistAiCustomRecommendationRules(
      mergeAiPlaybookCustomRecommendationRules(
        aiCustomRecommendationRules,
        rules,
        {
          validIds: aiPlaybookActionIds,
        }
      ),
      "已合并自定义推荐规则"
    );
  };

  const persistAiRunLogPresets = (
    nextPresets: Parameters<typeof serializeAiRunLogPresets>[0],
    successMessage: string
  ) => {
    const previousSerialized = aiRunLogPresetsQuery.data;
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
    toast.success(successMessage);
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
      ),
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

  const handleDeleteAiRunLogPreset = (presetId: string) => {
    persistAiRunLogPresets(
      removeAiRunLogPreset(aiRunLogPresets, presetId),
      "已删除运行日志预设"
    );
  };

  const handleToggleAiRunLogPresetPinned = (presetId: string) => {
    const preset = aiRunLogPresets.find(item => item.id === presetId) ?? null;
    persistAiRunLogPresets(
      toggleAiRunLogPresetPinned(aiRunLogPresets, presetId),
      preset?.pinned ? "已取消固定运行日志预设" : "已固定运行日志预设"
    );
  };

  const handleOpenAiRunLogPreset = (presetId: string) => {
    persistAiRunLogPresets(
      markAiRunLogPresetOpened(aiRunLogPresets, presetId),
      "已记录运行日志预设打开情况"
    );
  };

  const handleCleanupStaleAiRunLogPresets = () => {
    const nextPresets = removeStaleAiRunLogPresets(aiRunLogPresets);
    const removedCount = aiRunLogPresets.length - nextPresets.length;
    if (removedCount <= 0) return;
    persistAiRunLogPresets(
      nextPresets,
      `已清理 ${removedCount} 个长期未用的运行日志预设，已定位到维护结果`
    );
  };

  const handleMergeDuplicateAiRunLogPresets = () => {
    const nextPresets = mergeAiRunLogPresetDuplicateGroups(aiRunLogPresets);
    const mergedCount = aiRunLogPresets.length - nextPresets.length;
    if (mergedCount <= 0) return;
    persistAiRunLogPresets(
      nextPresets,
      `已合并 ${mergedCount} 个重复运行日志预设，已定位到维护结果`
    );
  };

  const persistAiRunLogPresetRecommendationDismissals = (
    nextDismissals: Parameters<
      typeof serializeAiRunLogPresetRecommendationDismissals
    >[0]
  ) => {
    const previousSerialized = aiRunLogPresetRecommendationDismissalsQuery.data;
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

  if (loading) {
    return (
      <div className="px-6 py-10 text-sm text-muted-foreground">
        页面加载中...
      </div>
    );
  }

  return (
    <div className="pb-24 lg:pb-8">
      <div className="relative overflow-hidden glow-indigo">
        <div className="relative px-6 lg:px-8 pt-8 pb-6">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight flex items-center gap-2">
              <Bot className="text-sky-500" size={24} />
              AI Agent
            </h1>
            <p className="text-muted-foreground mt-1 text-sm lg:text-base max-w-2xl">
              配置本地或远程 OpenAI-compatible
              模型，生成结构化草稿，确认写入，并对 AI 写入执行撤销。
            </p>
          </motion.div>
        </div>
      </div>

      <div className="px-4 lg:px-8 space-y-6">
        <Suspense
          fallback={
            <SectionFallback
              title="Inbox 工作台"
              description="正在加载待处理事项..."
            />
          }
        >
          <AiWorkbenchPanel
            runs={runs}
            jobs={automationJobs}
            files={files}
            draftInboxItems={workspaceAssets.draftInboxItems}
            isPreviewingDraftInboxItem={previewMutation.isPending}
            isRetryingAutomationRule={runAutomationRuleNowMutation.isPending}
            onOpenRun={handleWorkbenchOpenRun}
            onSelectFile={handleWorkbenchSelectFile}
            onApplyDraftInboxItem={handleApplyDraftInboxItem}
            onPreviewDraftInboxItem={item =>
              void handlePreviewDraftInboxItem(item)
            }
            onDeleteDraftInboxItem={itemId =>
              void handleDeleteDraftInboxItem(itemId)
            }
            onRetryAutomationRule={ruleId =>
              void handleRetryAutomationRule(ruleId)
            }
            onJumpToFiles={() => scrollToSection("ai-memory-file")}
            onJumpToAutomation={() => scrollToSection("ai-automation-panel")}
            runLogPresets={aiRunLogPresets}
            onSaveRunLogPreset={handleSaveAiRunLogPreset}
            onOpenRunLogPreset={handleOpenAiRunLogPreset}
            dismissedRunLogPresetRecommendationKeys={
              dismissedAiRunLogPresetRecommendationKeys
            }
            onDismissRunLogPresetRecommendation={
              handleDismissAiRunLogPresetRecommendation
            }
            isSavingRunLogPreset={saveRunLogPresetsSettingMutation.isPending}
          />
        </Suspense>

        <AiPlaybookCenter
          actions={aiPlaybookActions}
          favoriteActionIds={aiPlaybookFavoriteIds}
          recommendedActions={aiPlaybookRecommendations}
          recommendationDiagnostics={aiPlaybookRecommendationDiagnostics}
          hiddenRecommendationCount={hiddenAiPlaybookRecommendationCount}
          recommendationFeedbackCount={aiRecommendationFeedbacks.length}
          routines={aiPlaybookRoutines}
          routineProgressSummaries={aiPlaybookRoutineProgressSummaries}
          routineMomentum={aiPlaybookRoutineMomentum}
          routineDiagnostics={aiPlaybookRoutineDiagnostics}
          customRecommendationRules={aiCustomRecommendationRules}
          customRecommendationRuleEvaluations={
            aiCustomRecommendationRuleEvaluations
          }
          onOpenAction={handleOpenAiPlaybookAction}
          onToggleFavorite={handleToggleAiPlaybookFavorite}
          onUpsertRoutine={handleUpsertAiPlaybookRoutine}
          onToggleRoutine={handleToggleAiPlaybookRoutine}
          onDeleteRoutine={handleDeleteAiPlaybookRoutine}
          onReplaceRoutines={handleReplaceAiPlaybookRoutines}
          onMergeRoutines={handleMergeAiPlaybookRoutines}
          onCompleteRoutineStep={handleCompleteAiPlaybookRoutineStep}
          onResetRoutineProgress={handleResetAiPlaybookRoutineProgress}
          onMoveRoutine={handleMoveAiPlaybookRoutine}
          onDuplicateRoutine={handleDuplicateAiPlaybookRoutine}
          onToggleRoutineArchived={handleToggleAiPlaybookRoutineArchived}
          onUpsertCustomRecommendationRule={
            handleUpsertAiCustomRecommendationRule
          }
          onToggleCustomRecommendationRule={
            handleToggleAiCustomRecommendationRule
          }
          onDeleteCustomRecommendationRule={
            handleDeleteAiCustomRecommendationRule
          }
          onReplaceCustomRecommendationRules={
            handleReplaceAiCustomRecommendationRules
          }
          onMergeCustomRecommendationRules={
            handleMergeAiCustomRecommendationRules
          }
          onSnoozeRecommendation={handleSnoozeAiRecommendation}
          onResetRecommendationSnoozes={handleResetAiRecommendationSnoozes}
          onFeedbackRecommendation={handleFeedbackAiRecommendation}
          onResetRecommendationFeedbacks={handleResetAiRecommendationFeedbacks}
        />

        <div
          id="ai-approval-inbox"
          ref={registerScrollTarget("ai-approval-inbox")}
        >
          <Suspense
            fallback={
              <SectionFallback
                title="待审批列表"
                description="正在加载批量审批面板..."
              />
            }
          >
            <AiApprovalInboxPanel
              runs={runs}
              activeRunId={activeRunId}
              learningState={learningCenterQuery.data ?? null}
              isBatchConfirming={batchConfirmMutation.isPending}
              isBatchSavingRecords={batchSaveRunsMutation.isPending}
              isBatchSavingRecipes={saveAssetsSettingMutation.isPending}
              isApprovingLearningDraft={
                approveLearningPlanDraftMutation.isPending
              }
              isActivatingLearningDraft={
                activateLearningPlanDraftMutation.isPending
              }
              isResolvingLearningGovernanceAction={
                resolveLearningGovernanceActionMutation.isPending
              }
              isApplyingLearningAutomationRecommendation={
                applyLearningAutomationRecommendationMutation.isPending
              }
              isUndoingLearningAutomationRecommendation={
                undoLearningAutomationRecommendationMutation.isPending
              }
              onOpenRun={handleWorkbenchOpenRun}
              onOpenLearningCenter={() =>
                scrollToSection("ai-learning-plan-center")
              }
              onConfirmRuns={handleBatchConfirmRuns}
              onSaveRunsAsRecords={handleBatchSaveRunsAsRecords}
              onSaveRunsAsRecipes={handleBatchSaveRunsAsRecipes}
              onApproveLearningDraft={draftId =>
                approveLearningPlanDraftMutation.mutateAsync({
                  draftId,
                  idempotencyKey:
                    createClientIdempotencyKey("learning-approve"),
                })
              }
              onActivateLearningDraft={draftId =>
                activateLearningPlanDraftMutation.mutateAsync({
                  draftId,
                  idempotencyKey:
                    createClientIdempotencyKey("learning-activate"),
                })
              }
              onResolveLearningGovernanceAction={(actionId, outcome) =>
                resolveLearningGovernanceActionMutation.mutateAsync({
                  actionId,
                  outcome,
                  idempotencyKey: createClientIdempotencyKey(
                    "learning-governance"
                  ),
                })
              }
              onApplyLearningAutomationRecommendation={recommendationId =>
                applyLearningAutomationRecommendationMutation.mutateAsync({
                  recommendationId,
                  idempotencyKey: createClientIdempotencyKey(
                    "learning-apply-automation"
                  ),
                })
              }
              onUndoLearningAutomationRecommendation={recommendationId =>
                undoLearningAutomationRecommendationMutation.mutateAsync({
                  recommendationId,
                  idempotencyKey: createClientIdempotencyKey(
                    "learning-undo-automation"
                  ),
                })
              }
            />
          </Suspense>
        </div>

        <AiProviderConfigPanel
          form={form}
          setForm={setForm}
          importDialogOpen={importConfigDialogOpen}
          handleImportDialogOpenChange={handleImportConfigDialogOpenChange}
          importJson={importConfigJson}
          importMode={importConfigMode}
          importPreview={importConfigPreview}
          importImpact={importConfigImpact}
          importError={importConfigError}
          handleImportJsonChange={handleImportConfigJsonChange}
          handleImportModeChange={handleImportConfigModeChange}
          editingProfileId={editingProfileId}
          isNewDraft={editingProfileId === NEW_AI_PROVIDER_PROFILE_ID}
          profiles={providerProfiles}
          runs={runs}
          routingPreferences={routingPreferences}
          unassignedRoutingScopes={unassignedRoutingScopes}
          providerSetupHint={providerSetupHint}
          providerValidationSummary={providerValidationSummary}
          handleCreateNewProviderDraft={handleCreateNewProviderDraft}
          handleSelectProviderProfile={handleSelectProviderProfile}
          handleSetPrimaryProvider={handleSetPrimaryProvider}
          handleCloneProviderProfile={handleCloneProviderProfile}
          handleFillUnassignedRouting={handleFillUnassignedRouting}
          handleClearProfileRouting={handleClearProfileRouting}
          handleToggleFallbackProvider={handleToggleFallbackProvider}
          handleDeleteProviderProfile={handleDeleteProviderProfile}
          handleExportProviderConfigPackage={handleExportProviderConfigPackage}
          handleImportProviderConfigPackage={handleImportProviderConfigPackage}
          handleQuickAssignRouting={handleQuickAssignRouting}
          handleRoutingPreferenceChange={handleRoutingPreferenceChange}
          handleApplyRoutingPreset={handleApplyRoutingPreset}
          handleResetRoutingPreferences={handleResetRoutingPreferences}
          handleCopyProviderSetupReport={handleCopyProviderSetupReport}
          handleCopyProviderSetupJson={handleCopyProviderSetupJson}
          handleCopyProviderConnectionTestPlan={
            handleCopyProviderConnectionTestPlan
          }
          handleCopyProviderTroubleshootingPrompt={
            handleCopyProviderTroubleshootingPrompt
          }
          handleConfigSubmit={handleConfigSubmit}
          handleTestConnection={handleTestConnection}
          runLogPresets={aiRunLogPresets}
          onSaveRunLogPreset={handleSaveAiRunLogPreset}
          isSavingRunLogPreset={saveRunLogPresetsSettingMutation.isPending}
          saveConfigPending={saveConfigMutation.isPending}
          testConnectionPending={testConnectionMutation.isPending}
        />

        <Card
          id="ai-natural-language-draft"
          ref={registerScrollTarget("ai-natural-language-draft")}
          className="glass-card border-0"
        >
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Wand2 size={18} className="text-indigo-500" />
              自然语言草稿
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pb-5">
            <Textarea
              value={draftText}
              onChange={event => setDraftText(event.target.value)}
              rows={6}
              placeholder="把今天/昨天/这周的记录直接写出来，AI 会先生成结构化草稿，再等你确认写入。"
            />

            <div className="flex flex-wrap gap-2">
              {QUICK_PROMPTS.map(prompt => (
                <Button
                  key={prompt}
                  size="sm"
                  variant="outline"
                  onClick={() => setDraftText(prompt)}
                >
                  {prompt.length > 18 ? `${prompt.slice(0, 18)}...` : prompt}
                </Button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => void handleGeneratePreview()}
                disabled={previewMutation.isPending}
              >
                <Sparkles />
                {previewMutation.isPending ? "生成中..." : "生成草稿"}
              </Button>
              <Button
                variant="outline"
                onClick={() => void handleSaveDraftInboxItem()}
                disabled={saveAssetsSettingMutation.isPending}
              >
                <Save />
                加入 Inbox
              </Button>
              <p className="text-xs text-muted-foreground self-center">
                当前只做 preview {"->"} confirm {"->"}{" "}
                undo，不会直接黑盒写入；输入也会自动按当前用户保留。
              </p>
            </div>
          </CardContent>
        </Card>

        <div
          id="ai-workspace-assets"
          ref={registerScrollTarget("ai-workspace-assets")}
        >
          <Suspense
            fallback={
              <SectionFallback
                title="AI 资产"
                description="正在加载提示词与模板..."
              />
            }
          >
            <AiWorkspacePanel
              workspaceAssets={workspaceAssets}
              runRecipes={workspaceAssets.runRecipes}
              promptPresets={workspaceAssets.promptPresets}
              previewTemplates={workspaceAssets.previewTemplates}
              memoryCards={workspaceAssets.memoryCards}
              memorySuggestions={memorySuggestions}
              memoryManagementSuggestions={memoryManagementSuggestions}
              memoryReviewSuggestions={memoryReviewSuggestions}
              memoryFollowUpSuggestions={memoryFollowUpSuggestions}
              memoryTimelineItems={memoryTimelineItems}
              automationRules={automationRules}
              runs={runs}
              isRunningRecipe={
                previewMutation.isPending ||
                planningMutation.isPending ||
                previewFileMutation.isPending ||
                fileWorkflowMutation.isPending ||
                workflowMutation.isPending ||
                streamingReview ||
                streamingMemory ||
                streamingFile ||
                streamingFileQuestion ||
                streamingAlerts
              }
              isCreatingAutomationRule={saveAutomationRulesMutation.isPending}
              isSavingWorkspaceAssets={saveAssetsSettingMutation.isPending}
              canApplyTemplate={Boolean(activePreview)}
              isApplyingTemplate={updatePreviewMutation.isPending}
              onApplyRunRecipe={handleApplyRunRecipe}
              onRunRecipe={recipe => void handleRunRecipe(recipe)}
              onCreateAutomationRule={recipe =>
                void handleCreateAutomationRule(recipe)
              }
              onOpenAutomationRuleEditor={handleOpenAutomationRuleEditor}
              onDeleteRunRecipe={recipeId =>
                void handleDeleteRunRecipe(recipeId)
              }
              onApplyPromptPreset={handleApplyPromptPreset}
              onDeletePromptPreset={presetId =>
                void handleDeletePromptPreset(presetId)
              }
              onApplyPreviewTemplate={template =>
                void handleApplyPreviewTemplate(template)
              }
              onDeletePreviewTemplate={templateId =>
                void handleDeletePreviewTemplate(templateId)
              }
              onApplyMemoryCard={handleApplyMemoryCard}
              onOpenRun={handleWorkbenchOpenRun}
              onToggleMemoryCardPinned={cardId =>
                void handleToggleMemoryCardPinned(cardId)
              }
              onToggleMemoryCardArchived={cardId =>
                void handleToggleMemoryCardArchived(cardId)
              }
              onDeleteMemoryCard={cardId => void handleDeleteMemoryCard(cardId)}
              onUpdateMemoryCardTags={(cardId, tags) =>
                void handleUpdateMemoryCardTags(cardId, tags)
              }
              onApplyMemoryBulkAction={input =>
                void handleApplyMemoryBulkAction(input)
              }
              onReviewMemoryCard={handleReviewMemoryCard}
              onMarkMemoryCardReviewed={cardId =>
                void handleMarkMemoryCardReviewed(cardId)
              }
              onApplyMemoryToPlanning={handleApplyMemoryToPlanning}
              onApplyMemoryToWorkflow={handleApplyMemoryToWorkflow}
              onApplyMemoryToRecordPreview={card =>
                void handleApplyMemoryToRecordPreview(card)
              }
              onCreateMemoryAutomationRule={input =>
                void handleCreateAutomationRuleSeed(input)
              }
              onOpenMemoryAutomationRuleEditor={input =>
                void handleOpenAutomationRuleEditorSeed(input)
              }
              onApplyMemoryManagementSuggestion={suggestion =>
                void handleApplyMemoryManagementSuggestion(suggestion)
              }
              onApplyAllMemoryManagementSuggestions={suggestions =>
                void handleApplyAllMemoryManagementSuggestions(suggestions)
              }
              onSaveMemorySuggestion={suggestion =>
                void handleSaveMemorySuggestion(suggestion)
              }
              workspaceImportProfiles={workspaceImportProfiles}
              workspaceImportHistory={workspaceImportHistory}
              onImportWorkspaceAssets={input =>
                void handleImportWorkspaceAssets(input)
              }
              onSaveWorkspaceImportProfile={input =>
                void handleSaveWorkspaceImportProfile(input)
              }
              onDeleteWorkspaceImportProfile={profileId =>
                void handleDeleteWorkspaceImportProfile(profileId)
              }
              onTrimWorkspaceImportHistory={limit =>
                void handleTrimWorkspaceImportHistory(limit)
              }
              onClearWorkspaceImportHistory={() =>
                void handleClearWorkspaceImportHistory()
              }
            />
          </Suspense>
        </div>

        <div
          id="ai-automation-panel"
          ref={registerScrollTarget("ai-automation-panel")}
        >
          <Suspense
            fallback={
              <SectionFallback
                title="自动化规则"
                description="正在加载自动化与任务队列..."
              />
            }
          >
            <AiAutomationPanel
              rules={automationRules}
              jobs={automationJobs}
              diagnostics={automationDiagnostics}
              evaluationEvents={automationEvaluations}
              projectSources={projectSources}
              isSavingRules={saveAutomationRulesMutation.isPending}
              isRunningRule={runAutomationRuleNowMutation.isPending}
              isTicking={tickAutomationMutation.isPending}
              editorSeed={automationEditorSeed}
              routeSeed={automationRouteSeed}
              onSaveRules={rules =>
                saveAutomationRulesMutation.mutateAsync(rules)
              }
              onRunNow={handleRunAutomationRuleNow}
              onTickNow={() => tickAutomationMutation.mutateAsync()}
              onViewRun={handleWorkbenchOpenRun}
              onOpenSourceRecord={recordId =>
                setLocation(
                  buildProjectsHubHref({
                    projectId: recordId,
                    section: "automation",
                  })
                )
              }
              onConsumeEditorSeed={() => setAutomationEditorSeed(null)}
            />
          </Suspense>
        </div>

        <div
          id="ai-review-planning"
          ref={registerScrollTarget("ai-review-planning")}
        >
          <Suspense
            fallback={
              <SectionGridFallback
                items={[
                  {
                    title: "Review Agent",
                    description: "正在加载复盘与规划面板...",
                  },
                  {
                    title: "Planning Agent",
                    description: "正在加载复盘与规划面板...",
                  },
                ]}
              />
            }
          >
            <AiReviewPlanningPanels
              reviewPeriod={reviewPeriod}
              onReviewPeriodChange={setReviewPeriod}
              reviewFocus={reviewFocus}
              onReviewFocusChange={setReviewFocus}
              onGenerateReview={() => void handleGenerateReview()}
              streamingReview={streamingReview}
              streamingReviewText={streamingReviewText}
              latestReviewRun={latestReviewRun}
              latestPlanningRun={latestPlanningRun}
              isSaveRunPending={saveRunMutation.isPending}
              isSaveMemoryCardPending={saveAssetsSettingMutation.isPending}
              onSaveRun={(runId, fallbackTitle) =>
                void handleSaveRun(runId, fallbackTitle)
              }
              onSaveMemoryCard={runId =>
                void handleSaveMemoryCardByRunId(runId)
              }
              isSaveReviewTemplatePending={
                saveStructuredRecordMutation.isPending
              }
              onSaveReviewAsTemplateRecord={() =>
                void handleSaveReviewAsTemplateRecord()
              }
              isSavePlanningTemplatePending={
                saveStructuredRecordMutation.isPending
              }
              onSavePlanningAsTemplateRecord={() =>
                void handleSavePlanningAsTemplateRecord()
              }
              planHorizon={planHorizon}
              onPlanHorizonChange={setPlanHorizon}
              planGoal={planGoal}
              onPlanGoalChange={setPlanGoal}
              onGeneratePlan={() => void handleGeneratePlan()}
              isPlanningPending={planningMutation.isPending}
            />
          </Suspense>
        </div>

        <div id="ai-memory-file" ref={registerScrollTarget("ai-memory-file")}>
          <DeferredSection
            rootMargin="320px 0px"
            fallback={
              <SectionGridFallback
                items={[
                  {
                    title: "Memory Q&A",
                    description: "正在准备数据问答面板...",
                  },
                  {
                    title: "File Intelligence",
                    description: "正在准备文件分析面板...",
                  },
                ]}
              />
            }
          >
            <Suspense
              fallback={
                <SectionGridFallback
                  items={[
                    {
                      title: "Memory Q&A",
                      description: "正在加载数据问答面板...",
                    },
                    {
                      title: "File Intelligence",
                      description: "正在加载文件分析面板...",
                    },
                  ]}
                />
              }
            >
              <AiMemoryFilePanels
                memoryQuestion={memoryQuestion}
                onMemoryQuestionChange={setMemoryQuestion}
                onAskMemory={() => void handleAskMemory()}
                memoryReviewTarget={memoryReviewTargetCard}
                onClearMemoryReviewTarget={handleClearMemoryReviewTarget}
                streamingMemory={streamingMemory}
                streamingMemoryText={streamingMemoryText}
                latestMemoryRun={latestMemoryRun}
                capturedStructuredRunIds={capturedStructuredRunIds}
                selectedFileId={selectedFileId}
                onSelectedFileIdChange={setSelectedFileId}
                files={files}
                filePrompt={filePrompt}
                onFilePromptChange={setFilePrompt}
                onAnalyzeFile={() => void handleAnalyzeFile()}
                onPreviewFileRecords={() => void handlePreviewFileRecords()}
                onRunFileWorkflow={() => void handleRunFileWorkflow()}
                streamingFile={streamingFile}
                streamingFileText={streamingFileText}
                latestFileRun={latestFileRun}
                fileQuestion={fileQuestion}
                onFileQuestionChange={setFileQuestion}
                onAskFileQuestion={() => void handleAskFileQuestion()}
                streamingFileQuestion={streamingFileQuestion}
                streamingFileQuestionText={streamingFileQuestionText}
                latestFileQueryRun={latestFileQueryRun}
                isPreviewFilePending={previewFileMutation.isPending}
                isFileWorkflowPending={fileWorkflowMutation.isPending}
                isSaveRunPending={saveRunMutation.isPending}
                isSaveMemoryCardPending={saveAssetsSettingMutation.isPending}
                isSaveStructuredRecordPending={
                  saveStructuredRecordMutation.isPending
                }
                onSaveRun={(runId, fallbackTitle) =>
                  void handleSaveRun(runId, fallbackTitle)
                }
                onSaveMemoryCard={runId =>
                  void handleSaveMemoryCardByRunId(runId)
                }
                onSaveStructuredRecord={run =>
                  void handleSaveRunAsStructuredRecord(run)
                }
              />
            </Suspense>
          </DeferredSection>
        </div>

        <div
          id="ai-learning-plan-center"
          ref={registerScrollTarget("ai-learning-plan-center")}
        >
          {!learningPlanRouteSeed && persistedLearningPlanRouteSeed ? (
            <div
              className="mb-4 rounded-xl border border-sky-500/20 bg-sky-500/10 p-4"
              data-testid="learning-plan-resume-banner"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">继续上次学习闭环诊断</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    已保存焦点：
                    {formatLearningObservabilityRouteSeedLabel(
                      persistedLearningPlanRouteSeed
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="outline">
                    <a
                      href={buildLearningObservabilityHref(
                        persistedLearningPlanRouteSeed
                      )}
                    >
                      继续查看
                    </a>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      clearPersistedLearningObservabilityRouteSeed(
                        learningObservabilityScopeKey
                      );
                      setPersistedLearningPlanRouteSeed(null);
                    }}
                  >
                    清除已保存诊断
                  </Button>
                </div>
              </div>
            </div>
          ) : null}
          <Suspense
            fallback={
              <SectionStackFallback
                items={[
                  {
                    title: "学习计划中心",
                    description: "正在加载学习计划与治理入口...",
                  },
                ]}
              />
            }
          >
            <AiLearningPlanCenter
              evidenceRecords={customRecords}
              onJumpToApprovals={() => scrollToSection("ai-approval-inbox")}
              onJumpToAutomation={() => scrollToSection("ai-automation-panel")}
              onClearRouteSeed={() => {
                clearPersistedLearningObservabilityRouteSeed(
                  learningObservabilityScopeKey
                );
                setLearningPlanRouteSeed(null);
                setPersistedLearningPlanRouteSeed(null);
                setLocation("/ai", { replace: true });
              }}
              persistenceScopeKey={learningObservabilityScopeKey}
              routeSeed={
                learningPlanRouteSeed ?? persistedLearningPlanRouteSeed
              }
            />
          </Suspense>
        </div>

        <div
          id="ai-alerts-workflow"
          ref={registerScrollTarget("ai-alerts-workflow")}
        >
          <DeferredSection
            rootMargin="320px 0px"
            fallback={
              <SectionStackFallback
                items={[
                  {
                    title: "AI Alerts",
                    description: "正在准备 AI Alerts 面板...",
                  },
                  {
                    title: "Agentic Workflow",
                    description: "正在准备工作流面板...",
                  },
                ]}
              />
            }
          >
            <Suspense
              fallback={
                <SectionStackFallback
                  items={[
                    {
                      title: "AI Alerts",
                      description: "正在加载 AI Alerts 面板...",
                    },
                    {
                      title: "Agentic Workflow",
                      description: "正在加载工作流面板...",
                    },
                  ]}
                />
              }
            >
              <AiAlertsWorkflowPanels
                streamingAlerts={streamingAlerts}
                streamingAlertsText={streamingAlertsText}
                latestAlertsRun={latestAlertsRun}
                onGenerateAlerts={() => void handleGenerateAlerts()}
                isSaveRunPending={saveRunMutation.isPending}
                isSaveMemoryCardPending={saveAssetsSettingMutation.isPending}
                onSaveRun={(runId, fallbackTitle) =>
                  void handleSaveRun(runId, fallbackTitle)
                }
                onSaveMemoryCard={runId =>
                  void handleSaveMemoryCardByRunId(runId)
                }
                workflowPeriod={workflowPeriod}
                onWorkflowPeriodChange={setWorkflowPeriod}
                workflowHorizon={workflowHorizon}
                onWorkflowHorizonChange={setWorkflowHorizon}
                workflowObjective={workflowObjective}
                onWorkflowObjectiveChange={setWorkflowObjective}
                onRunWorkflow={() => void handleRunWorkflow()}
                isWorkflowPending={workflowMutation.isPending}
              />
            </Suspense>
          </DeferredSection>
        </div>

        <div
          id="ai-pending-preview"
          ref={registerScrollTarget("ai-pending-preview")}
        >
          {activePreview ? (
            <Suspense
              fallback={
                <SectionFallback
                  title="待确认草稿"
                  description="正在加载草稿编辑器..."
                />
              }
            >
              <AiPreviewCard
                run={activePreview}
                isUpdating={updatePreviewMutation.isPending}
                isConfirming={confirmMutation.isPending}
                isSavingRun={saveRunMutation.isPending}
                isSavingArtifact={saveArtifactMutation.isPending}
                isSavingWorkspaceAsset={saveAssetsSettingMutation.isPending}
                canSavePromptPreset={Boolean(
                  createPromptPresetFromRun(activePreview)
                )}
                canSaveRunRecipe={Boolean(
                  createRunRecipeFromRun(activePreview)
                )}
                previewQueuePosition={previewQueue.position}
                previewQueueTotal={previewQueue.total}
                previewQueueRemaining={previewQueue.remainingCount}
                nextPreview={nextPendingPreview}
                hasNextPreview={Boolean(nextPendingPreview)}
                onUpdatePreview={input =>
                  updatePreviewMutation.mutateAsync(input)
                }
                onConfirmRun={input => confirmMutation.mutateAsync(input)}
                onConfirmAndOpenNext={handleConfirmAndOpenNext}
                onSkipToNext={handleSkipToNextPreview}
                onSaveRun={handleSaveRun}
                onSaveArtifact={handleSaveArtifact}
                onSaveRunRecipe={handleSaveRunRecipe}
                onSavePromptPreset={handleSavePromptPreset}
                onSavePreviewTemplate={input =>
                  handleSavePreviewTemplate(input)
                }
                onHide={() => setActiveRunId(null)}
              />
            </Suspense>
          ) : null}
        </div>

        <div id="ai-run-log" ref={registerScrollTarget("ai-run-log")}>
          <DeferredSection
            rootMargin="420px 0px"
            fallback={
              <SectionFallback
                title="运行日志"
                description="正在准备日志与筛选器..."
              />
            }
          >
            <Suspense
              fallback={
                <SectionFallback
                  title="运行日志"
                  description="正在加载日志与筛选器..."
                />
              }
            >
              <AiRunLogPanel
                runs={runs}
                sourceFiles={files}
                initialFilters={{
                  searchText: routeIntent.runLogSearch,
                  feature: routeIntent.runLogFeature ?? "all",
                  status: routeIntent.runLogStatus ?? "all",
                  providerType: routeIntent.runLogProviderType ?? "all",
                  routeScope: routeIntent.runLogRouteScope ?? "all",
                  scope: routeIntent.runLogScope ?? "all",
                }}
                activeRunId={activeRunId}
                isUndoPending={undoMutation.isPending}
                isSavingArtifact={saveArtifactMutation.isPending}
                isSavingArtifactFile={saveArtifactFileMutation.isPending}
                isSavingWorkspaceAsset={saveAssetsSettingMutation.isPending}
                isRerunningRun={
                  previewMutation.isPending ||
                  planningMutation.isPending ||
                  previewFileMutation.isPending ||
                  fileWorkflowMutation.isPending ||
                  workflowMutation.isPending ||
                  streamingReview ||
                  streamingMemory ||
                  streamingFile ||
                  streamingFileQuestion ||
                  streamingAlerts
                }
                onViewPreview={setActiveRunId}
                onOpenRun={setActiveRunId}
                onReuseRunInput={handleReuseRunInput}
                onRerunRun={handleRerunRun}
                onUndoRun={runId => undoMutation.mutateAsync({ runId })}
                onSaveRunRecipe={handleSaveRunRecipe}
                onSaveMemoryCard={run => void handleSaveMemoryCard(run)}
                isSavingStructuredRecord={
                  saveStructuredRecordMutation.isPending
                }
                capturedStructuredRunIds={capturedStructuredRunIds}
                onSaveStructuredRecord={run =>
                  void handleSaveRunAsStructuredRecord(run)
                }
                onSaveArtifact={handleSaveArtifact}
                onSaveArtifactFile={handleSaveArtifactFile}
                runLogPresets={aiRunLogPresets}
                onSaveRunLogPreset={handleSaveAiRunLogPreset}
                onOpenRunLogPreset={handleOpenAiRunLogPreset}
                onToggleRunLogPresetPinned={handleToggleAiRunLogPresetPinned}
                onDeleteRunLogPreset={handleDeleteAiRunLogPreset}
                onCleanupStaleRunLogPresets={handleCleanupStaleAiRunLogPresets}
                onMergeDuplicateRunLogPresets={
                  handleMergeDuplicateAiRunLogPresets
                }
                isSavingRunLogPreset={
                  saveRunLogPresetsSettingMutation.isPending
                }
              />
            </Suspense>
          </DeferredSection>
        </div>
      </div>
    </div>
  );
}
