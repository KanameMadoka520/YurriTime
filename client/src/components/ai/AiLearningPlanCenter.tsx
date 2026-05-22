import { useEffect, useMemo, useState } from "react";
import {
  AiExportPanel,
  buildAiExportPanelActions,
} from "@/components/ai/AiExportPanel";
import {
  buildAiExportInteractions,
  copyAiTextToClipboard,
} from "@/components/ai/aiExportInteractions";
import { trpc } from "@/lib/trpc";
import {
  buildLearningObservabilityHref,
  clearPersistedLearningObservabilityRouteSeed,
  hasMeaningfulLearningObservabilityRouteSeed,
  readPersistedLearningObservabilityRouteSeed,
  type LearningObservabilityRouteSeed,
  writePersistedLearningObservabilityRouteSeed,
} from "@/lib/learningObservabilityRouteState";
import {
  AI_LEARNING_PLAN_STEP_EVIDENCE_STATUS_LABELS,
  buildAiLearningPlanStepEvidenceSummary,
  filterAiLearningPlanStepEvidenceItems,
  type AiLearningPlanEvidenceRecord,
  type AiLearningPlanStepEvidenceStatus,
  type AiLearningPlanStepEvidenceStatusFilter,
} from "@/lib/aiLearningPlanEvidence";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { toast } from "sonner";
import {
  Bot,
  FileClock,
  GraduationCap,
  History,
  RefreshCcw,
  ScrollText,
  ShieldCheck,
  Zap,
} from "lucide-react";
import type { LearningCenterState } from "@shared/ai";

type AiLearningPlanCenterProps = {
  evidenceRecords?: readonly AiLearningPlanEvidenceRecord[];
  onJumpToApprovals: () => void;
  onJumpToAutomation: () => void;
  onClearRouteSeed?: () => void;
  persistenceScopeKey?: string | null;
  routeSeed?: LearningObservabilityRouteSeed | null;
};

function createIdempotencyKey(prefix: string) {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}`;
}

function getStatusTone(state: string) {
  switch (state) {
    case "approved":
    case "active":
    case "executed":
      return "default" as const;
    case "validated":
    case "replayed":
      return "secondary" as const;
    case "rolled_back":
    case "undone":
    case "rejected":
      return "destructive" as const;
    default:
      return "outline" as const;
  }
}

function getEvidenceStatusTone(status: AiLearningPlanStepEvidenceStatus) {
  switch (status) {
    case "supported":
      return "default" as const;
    case "missing-artifact":
      return "secondary" as const;
    case "missing-verification":
      return "outline" as const;
    case "not-started":
    default:
      return "destructive" as const;
  }
}

function getLatestDraft(state?: LearningCenterState | null) {
  if (!state?.latestDraftId) return null;
  return state.drafts.find(draft => draft.id === state.latestDraftId) ?? null;
}

function getActivePlan(state?: LearningCenterState | null) {
  if (!state?.activePlanId) return null;
  return state.plans.find(plan => plan.id === state.activePlanId) ?? null;
}

function formatUtcTimestamp(value: string | null | undefined) {
  if (!value) return "未知时间";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  const iso = parsed.toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

function summarizeSnapshot(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const keys = Object.keys(value as Record<string, unknown>).slice(0, 4);
  return keys.join(" / ");
}

function csvEscape(value: unknown) {
  const text = String(value ?? "");
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function csvLine(values: readonly unknown[]) {
  return values.map(csvEscape).join(",");
}

function formatPrettyJson(value: unknown) {
  return JSON.stringify(value, null, 2);
}

function toTimestamp(value: string | null | undefined) {
  if (!value) return 0;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? 0 : parsed.getTime();
}

function sortByMostRecent<T>(
  items: readonly T[],
  getPrimaryTime: (item: T) => string | null | undefined,
  getSecondaryTime?: (item: T) => string | null | undefined
) {
  return [...items].sort(
    (left, right) =>
      toTimestamp(getPrimaryTime(right)) - toTimestamp(getPrimaryTime(left)) ||
      (getSecondaryTime
        ? toTimestamp(getSecondaryTime(right)) -
          toTimestamp(getSecondaryTime(left))
        : 0)
  );
}


export function AiLearningPlanCenter({
  evidenceRecords = [],
  onJumpToApprovals,
  onJumpToAutomation,
  onClearRouteSeed,
  persistenceScopeKey = null,
  routeSeed = null,
}: AiLearningPlanCenterProps) {
  const utils = trpc.useUtils();
  const stateQuery = trpc.ai.getLearningCenter.useQuery(undefined, {
    refetchOnWindowFocus: false,
  });
  const [objective, setObjective] = useState(
    "根据最近状态，生成下一周可执行、可复盘、可回滚的学习计划"
  );
  const [horizon, setHorizon] = useState<"day" | "week" | "month">("week");
  const [reviewWindow, setReviewWindow] = useState<"week" | "month">("week");
  const [draftStateFilter, setDraftStateFilter] = useState<string>("all");
  const [governanceStatusFilter, setGovernanceStatusFilter] =
    useState<string>("all");
  const [auditEventFilter, setAuditEventFilter] = useState<string>("all");
  const [agentStatusFilter, setAgentStatusFilter] = useState<string>("all");
  const [receiptActionFilter, setReceiptActionFilter] = useState<string>("all");
  const [evidenceStatusFilter, setEvidenceStatusFilter] =
    useState<AiLearningPlanStepEvidenceStatusFilter>("all");
  const [observabilitySearch, setObservabilitySearch] = useState("");
  const [persistedRouteSeed, setPersistedRouteSeed] = useState<
    AiLearningPlanCenterProps["routeSeed"]
  >(null);
  const [openDraftItems, setOpenDraftItems] = useState<string[]>([]);
  const [openGovernanceItems, setOpenGovernanceItems] = useState<string[]>([]);
  const [openAuditItems, setOpenAuditItems] = useState<string[]>([]);
  const [openAgentItems, setOpenAgentItems] = useState<string[]>([]);
  const [openReceiptItems, setOpenReceiptItems] = useState<string[]>([]);
  const effectiveRouteSeed = routeSeed ?? persistedRouteSeed;
  const hasFocusedRouteSeed =
    hasMeaningfulLearningObservabilityRouteSeed(effectiveRouteSeed);

  useEffect(() => {
    if (typeof window === "undefined" || routeSeed) return;
    try {
      const scoped =
        readPersistedLearningObservabilityRouteSeed(persistenceScopeKey);
      if (!scoped) return;
      setPersistedRouteSeed(scoped);
    } catch {
      // Ignore malformed persisted observability state.
    }
  }, [persistenceScopeKey, routeSeed]);

  useEffect(() => {
    if (!effectiveRouteSeed) return;
    if (effectiveRouteSeed.observabilitySearch !== undefined) {
      setObservabilitySearch(effectiveRouteSeed.observabilitySearch);
    }
    if (effectiveRouteSeed.draftStateFilter !== undefined) {
      setDraftStateFilter(effectiveRouteSeed.draftStateFilter);
    }
    if (effectiveRouteSeed.governanceStatusFilter !== undefined) {
      setGovernanceStatusFilter(effectiveRouteSeed.governanceStatusFilter);
    }
    if (effectiveRouteSeed.auditEventFilter !== undefined) {
      setAuditEventFilter(effectiveRouteSeed.auditEventFilter);
    }
    if (effectiveRouteSeed.agentStatusFilter !== undefined) {
      setAgentStatusFilter(effectiveRouteSeed.agentStatusFilter);
    }
    if (effectiveRouteSeed.receiptActionFilter !== undefined) {
      setReceiptActionFilter(effectiveRouteSeed.receiptActionFilter);
    }
    if (effectiveRouteSeed.evidenceStatusFilter !== undefined) {
      setEvidenceStatusFilter(effectiveRouteSeed.evidenceStatusFilter);
    }
    if (effectiveRouteSeed.draftId) {
      setOpenDraftItems([`draft-${effectiveRouteSeed.draftId}`]);
    }
    if (effectiveRouteSeed.governanceActionId) {
      setOpenGovernanceItems([
        `governance-${effectiveRouteSeed.governanceActionId}`,
      ]);
    }
    if (effectiveRouteSeed.auditEventId) {
      setOpenAuditItems([`audit-${effectiveRouteSeed.auditEventId}`]);
    }
    if (effectiveRouteSeed.agentEnvelopeId) {
      setOpenAgentItems([`agent-${effectiveRouteSeed.agentEnvelopeId}`]);
    }
    if (effectiveRouteSeed.receiptKey) {
      setOpenReceiptItems([`receipt-${effectiveRouteSeed.receiptKey}`]);
    }
  }, [effectiveRouteSeed?.key]);

  const learningState = stateQuery.data ?? null;
  const latestDraft = useMemo(
    () => getLatestDraft(learningState),
    [learningState]
  );
  const activePlan = useMemo(
    () => getActivePlan(learningState),
    [learningState]
  );
  const stepEvidenceSummary = useMemo(
    () => buildAiLearningPlanStepEvidenceSummary(activePlan, evidenceRecords),
    [activePlan, evidenceRecords]
  );
  const pendingGovernanceActions = useMemo(
    () =>
      (learningState?.governanceActions ?? []).filter(
        action => action.status === "pending"
      ),
    [learningState]
  );

  const invalidateLearningCenter = async () => {
    await utils.ai.getLearningCenter.invalidate();
  };

  const generateMutation = trpc.ai.generateLearningPlanDraft.useMutation({
    onSuccess: async () => {
      await invalidateLearningCenter();
      toast.success("学习计划草稿已生成");
    },
    onError: error => {
      toast.error(error.message || "学习计划草稿生成失败");
    },
  });

  const approveMutation = trpc.ai.approveLearningPlanDraft.useMutation({
    onSuccess: async () => {
      await invalidateLearningCenter();
      toast.success("学习计划草稿已审批");
    },
    onError: error => {
      toast.error(error.message || "审批失败");
    },
  });

  const activateMutation = trpc.ai.activateLearningPlanDraft.useMutation({
    onSuccess: async () => {
      await invalidateLearningCenter();
      toast.success("学习计划已激活");
    },
    onError: error => {
      toast.error(error.message || "激活失败");
    },
  });

  const replayMutation = trpc.ai.replayLearningPlanDraft.useMutation({
    onSuccess: async () => {
      await invalidateLearningCenter();
      toast.success("学习计划草稿已回放");
    },
    onError: error => {
      toast.error(error.message || "回放失败");
    },
  });

  const undoMutation = trpc.ai.undoLearningPlanActivation.useMutation({
    onSuccess: async () => {
      await invalidateLearningCenter();
      toast.success("当前学习计划已回滚");
    },
    onError: error => {
      toast.error(error.message || "回滚失败");
    },
  });

  const applyAutomationRecommendationMutation =
    trpc.ai.applyLearningAutomationRecommendation.useMutation({
      onSuccess: async () => {
        await invalidateLearningCenter();
        await utils.automation.listRules.invalidate();
        toast.success("自动化推荐已应用");
      },
      onError: error => {
        toast.error(error.message || "自动化推荐应用失败");
      },
    });

  const undoAutomationRecommendationMutation =
    trpc.ai.undoLearningAutomationRecommendation.useMutation({
      onSuccess: async () => {
        await invalidateLearningCenter();
        await utils.automation.listRules.invalidate();
        toast.success("自动化推荐已撤销");
      },
      onError: error => {
        toast.error(error.message || "自动化推荐撤销失败");
      },
    });

  const latestDraftRisks = useMemo(
    () =>
      latestDraft
        ? (learningState?.risks ?? []).filter(
            risk => latestDraft.riskIds.includes(risk.id) && risk.status !== "closed"
          )
        : [],
    [latestDraft, learningState]
  );

  const latestDraftMemoryAssets = useMemo(
    () =>
      latestDraft
        ? (learningState?.memoryAssets ?? []).filter(asset =>
            latestDraft.memoryAssetIds.includes(asset.id)
          )
        : [],
    [latestDraft, learningState]
  );

  const latestDraftRecommendations = useMemo(
    () =>
      latestDraft
        ? (learningState?.automationRecommendations ?? []).filter(
            recommendation =>
              latestDraft.automationRecommendationIds.includes(recommendation.id)
          )
        : [],
    [latestDraft, learningState]
  );
  const latestDraftGovernanceActions = useMemo(
    () =>
      latestDraft
        ? (learningState?.governanceActions ?? []).filter(action =>
            latestDraft.governanceActionIds.includes(action.id)
          )
        : [],
    [latestDraft, learningState]
  );

  const governanceActionById = useMemo(
    () =>
      new Map(
        (learningState?.governanceActions ?? []).map(action => [action.id, action])
      ),
    [learningState]
  );
  const selectedDraft = useMemo(() => {
    if (!effectiveRouteSeed?.draftId) return null;
    return (
      learningState?.drafts.find(draft => draft.id === effectiveRouteSeed.draftId) ??
      null
    );
  }, [effectiveRouteSeed?.draftId, learningState]);
  const selectedGovernanceAction = useMemo(() => {
    if (!effectiveRouteSeed?.governanceActionId) return null;
    return (
      learningState?.governanceActions.find(
        action => action.id === effectiveRouteSeed.governanceActionId
      ) ?? null
    );
  }, [effectiveRouteSeed?.governanceActionId, learningState]);
  const selectedAuditEvent = useMemo(() => {
    if (!effectiveRouteSeed?.auditEventId) return null;
    return (
      learningState?.auditLog.find(
        event => event.id === effectiveRouteSeed.auditEventId
      ) ??
      null
    );
  }, [effectiveRouteSeed?.auditEventId, learningState]);
  const selectedAgentEnvelope = useMemo(() => {
    if (!effectiveRouteSeed?.agentEnvelopeId) return null;
    return (
      learningState?.agentEnvelopes.find(
        envelope => envelope.id === effectiveRouteSeed.agentEnvelopeId
      ) ?? null
    );
  }, [effectiveRouteSeed?.agentEnvelopeId, learningState]);
  const selectedReceipt = useMemo(() => {
    if (!effectiveRouteSeed?.receiptKey) return null;
    return (
      learningState?.receipts.find(
        receipt => receipt.idempotencyKey === effectiveRouteSeed.receiptKey
      ) ?? null
    );
  }, [effectiveRouteSeed?.receiptKey, learningState]);
  const selectedStepEvidence = useMemo(() => {
    if (!effectiveRouteSeed?.planStepId) return null;
    return (
      stepEvidenceSummary?.items.find(
        item => item.step.id === effectiveRouteSeed.planStepId
      ) ?? null
    );
  }, [effectiveRouteSeed?.planStepId, stepEvidenceSummary]);
  const recentAuditEvents = useMemo(
    () =>
      sortByMostRecent(learningState?.auditLog ?? [], event => event.createdAt).slice(
        0,
        6
      ),
    [learningState]
  );
  const recentDrafts = useMemo(
    () =>
      sortByMostRecent(
        learningState?.drafts ?? [],
        draft => draft.updatedAt,
        draft => draft.createdAt
      ).slice(0, 6),
    [learningState]
  );
  const recentGovernanceActions = useMemo(
    () =>
      sortByMostRecent(
        learningState?.governanceActions ?? [],
        action => action.updatedAt,
        action => action.createdAt
      ).slice(0, 6),
    [learningState]
  );
  const recentAgentEnvelopes = useMemo(
    () =>
      sortByMostRecent(
        learningState?.agentEnvelopes ?? [],
        envelope => envelope.log.completedAt,
        envelope => envelope.createdAt
      ).slice(0, 6),
    [learningState]
  );
  const recentReceipts = useMemo(
    () =>
      sortByMostRecent(
        learningState?.receipts ?? [],
        receipt => receipt.createdAt
      ).slice(0, 6),
    [learningState]
  );
  const filteredAuditEvents = useMemo(() => {
    const search = observabilitySearch.trim().toLowerCase();
    return recentAuditEvents.filter(event => {
      if (auditEventFilter !== "all" && event.type !== auditEventFilter) {
        return false;
      }
      if (!search) return true;
      return (
        event.summary.toLowerCase().includes(search) ||
        event.entityId.toLowerCase().includes(search) ||
        event.entityType.toLowerCase().includes(search)
      );
    });
  }, [auditEventFilter, observabilitySearch, recentAuditEvents]);
  const filteredAgentEnvelopes = useMemo(() => {
    const search = observabilitySearch.trim().toLowerCase();
    return recentAgentEnvelopes.filter(envelope => {
      if (agentStatusFilter !== "all" && envelope.status !== agentStatusFilter) {
        return false;
      }
      if (!search) return true;
      return (
        envelope.agent.id.toLowerCase().includes(search) ||
        envelope.agent.role.toLowerCase().includes(search) ||
        envelope.action.toLowerCase().includes(search)
      );
    });
  }, [agentStatusFilter, observabilitySearch, recentAgentEnvelopes]);
  const filteredDrafts = useMemo(() => {
    const search = observabilitySearch.trim().toLowerCase();
    return recentDrafts.filter(draft => {
      if (draftStateFilter !== "all" && draft.state !== draftStateFilter) {
        return false;
      }
      if (!search) return true;
      return (
        draft.title.toLowerCase().includes(search) ||
        draft.objective.toLowerCase().includes(search) ||
        draft.summary.toLowerCase().includes(search) ||
        draft.state.toLowerCase().includes(search)
      );
    });
  }, [draftStateFilter, observabilitySearch, recentDrafts]);
  const filteredGovernanceActions = useMemo(() => {
    const search = observabilitySearch.trim().toLowerCase();
    return recentGovernanceActions.filter(action => {
      if (
        governanceStatusFilter !== "all" &&
        action.status !== governanceStatusFilter
      ) {
        return false;
      }
      if (!search) return true;
      return (
        action.title.toLowerCase().includes(search) ||
        action.summary.toLowerCase().includes(search) ||
        action.type.toLowerCase().includes(search) ||
        action.status.toLowerCase().includes(search) ||
        action.resourceId.toLowerCase().includes(search) ||
        action.resourceType.toLowerCase().includes(search)
      );
    });
  }, [governanceStatusFilter, observabilitySearch, recentGovernanceActions]);
  const filteredReceipts = useMemo(() => {
    const search = observabilitySearch.trim().toLowerCase();
    return recentReceipts.filter(receipt => {
      if (receiptActionFilter !== "all" && receipt.action !== receiptActionFilter) {
        return false;
      }
      if (!search) return true;
      return (
        receipt.idempotencyKey.toLowerCase().includes(search) ||
        receipt.resourceId.toLowerCase().includes(search) ||
        receipt.action.toLowerCase().includes(search)
      );
    });
  }, [observabilitySearch, receiptActionFilter, recentReceipts]);
  const filteredStepEvidenceItems = useMemo(
    () =>
      filterAiLearningPlanStepEvidenceItems(stepEvidenceSummary?.items ?? [], {
        status: evidenceStatusFilter,
        stepId: effectiveRouteSeed?.planStepId,
        search: observabilitySearch,
      }),
    [
      effectiveRouteSeed?.planStepId,
      evidenceStatusFilter,
      observabilitySearch,
      stepEvidenceSummary,
    ]
  );
  const observabilityMarkdown = useMemo(() => {
    const lines = [
      "# YurriTime 学习闭环可解释资产",
      "",
      `- 学习草稿：${filteredDrafts.length}`,
      `- 治理动作：${filteredGovernanceActions.length}`,
      `- 审计日志：${filteredAuditEvents.length}`,
      `- Agent Envelope：${filteredAgentEnvelopes.length}`,
      `- 幂等回执：${filteredReceipts.length}`,
      `- 步骤证据：${filteredStepEvidenceItems.length}`,
      "",
      "## 激活计划步骤证据",
      ...filteredStepEvidenceItems.map(
        item =>
          `- [${item.statusLabel}] ${item.step.title} · ${item.step.plannedDate} · 证据 ${item.matchedRecordCount} 条 · ${item.supportGapText}`
      ),
      "",
      "## 学习草稿",
      ...filteredDrafts.map(
        draft =>
          `- [${draft.state}] ${draft.title} · rev ${draft.revision} · ${formatUtcTimestamp(draft.updatedAt)}`
      ),
      "",
      "## 治理动作",
      ...filteredGovernanceActions.map(
        action =>
          `- [${action.status}] ${action.title} · ${action.type} · ${action.resourceType}/${action.resourceId}`
      ),
      "",
      "## 审计日志",
      ...filteredAuditEvents.map(
        event =>
          `- [${event.type}] ${event.summary} · ${event.entityType}/${event.entityId} · ${formatUtcTimestamp(event.createdAt)}`
      ),
      "",
      "## Agent Envelope",
      ...filteredAgentEnvelopes.map(
        envelope =>
          `- [${envelope.status}] ${envelope.agent.id} / ${envelope.action} / ${envelope.log.routeScope} / ${envelope.log.durationMs}ms`
      ),
      "",
      "## 幂等回执",
      ...filteredReceipts.map(
        receipt =>
          `- [${receipt.action}] ${receipt.idempotencyKey} · ${receipt.resourceType}/${receipt.resourceId}`
      ),
    ];
    return lines.join("\n");
  }, [
    filteredAgentEnvelopes,
    filteredAuditEvents,
    filteredDrafts,
    filteredGovernanceActions,
    filteredReceipts,
    filteredStepEvidenceItems,
  ]);
  const observabilityCsv = useMemo(() => {
    return [
      csvLine(["category", "id", "kind", "summary", "timestamp"]),
      ...filteredStepEvidenceItems.map(item =>
        csvLine([
          "step-evidence",
          item.step.id,
          item.status,
          `${item.step.title} · 证据 ${item.matchedRecordCount} 条 · ${item.supportGapText}`,
          item.step.plannedDate,
        ])
      ),
      ...filteredDrafts.map(draft =>
        csvLine([
          "draft",
          draft.id,
          draft.state,
          draft.title,
          draft.updatedAt,
        ])
      ),
      ...filteredGovernanceActions.map(action =>
        csvLine([
          "governance",
          action.id,
          `${action.type}/${action.status}`,
          `${action.title} · ${action.resourceType}/${action.resourceId}`,
          action.updatedAt,
        ])
      ),
      ...filteredAuditEvents.map(event =>
        csvLine([
          "audit",
          event.id,
          event.type,
          event.summary,
          event.createdAt,
        ])
      ),
      ...filteredAgentEnvelopes.map(envelope =>
        csvLine([
          "agent",
          envelope.id,
          `${envelope.agent.role}/${envelope.action}/${envelope.status}`,
          envelope.agent.id,
          envelope.log.completedAt,
        ])
      ),
      ...filteredReceipts.map(receipt =>
        csvLine([
          "receipt",
          receipt.idempotencyKey,
          receipt.action,
          `${receipt.resourceType}/${receipt.resourceId}`,
          receipt.createdAt,
        ])
      ),
    ].join("\n");
  }, [
    filteredAgentEnvelopes,
    filteredAuditEvents,
    filteredDrafts,
    filteredGovernanceActions,
    filteredReceipts,
    filteredStepEvidenceItems,
  ]);
  const observabilityJson = useMemo(
    () =>
      JSON.stringify(
        {
          routeSeed,
          effectiveRouteSeed,
          drafts: filteredDrafts,
          governanceActions: filteredGovernanceActions,
          auditLog: filteredAuditEvents,
          agentEnvelopes: filteredAgentEnvelopes,
          receipts: filteredReceipts,
          stepEvidence: filteredStepEvidenceItems,
        },
        null,
        2
      ),
    [
      effectiveRouteSeed,
      filteredAgentEnvelopes,
      filteredAuditEvents,
      filteredDrafts,
      filteredGovernanceActions,
      filteredReceipts,
      filteredStepEvidenceItems,
      routeSeed,
    ]
  );
  const observabilityExportInteractions = useMemo(
    () =>
      buildAiExportInteractions({
        label: "学习闭环可解释资产",
        markdown: observabilityMarkdown,
        markdownFilename: "yurritime-learning-observability.md",
        csv: observabilityCsv,
        csvFilename: "yurritime-learning-observability.csv",
        json: observabilityJson,
        jsonFilename: "yurritime-learning-observability.json",
      }),
    [observabilityCsv, observabilityJson, observabilityMarkdown]
  );
  const currentObservabilityRouteState = useMemo(
    () => ({
      key: `observability-${Date.now()}`,
      view: effectiveRouteSeed?.view,
      planStepId: effectiveRouteSeed?.planStepId,
      evidenceStatusFilter:
        evidenceStatusFilter !== "all" ? evidenceStatusFilter : undefined,
      draftId: effectiveRouteSeed?.draftId,
      governanceActionId: effectiveRouteSeed?.governanceActionId,
      auditEventId: effectiveRouteSeed?.auditEventId,
      agentEnvelopeId: effectiveRouteSeed?.agentEnvelopeId,
      receiptKey: effectiveRouteSeed?.receiptKey,
      observabilitySearch: observabilitySearch || undefined,
      draftStateFilter:
        draftStateFilter !== "all" ? draftStateFilter : undefined,
      governanceStatusFilter:
        governanceStatusFilter !== "all"
          ? governanceStatusFilter
          : undefined,
      auditEventFilter:
        auditEventFilter !== "all" ? auditEventFilter : undefined,
      agentStatusFilter:
        agentStatusFilter !== "all" ? agentStatusFilter : undefined,
      receiptActionFilter:
        receiptActionFilter !== "all" ? receiptActionFilter : undefined,
    }),
    [
      draftStateFilter,
      agentStatusFilter,
      auditEventFilter,
      effectiveRouteSeed?.planStepId,
      effectiveRouteSeed?.agentEnvelopeId,
      effectiveRouteSeed?.auditEventId,
      effectiveRouteSeed?.draftId,
      effectiveRouteSeed?.governanceActionId,
      evidenceStatusFilter,
      governanceStatusFilter,
      effectiveRouteSeed?.receiptKey,
      effectiveRouteSeed?.view,
      observabilitySearch,
      receiptActionFilter,
    ]
  );
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      writePersistedLearningObservabilityRouteSeed({
        ...currentObservabilityRouteState,
        key: `persisted-${Date.now()}`,
      }, persistenceScopeKey);
    } catch {
      // Ignore local persistence failures.
    }
  }, [currentObservabilityRouteState, persistenceScopeKey]);
  const observabilityShareHref = useMemo(() => {
    const href = buildLearningObservabilityHref(currentObservabilityRouteState);
    if (typeof window === "undefined") return href;
    return `${window.location.origin}${href}`;
  }, [currentObservabilityRouteState]);

  const handleCopyObservabilityJson = async (
    label: string,
    value: unknown
  ) => {
    try {
      await copyAiTextToClipboard(formatPrettyJson(value));
      toast.success(`已复制${label} JSON`);
    } catch {
      toast.error(`复制${label} JSON 失败`);
    }
  };

  const handleCopyObservabilityShareLink = async () => {
    try {
      await copyAiTextToClipboard(observabilityShareHref);
      toast.success("已复制学习闭环筛选深链");
    } catch {
      toast.error("复制学习闭环筛选深链失败");
    }
  };

  const handleCopyFocusedObservabilityLink = async (
    label: string,
    input: Partial<{
      learningView:
        | "evidence"
        | "drafts"
        | "governance"
        | "audit"
        | "agents"
        | "receipts";
      learningPlanStepId: string | null;
      learningEvidenceStatusFilter: AiLearningPlanStepEvidenceStatusFilter | null;
      learningDraftId: string | null;
      learningGovernanceActionId: string | null;
      learningAuditEventId: string | null;
      learningAgentEnvelopeId: string | null;
      learningReceiptKey: string | null;
    }>
  ) => {
    try {
      const href = buildLearningObservabilityHref({
        ...currentObservabilityRouteState,
        view: input.learningView ?? currentObservabilityRouteState.view,
        planStepId:
          input.learningPlanStepId === undefined
            ? currentObservabilityRouteState.planStepId
            : input.learningPlanStepId ?? undefined,
        evidenceStatusFilter:
          input.learningEvidenceStatusFilter === undefined
            ? currentObservabilityRouteState.evidenceStatusFilter
            : input.learningEvidenceStatusFilter &&
                input.learningEvidenceStatusFilter !== "all"
              ? input.learningEvidenceStatusFilter
              : undefined,
        draftId:
          input.learningDraftId === undefined
            ? currentObservabilityRouteState.draftId
            : input.learningDraftId ?? undefined,
        governanceActionId:
          input.learningGovernanceActionId === undefined
            ? currentObservabilityRouteState.governanceActionId
            : input.learningGovernanceActionId ?? undefined,
        auditEventId: input.learningAuditEventId ?? undefined,
        agentEnvelopeId: input.learningAgentEnvelopeId ?? undefined,
        receiptKey: input.learningReceiptKey ?? undefined,
      });
      const absoluteHref =
        typeof window === "undefined" ? href : `${window.location.origin}${href}`;
      await copyAiTextToClipboard(absoluteHref);
      toast.success(`已复制${label}深链`);
    } catch {
      toast.error(`复制${label}深链失败`);
    }
  };

  const handleResetObservabilityFilters = () => {
    setObservabilitySearch("");
    setDraftStateFilter("all");
    setGovernanceStatusFilter("all");
    setAuditEventFilter("all");
    setAgentStatusFilter("all");
    setReceiptActionFilter("all");
    setEvidenceStatusFilter("all");
  };
  const handleClearFocus = () => {
    setPersistedRouteSeed(null);
    setOpenDraftItems([]);
    setOpenGovernanceItems([]);
    setOpenAuditItems([]);
    setOpenAgentItems([]);
    setOpenReceiptItems([]);
    clearPersistedLearningObservabilityRouteSeed(persistenceScopeKey);
    onClearRouteSeed?.();
  };

  const handleGenerate = () => {
    const trimmedObjective = objective.trim();
    if (!trimmedObjective) {
      toast.error("请先输入学习计划目标");
      return;
    }

    generateMutation.mutate({
      objective: trimmedObjective,
      horizon,
      reviewWindow,
      idempotencyKey: createIdempotencyKey("learning-generate"),
    });
  };

  return (
    <div className="space-y-6">
      {hasFocusedRouteSeed ? (
        <Card
          className="glass-card border-0"
          data-testid="learning-observability-agents"
        >
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <ScrollText size={18} className="text-rose-500" />
              路由焦点
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pb-5">
            <div className="flex flex-wrap gap-2">
              {effectiveRouteSeed?.view ? (
                <Badge variant="outline">{effectiveRouteSeed.view}</Badge>
              ) : null}
              {selectedDraft ? (
                <Badge variant="outline">draft {selectedDraft.id}</Badge>
              ) : null}
              {selectedGovernanceAction ? (
                <Badge variant="outline">
                  action {selectedGovernanceAction.type}
                </Badge>
              ) : null}
              {selectedAuditEvent ? (
                <Badge variant="outline">audit {selectedAuditEvent.type}</Badge>
              ) : null}
              {selectedAgentEnvelope ? (
                <Badge variant="outline">
                  envelope {selectedAgentEnvelope.agent.role}
                </Badge>
              ) : null}
              {selectedReceipt ? (
                <Badge variant="outline">receipt</Badge>
              ) : null}
              {selectedStepEvidence ? (
                <Badge variant="outline">
                  step {selectedStepEvidence.step.id}
                </Badge>
              ) : null}
            </div>
            {onClearRouteSeed || persistedRouteSeed ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleClearFocus}
                >
                  清除焦点
                </Button>
              </div>
            ) : null}
            {selectedDraft ? (
              <div className="rounded-xl border border-border/60 bg-background/40 p-3">
                <p className="text-sm font-medium">{selectedDraft.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  草稿状态：{selectedDraft.state} · {selectedDraft.summary}
                </p>
              </div>
            ) : null}
            {selectedGovernanceAction ? (
              <div className="rounded-xl border border-border/60 bg-background/40 p-3">
                <p className="text-sm font-medium">
                  {selectedGovernanceAction.title}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {selectedGovernanceAction.type} · {selectedGovernanceAction.status} ·{" "}
                  {selectedGovernanceAction.summary}
                </p>
              </div>
            ) : null}
            {selectedAuditEvent ? (
              <div className="rounded-xl border border-border/60 bg-background/40 p-3">
                <p className="text-sm font-medium">{selectedAuditEvent.summary}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {selectedAuditEvent.type} · {selectedAuditEvent.entityType} ·{" "}
                  {formatUtcTimestamp(selectedAuditEvent.createdAt)}
                </p>
              </div>
            ) : null}
            {selectedAgentEnvelope ? (
              <div className="rounded-xl border border-border/60 bg-background/40 p-3">
                <p className="text-sm font-medium">
                  {selectedAgentEnvelope.agent.id}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {selectedAgentEnvelope.action} · {selectedAgentEnvelope.status} ·{" "}
                  {selectedAgentEnvelope.log.routeScope}
                </p>
              </div>
            ) : null}
            {selectedReceipt ? (
              <div className="rounded-xl border border-border/60 bg-background/40 p-3">
                <p className="text-sm font-medium">
                  {selectedReceipt.idempotencyKey}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {selectedReceipt.action} · {selectedReceipt.resourceType} ·{" "}
                  {selectedReceipt.resourceId}
                </p>
              </div>
            ) : null}
            {selectedStepEvidence ? (
              <div className="rounded-xl border border-border/60 bg-background/40 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={getEvidenceStatusTone(selectedStepEvidence.status)}>
                    {selectedStepEvidence.statusLabel}
                  </Badge>
                  <p className="text-sm font-medium">
                    {selectedStepEvidence.step.title}
                  </p>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {selectedStepEvidence.step.plannedDate} · 证据{" "}
                  {selectedStepEvidence.matchedRecordCount} 条 ·{" "}
                  {selectedStepEvidence.supportGapText}
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <Card className="glass-card border-0">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <GraduationCap size={18} className="text-rose-500" />
            学习计划中心
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pb-5">
          <p className="text-sm text-muted-foreground">
            先生成结构化草稿，再走校验、审批、执行与回滚链路。所有 Agent 输出都只以 JSON
            schema 进入后端。
          </p>

          <div className="grid gap-4 xl:grid-cols-[180px_180px_1fr]">
            <div className="space-y-2">
              <Label>计划跨度</Label>
              <Select
                value={horizon}
                onValueChange={value =>
                  setHorizon(value as "day" | "week" | "month")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="day">下一天</SelectItem>
                  <SelectItem value="week">下一周</SelectItem>
                  <SelectItem value="month">下一月</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>复盘窗口</Label>
              <Select
                value={reviewWindow}
                onValueChange={value => setReviewWindow(value as "week" | "month")}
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
              <Label>学习目标</Label>
              <Textarea
                value={objective}
                onChange={event => setObjective(event.target.value)}
                rows={4}
                placeholder="例如：根据最近状态，为下一周生成可执行、可解释、可回滚的恢复型学习计划"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button
              onClick={handleGenerate}
              disabled={generateMutation.isPending || stateQuery.isFetching}
            >
              <Zap />
              {generateMutation.isPending ? "生成中..." : "生成学习计划草稿"}
            </Button>
            <Button type="button" variant="outline" onClick={onJumpToApprovals}>
              <ShieldCheck />
              打开审批中心
            </Button>
            <Button type="button" variant="outline" onClick={onJumpToAutomation}>
              <History />
              打开自动化治理
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-4">
        <Card
          className="glass-card border-0"
          data-testid="learning-observability-receipts"
        >
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">当前激活计划</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 pb-5">
            <Badge variant={activePlan ? "default" : "outline"}>
              {activePlan ? "active" : "none"}
            </Badge>
            <p className="text-sm font-medium">
              {activePlan?.title ?? "暂无激活中的学习计划"}
            </p>
            <p className="text-xs text-muted-foreground">
              {activePlan?.summary ?? "先审批并执行一份草稿，后续才能进入闭环治理。"}
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">待治理动作</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 pb-5">
            <Badge variant={pendingGovernanceActions.length ? "secondary" : "outline"}>
              {pendingGovernanceActions.length}
            </Badge>
            <p className="text-sm font-medium">治理队列</p>
            <p className="text-xs text-muted-foreground">
              {pendingGovernanceActions.length > 0
                ? "有待审批或待复核的治理动作。"
                : "当前没有积压的治理动作。"}
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">风险清单</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 pb-5">
            <Badge variant={latestDraftRisks.length ? "secondary" : "outline"}>
              {latestDraftRisks.length}
            </Badge>
            <p className="text-sm font-medium">最新草稿风险</p>
            <p className="text-xs text-muted-foreground">
              高风险条目会自动推送到治理队列，执行前可先人工复核。
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">记忆与推荐</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 pb-5">
            <Badge variant="outline">
              {latestDraftMemoryAssets.length} / {latestDraftRecommendations.length}
            </Badge>
            <p className="text-sm font-medium">记忆资产 / 自动化建议</p>
            <p className="text-xs text-muted-foreground">
              计划生成后会同步沉淀记忆资产，并给出自动化闭环建议。
            </p>
          </CardContent>
        </Card>
      </div>

      <Card
        className="glass-card border-0"
        data-testid="learning-plan-step-evidence"
      >
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <FileClock size={18} className="text-rose-500" />
            激活计划步骤证据
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pb-5">
          {stepEvidenceSummary ? (
            <>
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">步骤 {stepEvidenceSummary.totalSteps}</Badge>
                <Badge variant="default">
                  已支撑 {stepEvidenceSummary.supportedSteps}
                </Badge>
                <Badge variant="outline">
                  缺验证 {stepEvidenceSummary.missingVerificationSteps}
                </Badge>
                <Badge variant="secondary">
                  缺产物 {stepEvidenceSummary.missingArtifactSteps}
                </Badge>
                <Badge variant="destructive">
                  未开始 {stepEvidenceSummary.notStartedSteps}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                将当前激活计划的每个步骤映射到 `AI 计划执行证据` 记录，优先暴露缺验证、
                缺产物和未开始的补证入口。
              </p>

              {filteredStepEvidenceItems.length > 0 ? (
                <div className="space-y-3">
                  {filteredStepEvidenceItems.map(item => (
                    <div
                      key={item.step.id}
                      className="rounded-2xl border border-border/70 bg-background/40 p-4 space-y-3"
                      data-testid={`learning-plan-step-evidence-${item.step.id}`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={getEvidenceStatusTone(item.status)}>
                          {item.statusLabel}
                        </Badge>
                        <Badge variant="outline">{item.step.mode}</Badge>
                        <p className="text-sm font-medium">{item.step.title}</p>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {item.statusDescription}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.step.plannedDate} · {item.step.plannedMinutes} 分钟 ·
                        成功信号：{item.step.successSignal}
                      </p>
                      {item.latestRecord ? (
                        <p className="text-xs text-muted-foreground">
                          最近证据：{item.latestRecord.title} ·{" "}
                          {item.latestRecord.date}
                        </p>
                      ) : null}
                      <div className="flex flex-wrap gap-3">
                        <Button type="button" variant="outline" asChild>
                          <a href={item.fillHref}>补记证据</a>
                        </Button>
                        <Button type="button" variant="outline" asChild>
                          <a href={item.aiHelpHref}>AI 帮补</a>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            void handleCopyFocusedObservabilityLink("步骤证据", {
                              learningView: "evidence",
                              learningPlanStepId: item.step.id,
                              learningEvidenceStatusFilter: evidenceStatusFilter,
                              learningDraftId: null,
                              learningGovernanceActionId: null,
                              learningAuditEventId: null,
                              learningAgentEnvelopeId: null,
                              learningReceiptKey: null,
                            });
                          }}
                        >
                          <ScrollText />
                          复制步骤深链
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-border/70 bg-background/40 px-4 py-4 text-sm text-muted-foreground">
                  当前筛选下没有步骤证据。可重置筛选或清除路由焦点后查看完整步骤。
                </div>
              )}
            </>
          ) : (
            <div className="rounded-2xl border border-border/70 bg-background/40 px-4 py-4 text-sm text-muted-foreground">
              暂无激活计划，审批并执行草稿后才会生成步骤证据闭环。
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="glass-card border-0">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <RefreshCcw size={18} className="text-rose-500" />
            最新草稿与治理
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pb-5">
          {latestDraft ? (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <Badge variant={getStatusTone(latestDraft.state)}>
                  {latestDraft.state}
                </Badge>
                <p className="text-sm font-medium">{latestDraft.title}</p>
              </div>

              <div className="rounded-2xl border border-border/70 bg-background/40 p-4 space-y-3">
                <p className="text-sm text-muted-foreground">{latestDraft.summary}</p>
                <p className="text-xs text-muted-foreground">
                  复盘摘要：{latestDraft.review.summary}
                </p>
                <div className="grid gap-3 xl:grid-cols-3">
                  <div>
                    <p className="text-xs font-medium text-foreground/80">步骤</p>
                    <div className="mt-2 space-y-2">
                      {latestDraft.steps.slice(0, 3).map(step => (
                        <div
                          key={step.id}
                          className="rounded-xl border border-border/60 bg-background/30 px-3 py-2"
                        >
                          <p className="text-sm font-medium">{step.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {step.plannedDate} · {step.plannedMinutes} 分钟
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-foreground/80">风险</p>
                    <div className="mt-2 space-y-2">
                      {latestDraftRisks.slice(0, 3).map(risk => (
                        <div
                          key={risk.id}
                          className="rounded-xl border border-border/60 bg-background/30 px-3 py-2"
                        >
                          <div className="flex items-center gap-2">
                            <Badge variant="outline">{risk.severity}</Badge>
                            <p className="text-sm font-medium">{risk.title}</p>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {risk.mitigation}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-foreground/80">记忆资产</p>
                    <div className="mt-2 space-y-2">
                      {latestDraftMemoryAssets.slice(0, 3).map(asset => (
                        <div
                          key={asset.id}
                          className="rounded-xl border border-border/60 bg-background/30 px-3 py-2"
                        >
                          <p className="text-sm font-medium">{asset.title}</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {asset.summary}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    void handleCopyFocusedObservabilityLink("学习计划草稿", {
                      learningView: "drafts",
                      learningDraftId: latestDraft.id,
                      learningGovernanceActionId: null,
                      learningAuditEventId: null,
                      learningAgentEnvelopeId: null,
                      learningReceiptKey: null,
                    });
                  }}
                >
                  <ScrollText />
                  复制草稿深链
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    approveMutation.mutate({
                      draftId: latestDraft.id,
                      idempotencyKey: createIdempotencyKey("learning-approve"),
                    })
                  }
                  disabled={
                    approveMutation.isPending ||
                    !["validated", "replayed"].includes(latestDraft.state)
                  }
                >
                  <ShieldCheck />
                  审批草稿
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    activateMutation.mutate({
                      draftId: latestDraft.id,
                      idempotencyKey: createIdempotencyKey("learning-activate"),
                    })
                  }
                  disabled={
                    activateMutation.isPending || latestDraft.state !== "approved"
                  }
                >
                  <Zap />
                  执行计划
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    replayMutation.mutate({
                      draftId: latestDraft.id,
                      idempotencyKey: createIdempotencyKey("learning-replay"),
                    })
                  }
                  disabled={replayMutation.isPending}
                >
                  <RefreshCcw />
                  回放草稿
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    activePlan &&
                    undoMutation.mutate({
                      planId: activePlan.id,
                      idempotencyKey: createIdempotencyKey("learning-undo"),
                    })
                  }
                  disabled={undoMutation.isPending || !activePlan}
                >
                  <History />
                  回滚当前计划
                </Button>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-medium text-foreground/80">
                  治理动作队列
                </p>
                {latestDraftGovernanceActions.length > 0 ? (
                  latestDraftGovernanceActions.map(action => (
                    <div
                      key={action.id}
                      className="rounded-2xl border border-border/70 bg-background/40 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{action.type}</Badge>
                        <Badge variant={getStatusTone(action.status)}>
                          {action.status}
                        </Badge>
                        <Badge variant="outline">{action.resourceType}</Badge>
                        <p className="text-sm font-medium">{action.title}</p>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {action.summary}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        资源：{action.resourceType} / {action.resourceId} · 需要审批：
                        {action.requiresApproval ? "是" : "否"}
                      </p>
                      <div className="flex flex-wrap gap-3">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() =>
                            void handleCopyObservabilityJson("治理动作", action)
                          }
                        >
                          复制 JSON
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            void handleCopyFocusedObservabilityLink("治理动作", {
                              learningView: "governance",
                              learningDraftId: action.draftId,
                              learningGovernanceActionId: action.id,
                              learningAuditEventId: null,
                              learningAgentEnvelopeId: null,
                              learningReceiptKey: null,
                            });
                          }}
                        >
                          <ScrollText />
                          复制治理深链
                        </Button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="rounded-2xl border border-border/70 bg-background/40 px-4 py-4 text-sm text-muted-foreground">
                    当前草稿还没有待复核的治理动作。
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <p className="text-xs font-medium text-foreground/80">
                  自动化推荐
                </p>
                {latestDraftRecommendations.length > 0 ? (
                  latestDraftRecommendations.map(recommendation => {
                    const governanceAction =
                      recommendation.governanceActionId
                        ? governanceActionById.get(recommendation.governanceActionId)
                        : null;
                    return (
                      <div
                        key={recommendation.id}
                        className="rounded-2xl border border-border/70 bg-background/40 p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline">{recommendation.kind}</Badge>
                          <Badge variant={getStatusTone(recommendation.status)}>
                            {recommendation.status}
                          </Badge>
                          <p className="text-sm font-medium">
                            {recommendation.title}
                          </p>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {recommendation.reason}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          将创建规则：{recommendation.ruleDraft.label} ·{" "}
                          {recommendation.ruleDraft.scheduleType === "daily"
                            ? "每日"
                            : "每周"}{" "}
                          {recommendation.ruleDraft.time}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          治理状态：{governanceAction?.status ?? "pending"}
                        </p>
                        <div className="flex flex-wrap gap-3">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                              applyAutomationRecommendationMutation.mutate({
                                recommendationId: recommendation.id,
                                idempotencyKey: createIdempotencyKey(
                                  "learning-apply-automation"
                                ),
                              })
                            }
                            disabled={
                              applyAutomationRecommendationMutation.isPending ||
                              !recommendation.planId ||
                              recommendation.status === "applied"
                            }
                          >
                            <Zap />
                            应用到自动化
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                              undoAutomationRecommendationMutation.mutate({
                                recommendationId: recommendation.id,
                                idempotencyKey: createIdempotencyKey(
                                  "learning-undo-automation"
                                ),
                              })
                            }
                            disabled={
                              undoAutomationRecommendationMutation.isPending ||
                              recommendation.status !== "applied"
                            }
                          >
                            <History />
                            撤销自动化
                          </Button>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="rounded-2xl border border-border/70 bg-background/40 px-4 py-4 text-sm text-muted-foreground">
                    当前草稿还没有自动化推荐。
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-border/70 bg-background/40 px-4 py-6 text-sm text-muted-foreground">
              还没有生成学习计划草稿。先输入目标并生成第一份结构化草稿。
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-5">
        <AiExportPanel
          testId="learning-observability-export"
          title="学习闭环导出"
          description="导出最近的步骤证据、草稿、治理动作、审计日志、Agent Envelope 与幂等回执，便于复盘、排障或交给外部审查。"
          meta={`筛选结果：步骤证据 ${filteredStepEvidenceItems.length} · 草稿 ${filteredDrafts.length} · 治理 ${filteredGovernanceActions.length} · 审计 ${filteredAuditEvents.length} · Envelope ${filteredAgentEnvelopes.length} · 回执 ${filteredReceipts.length}`}
          actions={buildAiExportPanelActions({
            interactions: observabilityExportInteractions,
            copyLabel: "复制观测摘要",
            markdownLabel: "下载 Markdown",
            csvLabel: "导出 CSV",
            jsonLabel: "导出 JSON",
            extraActions: [
              {
                kind: "button",
                label: "重置筛选",
                variant: "outline",
                onClick: handleResetObservabilityFilters,
              },
              {
                kind: "button",
                label: "复制筛选深链",
                variant: "outline",
                onClick: () => {
                  void handleCopyObservabilityShareLink();
                },
              },
            ],
          })}
          className="rounded-xl border border-border/60 bg-background/35 p-4 xl:col-span-5"
        >
          <div className="grid gap-4 xl:grid-cols-[1fr_160px_180px_180px_180px_180px_180px]">
            <div className="space-y-2">
              <Label>搜索观测资产</Label>
              <Input
                value={observabilitySearch}
                onChange={event => setObservabilitySearch(event.target.value)}
                placeholder="搜索步骤证据 / 草稿 / 治理 / 审计 / agent / receipt"
              />
            </div>
            <div className="space-y-2">
              <Label>证据状态</Label>
              <Select
                value={evidenceStatusFilter}
                onValueChange={value =>
                  setEvidenceStatusFilter(
                    value as AiLearningPlanStepEvidenceStatusFilter
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部证据</SelectItem>
                  {Object.entries(AI_LEARNING_PLAN_STEP_EVIDENCE_STATUS_LABELS).map(
                    ([status, label]) => (
                      <SelectItem key={status} value={status}>
                        {label}
                      </SelectItem>
                    )
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>草稿状态</Label>
              <Select
                value={draftStateFilter}
                onValueChange={setDraftStateFilter}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部草稿</SelectItem>
                  {Array.from(new Set(recentDrafts.map(item => item.state))).map(
                    state => (
                      <SelectItem key={state} value={state}>
                        {state}
                      </SelectItem>
                    )
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>治理状态</Label>
              <Select
                value={governanceStatusFilter}
                onValueChange={setGovernanceStatusFilter}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部动作</SelectItem>
                  {Array.from(
                    new Set(recentGovernanceActions.map(item => item.status))
                  ).map(status => (
                    <SelectItem key={status} value={status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>审计过滤</Label>
              <Select
                value={auditEventFilter}
                onValueChange={setAuditEventFilter}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部事件</SelectItem>
                  {Array.from(new Set(recentAuditEvents.map(item => item.type))).map(
                    type => (
                      <SelectItem key={type} value={type}>
                        {type}
                      </SelectItem>
                    )
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Envelope 过滤</Label>
              <Select
                value={agentStatusFilter}
                onValueChange={setAgentStatusFilter}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部状态</SelectItem>
                  {Array.from(
                    new Set(recentAgentEnvelopes.map(item => item.status))
                  ).map(status => (
                    <SelectItem key={status} value={status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>回执过滤</Label>
              <Select
                value={receiptActionFilter}
                onValueChange={setReceiptActionFilter}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部动作</SelectItem>
                  {Array.from(new Set(recentReceipts.map(item => item.action))).map(
                    action => (
                      <SelectItem key={action} value={action}>
                        {action}
                      </SelectItem>
                    )
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>
        </AiExportPanel>

        <Card
          className="glass-card border-0"
          data-testid="learning-observability-drafts"
        >
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <GraduationCap size={18} className="text-rose-500" />
              草稿快照
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pb-5">
            {filteredDrafts.length > 0 ? (
              filteredDrafts.map(draft => (
                <div
                  key={draft.id}
                  className={`rounded-xl border p-3 ${
                    effectiveRouteSeed?.draftId === draft.id &&
                    effectiveRouteSeed.view === "drafts"
                      ? "border-sky-400 bg-sky-50/60 dark:border-sky-900/50 dark:bg-sky-950/10"
                      : "border-border/60 bg-background/40"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={getStatusTone(draft.state)}>
                      {draft.state}
                    </Badge>
                    <Badge variant="outline">rev {draft.revision}</Badge>
                  </div>
                  <p className="mt-2 text-sm font-medium">{draft.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {draft.summary}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {draft.horizon} · {draft.reviewWindow} ·{" "}
                    {formatUtcTimestamp(draft.updatedAt)}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void handleCopyObservabilityJson("学习草稿", draft)
                      }
                    >
                      复制 JSON
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        void handleCopyFocusedObservabilityLink("学习草稿", {
                          learningView: "drafts",
                          learningDraftId: draft.id,
                          learningGovernanceActionId: null,
                          learningAuditEventId: null,
                          learningAgentEnvelopeId: null,
                          learningReceiptKey: null,
                        });
                      }}
                    >
                      复制深链
                    </Button>
                  </div>
                  <Accordion
                    type="multiple"
                    value={openDraftItems}
                    onValueChange={setOpenDraftItems}
                    className="mt-3"
                  >
                    <AccordionItem value={`draft-${draft.id}`}>
                      <AccordionTrigger className="py-2 text-xs hover:no-underline">
                        查看草稿快照
                      </AccordionTrigger>
                      <AccordionContent>
                        <pre className="overflow-x-auto rounded-lg border border-border/60 bg-background/30 p-3 text-[11px] leading-5 text-muted-foreground">
                          {formatPrettyJson(draft)}
                        </pre>
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-border/60 bg-background/40 p-4 text-sm text-muted-foreground">
                当前筛选条件下没有学习草稿快照。
              </div>
            )}
          </CardContent>
        </Card>

        <Card
          className="glass-card border-0"
          data-testid="learning-observability-governance"
        >
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <ShieldCheck size={18} className="text-rose-500" />
              治理动作
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pb-5">
            {filteredGovernanceActions.length > 0 ? (
              filteredGovernanceActions.map(action => (
                <div
                  key={action.id}
                  className={`rounded-xl border p-3 ${
                    effectiveRouteSeed?.governanceActionId === action.id
                      ? "border-sky-400 bg-sky-50/60 dark:border-sky-900/50 dark:bg-sky-950/10"
                      : "border-border/60 bg-background/40"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={getStatusTone(action.status)}>
                      {action.status}
                    </Badge>
                    <Badge variant="outline">{action.type}</Badge>
                    <Badge variant="outline">{action.resourceType}</Badge>
                  </div>
                  <p className="mt-2 text-sm font-medium">{action.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {action.summary}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {action.resourceType} / {action.resourceId} ·{" "}
                    {formatUtcTimestamp(action.updatedAt)}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void handleCopyObservabilityJson("治理动作", action)
                      }
                    >
                      复制 JSON
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        void handleCopyFocusedObservabilityLink("治理动作", {
                          learningView: "governance",
                          learningDraftId: action.draftId,
                          learningGovernanceActionId: action.id,
                          learningAuditEventId: null,
                          learningAgentEnvelopeId: null,
                          learningReceiptKey: null,
                        });
                      }}
                    >
                      复制深链
                    </Button>
                  </div>
                  <Accordion
                    type="multiple"
                    value={openGovernanceItems}
                    onValueChange={setOpenGovernanceItems}
                    className="mt-3"
                  >
                    <AccordionItem value={`governance-${action.id}`}>
                      <AccordionTrigger className="py-2 text-xs hover:no-underline">
                        查看治理动作
                      </AccordionTrigger>
                      <AccordionContent>
                        <pre className="overflow-x-auto rounded-lg border border-border/60 bg-background/30 p-3 text-[11px] leading-5 text-muted-foreground">
                          {formatPrettyJson(action)}
                        </pre>
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-border/60 bg-background/40 p-4 text-sm text-muted-foreground">
                当前筛选条件下没有治理动作记录。
              </div>
            )}
          </CardContent>
        </Card>

        <Card
          className="glass-card border-0"
          data-testid="learning-observability-audit"
        >
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <ScrollText size={18} className="text-rose-500" />
              审计日志
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pb-5">
            {filteredAuditEvents.length > 0 ? (
              filteredAuditEvents.map(event => (
                <div
                  key={event.id}
                  className={`rounded-xl border p-3 ${
                    effectiveRouteSeed?.auditEventId === event.id
                      ? "border-sky-400 bg-sky-50/60 dark:border-sky-900/50 dark:bg-sky-950/10"
                      : "border-border/60 bg-background/40"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">{event.type}</Badge>
                    <Badge variant="outline">{event.actor}</Badge>
                  </div>
                  <p className="mt-2 text-sm font-medium">{event.summary}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {event.entityType} · {event.entityId} ·{" "}
                    {formatUtcTimestamp(event.createdAt)}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void handleCopyObservabilityJson(
                          "审计事件",
                          event
                        )
                      }
                    >
                      复制 JSON
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        void handleCopyFocusedObservabilityLink("审计事件", {
                          learningView: "audit",
                          learningGovernanceActionId: null,
                          learningAuditEventId: event.id,
                          learningAgentEnvelopeId: null,
                          learningReceiptKey: null,
                        });
                      }}
                    >
                      复制深链
                    </Button>
                  </div>
                  <Accordion
                    type="multiple"
                    value={openAuditItems}
                    onValueChange={setOpenAuditItems}
                    className="mt-3"
                  >
                    <AccordionItem value={`audit-${event.id}`}>
                      <AccordionTrigger className="py-2 text-xs hover:no-underline">
                        查看 payload
                      </AccordionTrigger>
                      <AccordionContent>
                        <pre className="overflow-x-auto rounded-lg border border-border/60 bg-background/30 p-3 text-[11px] leading-5 text-muted-foreground">
                          {formatPrettyJson(event)}
                        </pre>
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-border/60 bg-background/40 p-4 text-sm text-muted-foreground">
                当前筛选条件下没有可展示的审计日志。
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Bot size={18} className="text-rose-500" />
              Agent Envelope
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pb-5">
            {filteredAgentEnvelopes.length > 0 ? (
              filteredAgentEnvelopes.map(envelope => (
                <div
                  key={envelope.id}
                  className={`rounded-xl border p-3 ${
                    effectiveRouteSeed?.agentEnvelopeId === envelope.id
                      ? "border-sky-400 bg-sky-50/60 dark:border-sky-900/50 dark:bg-sky-950/10"
                      : "border-border/60 bg-background/40"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={getStatusTone(envelope.status)}>
                      {envelope.status}
                    </Badge>
                    <Badge variant="outline">{envelope.agent.role}</Badge>
                    <Badge variant="outline">{envelope.action}</Badge>
                  </div>
                  <p className="mt-2 text-sm font-medium">
                    {envelope.agent.id}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    schema: {envelope.inputSchema}
                    {envelope.outputSchema ? ` -> ${envelope.outputSchema}` : ""}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {envelope.log.routeScope} · {envelope.log.durationMs}ms ·{" "}
                    {formatUtcTimestamp(envelope.log.completedAt)}
                  </p>
                  {envelope.validation.issues.length > 0 ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      校验问题：{envelope.validation.issues[0]?.message}
                    </p>
                  ) : null}
                  {envelope.error ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      错误：{envelope.error.message}
                    </p>
                  ) : null}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void handleCopyObservabilityJson(
                          "Agent Envelope",
                          envelope
                        )
                      }
                    >
                      复制 JSON
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        void handleCopyFocusedObservabilityLink("Agent Envelope", {
                          learningView: "agents",
                          learningGovernanceActionId: null,
                          learningAuditEventId: null,
                          learningAgentEnvelopeId: envelope.id,
                          learningReceiptKey: null,
                        });
                      }}
                    >
                      复制深链
                    </Button>
                  </div>
                  <Accordion
                    type="multiple"
                    value={openAgentItems}
                    onValueChange={setOpenAgentItems}
                    className="mt-3"
                  >
                    <AccordionItem value={`agent-${envelope.id}`}>
                      <AccordionTrigger className="py-2 text-xs hover:no-underline">
                        查看 input / output payload
                      </AccordionTrigger>
                      <AccordionContent className="space-y-3">
                        <div className="space-y-1">
                          <p className="text-xs font-medium text-foreground/80">
                            Input Payload
                          </p>
                          <pre className="overflow-x-auto rounded-lg border border-border/60 bg-background/30 p-3 text-[11px] leading-5 text-muted-foreground">
                            {formatPrettyJson(envelope.inputPayload)}
                          </pre>
                        </div>
                        <div className="space-y-1">
                          <p className="text-xs font-medium text-foreground/80">
                            Output Payload
                          </p>
                          <pre className="overflow-x-auto rounded-lg border border-border/60 bg-background/30 p-3 text-[11px] leading-5 text-muted-foreground">
                            {formatPrettyJson(envelope.outputPayload)}
                          </pre>
                        </div>
                        <div className="space-y-1">
                          <p className="text-xs font-medium text-foreground/80">
                            Validation
                          </p>
                          <pre className="overflow-x-auto rounded-lg border border-border/60 bg-background/30 p-3 text-[11px] leading-5 text-muted-foreground">
                            {formatPrettyJson(envelope.validation)}
                          </pre>
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-border/60 bg-background/40 p-4 text-sm text-muted-foreground">
                当前筛选条件下没有 Agent Envelope 记录。
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <FileClock size={18} className="text-rose-500" />
              幂等回执
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pb-5">
            {filteredReceipts.length > 0 ? (
              filteredReceipts.map(receipt => (
                <div
                  key={`${receipt.action}:${receipt.idempotencyKey}`}
                  className={`rounded-xl border p-3 ${
                    effectiveRouteSeed?.receiptKey === receipt.idempotencyKey
                      ? "border-sky-400 bg-sky-50/60 dark:border-sky-900/50 dark:bg-sky-950/10"
                      : "border-border/60 bg-background/40"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">{receipt.action}</Badge>
                    <Badge variant="outline">{receipt.resourceType}</Badge>
                  </div>
                  <p className="mt-2 text-sm font-medium">
                    {receipt.idempotencyKey}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {receipt.resourceId} · {formatUtcTimestamp(receipt.createdAt)}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    snapshot keys: {summarizeSnapshot(receipt.responseSnapshot) || "none"}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void handleCopyObservabilityJson("幂等回执", receipt)
                      }
                    >
                      复制 JSON
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        void handleCopyFocusedObservabilityLink("幂等回执", {
                          learningView: "receipts",
                          learningGovernanceActionId: null,
                          learningAuditEventId: null,
                          learningAgentEnvelopeId: null,
                          learningReceiptKey: receipt.idempotencyKey,
                        });
                      }}
                    >
                      复制深链
                    </Button>
                  </div>
                  <Accordion
                    type="multiple"
                    value={openReceiptItems}
                    onValueChange={setOpenReceiptItems}
                    className="mt-3"
                  >
                    <AccordionItem
                      value={`receipt-${receipt.idempotencyKey}`}
                    >
                      <AccordionTrigger className="py-2 text-xs hover:no-underline">
                        查看 response snapshot
                      </AccordionTrigger>
                      <AccordionContent>
                        <pre className="overflow-x-auto rounded-lg border border-border/60 bg-background/30 p-3 text-[11px] leading-5 text-muted-foreground">
                          {formatPrettyJson(receipt.responseSnapshot)}
                        </pre>
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-border/60 bg-background/40 p-4 text-sm text-muted-foreground">
                当前筛选条件下没有幂等回执记录。
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
