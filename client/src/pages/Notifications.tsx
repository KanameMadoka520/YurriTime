import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useDelayedHighlightScroll } from "@/hooks/useDelayedHighlightScroll";
import { useNotificationsRouteSync } from "@/hooks/useNotificationsRouteSync";
import { useScrollTargetRegistry } from "@/hooks/useScrollTargetRegistry";
import { useNotificationCenter } from "@/hooks/useNotificationCenter";
import { formatRunTime } from "@/lib/aiDisplay";
import { buildAiAssistantHref } from "@/lib/aiAssistantRoute";
import { buildAlgorithmTrainingHref } from "@/lib/algorithmRoute";
import { buildProjectsHubHref } from "@/lib/projectsRoute";
import { buildCustomRecordsHref } from "@/lib/recordsRoute";
import {
  buildNotificationCenterDigestGroups,
  buildNotificationCenterProjectDigestGroups,
  buildNotificationCenterTriageSummary,
} from "@/lib/notificationCenter";
import { trpc } from "@/lib/trpc";
import type { AiAppliedOperation, AiRunRecord } from "@shared/ai";
import {
  BellRing,
  CheckCheck,
  ExternalLink,
  Filter,
  RefreshCw,
} from "lucide-react";
import { useLocation } from "wouter";
import { toast } from "sonner";

function buildProjectAutomationTriageAction(input: {
  projectId: number;
  scope: "all" | "unread" | "approvals" | "failed" | "completed" | "skipped";
}) {
  if (input.scope === "failed") {
    return {
      label: "在 AI 中排查该项目失败任务",
      href: buildAiAssistantHref({
        sectionId: "ai-automation-jobs",
        automationSourceKind: "project",
        automationSourceRecordId: input.projectId,
        automationJobStatus: "failed",
        automationJobSource: "project",
      }),
    };
  }

  if (input.scope === "completed") {
    return {
      label: "在 AI 中查看该项目完成任务",
      href: buildAiAssistantHref({
        sectionId: "ai-automation-jobs",
        automationSourceKind: "project",
        automationSourceRecordId: input.projectId,
        automationJobStatus: "completed",
        automationJobSource: "project",
      }),
    };
  }

  if (input.scope === "skipped") {
    return {
      label: "在 AI 中查看该项目跳过评估",
      href: buildAiAssistantHref({
        sectionId: "ai-automation-evaluations",
        automationSourceKind: "project",
        automationSourceRecordId: input.projectId,
        automationEvaluationScope: "skipped",
      }),
    };
  }

  return {
    label: "在 AI 中打开该项目自动化",
    href: buildAiAssistantHref({
      sectionId: "ai-automation-panel",
      automationSourceKind: "project",
      automationSourceRecordId: input.projectId,
    }),
  };
}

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

export default function Notifications() {
  const { loading } = useAuth({ redirectOnUnauthenticated: true });
  const { registerScrollTarget, scrollToTarget } =
    useScrollTargetRegistry<string>();
  const utils = trpc.useUtils();
  const [, setLocation] = useLocation();
  const {
    scope,
    setScope,
    projectFilterId,
    setProjectFilterId,
    highlightNotificationId,
    setHighlightNotificationId,
  } = useNotificationsRouteSync();
  const customRecordsQuery = trpc.customRecord.list.useQuery(undefined, {
    enabled: !loading,
    retry: false,
    refetchOnWindowFocus: true,
    refetchInterval: 60_000,
    refetchIntervalInBackground: true,
  });
  const {
    items,
    unreadCount,
    isLoading,
    isSaving,
    markRead,
    markAllRead,
    markManyRead,
  } = useNotificationCenter({ enabled: !loading });
  const confirmApprovalRunMutation = trpc.ai.confirmRun.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.contest.list.invalidate(),
        utils.problem.list.invalidate(),
        utils.customRecord.list.invalidate(),
        utils.pomodoro.list.invalidate(),
        utils.sleep.list.invalidate(),
        utils.schedule.list.invalidate(),
        utils.dailyGoal.list.invalidate(),
        utils.ai.listRuns.invalidate(),
        utils.automation.listJobs.invalidate(),
      ]);
    },
    onError: error => toast.error(error.message),
  });
  const batchConfirmApprovalRunsMutation = trpc.ai.confirmRunsBatch.useMutation(
    {
      onSuccess: async result => {
        await Promise.all([
          utils.contest.list.invalidate(),
          utils.problem.list.invalidate(),
          utils.customRecord.list.invalidate(),
          utils.pomodoro.list.invalidate(),
          utils.sleep.list.invalidate(),
          utils.schedule.list.invalidate(),
        utils.dailyGoal.list.invalidate(),
        utils.ai.listRuns.invalidate(),
        utils.automation.listJobs.invalidate(),
      ]);
      },
      onError: error => toast.error(error.message),
    }
  );
  const retryAutomationRuleMutation = trpc.automation.runRuleNow.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.automation.listJobs.invalidate(),
        utils.automation.listEvaluations.invalidate(),
        utils.automation.getDiagnostics.invalidate(),
        utils.automation.listRules.invalidate(),
        utils.ai.listRuns.invalidate(),
      ]);
    },
    onError: error => toast.error(error.message),
  });
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);

  const filteredItems = useMemo(
    () =>
      items.filter(item => {
        const matchesScope =
          scope === "unread"
            ? item.unread
            : scope === "approvals"
              ? item.kind === "approval"
              : scope === "failed"
                ? item.kind === "automation-failed"
                : scope === "completed"
                  ? item.kind === "automation-completed"
                  : scope === "skipped"
                    ? item.kind === "automation-skipped"
                    : true;
        if (!matchesScope) return false;
        return (
          projectFilterId == null || item.sourceRecordId === projectFilterId
        );
      }),
    [items, projectFilterId, scope]
  );
  const highlightedNotificationVisible =
    highlightNotificationId != null &&
    filteredItems.some(item => item.id === highlightNotificationId);
  const selectedItems = useMemo(
    () => filteredItems.filter(item => selectedItemIds.includes(item.id)),
    [filteredItems, selectedItemIds]
  );
  const filteredUnreadItemIds = useMemo(
    () => filteredItems.filter(item => item.unread).map(item => item.id),
    [filteredItems]
  );
  const triageSummary = useMemo(
    () => buildNotificationCenterTriageSummary(filteredItems),
    [filteredItems]
  );
  const digestGroups = useMemo(
    () => buildNotificationCenterDigestGroups(filteredItems),
    [filteredItems]
  );
  const projectDigestGroups = useMemo(
    () => buildNotificationCenterProjectDigestGroups(filteredItems, 4),
    [filteredItems]
  );
  const filteredUnreadCount = filteredUnreadItemIds.length;
  const selectedApprovalRunIds = useMemo(
    () =>
      selectedItems
        .filter(
          (item): item is (typeof selectedItems)[number] & { runId: string } =>
            item.kind === "approval" && item.runId != null
        )
        .map(item => item.runId),
    [selectedItems]
  );
  const selectedProjectIds = useMemo(
    () =>
      Array.from(
        new Set(
          selectedItems
            .map(item => item.sourceRecordId)
            .filter(
              (projectId): projectId is number =>
                Number.isInteger(projectId) && (projectId ?? 0) > 0
            )
        )
      ),
    [selectedItems]
  );
  const projectTitlesById = useMemo(() => {
    const records = Array.isArray(customRecordsQuery.data)
      ? customRecordsQuery.data
      : [];
    return new Map(
      records
        .filter(item => item.recordType === "project")
        .map(
          item => [item.id, item.title.trim() || `项目 #${item.id}`] as const
        )
    );
  }, [customRecordsQuery.data]);
  const selectedFailedItems = useMemo(
    () =>
      selectedItems.filter(
        (
          item
        ): item is (typeof selectedItems)[number] & {
          ruleId: string;
          createdAt: string;
        } => item.kind === "automation-failed" && item.ruleId != null
      ),
    [selectedItems]
  );
  const selectedFailedRuleIds = useMemo(
    () => Array.from(new Set(selectedFailedItems.map(item => item.ruleId))),
    [selectedFailedItems]
  );
  const visibleFailedItemsForSelectedRules = useMemo(
    () =>
      filteredItems.filter(
        (
          item
        ): item is (typeof filteredItems)[number] & {
          ruleId: string;
          createdAt: string;
        } =>
          item.kind === "automation-failed" &&
          item.ruleId != null &&
          selectedFailedRuleIds.includes(item.ruleId)
      ),
    [filteredItems, selectedFailedRuleIds]
  );
  const getLatestVisibleFailureNotificationIdsForRules = useCallback(
    (ruleIds: string[]) => {
      const latestByRule = new Map<
        string,
        {
          id: string;
          time: number;
        }
      >();

      for (const item of filteredItems) {
        if (item.kind !== "automation-failed" || item.ruleId == null) continue;
        if (!ruleIds.includes(item.ruleId)) continue;
        const nextTime = Date.parse(item.createdAt);
        const normalizedTime = Number.isFinite(nextTime) ? nextTime : 0;
        const current = latestByRule.get(item.ruleId);
        if (!current || normalizedTime >= current.time) {
          latestByRule.set(item.ruleId, {
            id: item.id,
            time: normalizedTime,
          });
        }
      }

      return Array.from(latestByRule.values()).map(item => item.id);
    },
    [filteredItems]
  );
  const selectedFailedNotificationIdsToMarkRead = useMemo(() => {
    return getLatestVisibleFailureNotificationIdsForRules(
      selectedFailedRuleIds
    );
  }, [getLatestVisibleFailureNotificationIdsForRules, selectedFailedRuleIds]);
  const duplicateFailedNotificationCount = Math.max(
    0,
    visibleFailedItemsForSelectedRules.length -
      selectedFailedNotificationIdsToMarkRead.length
  );

  useEffect(() => {
    setSelectedItemIds(current => {
      const allowed = new Set(filteredItems.map(item => item.id));
      return current.filter(id => allowed.has(id));
    });
  }, [filteredItems]);

  useDelayedHighlightScroll({
    highlightId: highlightNotificationId,
    targetExists: highlightedNotificationVisible,
    onScroll: notificationId => {
      scrollToTarget(`notification-item-${notificationId}`, {
        behavior: "smooth",
        block: "center",
      });
    },
    onClear: notificationId => {
      setHighlightNotificationId(current =>
        current === notificationId ? null : current
      );
    },
    onMissingTarget: notificationId => {
      const existsOutsideCurrentFilter = items.some(
        item => item.id === notificationId
      );
      if (!existsOutsideCurrentFilter) return;
      setHighlightNotificationId(current =>
        current === notificationId ? null : current
      );
    },
  });

  const handleOpenNotification = async (input: {
    id: string;
    href: string;
    unread: boolean;
  }) => {
    if (input.unread) {
      void markRead(input.id).catch(error => {
        toast.error(
          error instanceof Error
            ? `已打开通知，但保存已读状态失败：${error.message}`
            : "已打开通知，但保存已读状态失败"
        );
      });
    }
    setLocation(input.href);
  };

  const handleRetryAutomationRule = async (input: {
    notificationId: string;
    ruleId: string;
  }) => {
    const result = await retryAutomationRuleMutation.mutateAsync({
      ruleId: input.ruleId,
    });
    const targetHref =
      result?.id != null
        ? buildAiAssistantHref({
            sectionId: "ai-automation-jobs",
            automationRuleId: input.ruleId,
            automationJobId: result.id,
          })
        : null;
    toast.success(
      targetHref
        ? "自动化任务已重新加入执行队列，正在打开任务"
        : "自动化任务已重新加入执行队列"
    );
    const notificationIdsToMarkRead =
      getLatestVisibleFailureNotificationIdsForRules([input.ruleId]);
    if (notificationIdsToMarkRead.length > 0) {
      try {
        await markManyRead(notificationIdsToMarkRead);
      } catch (error) {
        toast.error(
          error instanceof Error
            ? `重试已加入执行队列，但保存已读状态失败：${error.message}`
            : "重试已加入执行队列，但保存已读状态失败"
        );
      }
      if (targetHref) {
        setLocation(targetHref);
      }
      return;
    }
    try {
      await markRead(input.notificationId);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? `重试已加入执行队列，但保存已读状态失败：${error.message}`
          : "重试已加入执行队列，但保存已读状态失败"
      );
    }
    if (targetHref) {
      setLocation(targetHref);
    }
  };

  const handleConfirmApprovalNotification = async (input: {
    notificationId: string;
    runId: string;
  }) => {
    let targetHref: string | null = null;
    try {
      const result = await confirmApprovalRunMutation.mutateAsync({
        runId: input.runId,
      });
      if (result.appliedOperations.length === 1) {
        targetHref = buildAppliedOperationHref(result.appliedOperations[0]!);
      }
    } catch {
      return;
    }

    try {
      await markRead(input.notificationId);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? `审批已写入系统，但保存已读状态失败：${error.message}`
          : "审批已写入系统，但保存已读状态失败"
      );
    }

    toast.success(
      targetHref
        ? "审批草稿已直接写入系统，正在打开结果"
        : "审批草稿已直接写入系统"
    );
    if (targetHref) {
      setLocation(targetHref);
    }
  };

  const toggleSelectedItem = (itemId: string, checked: boolean) => {
    setSelectedItemIds(current => {
      if (checked) {
        return current.includes(itemId) ? current : [...current, itemId];
      }
      return current.filter(id => id !== itemId);
    });
  };

  const selectAllFiltered = () => {
    setSelectedItemIds(filteredItems.map(item => item.id));
  };

  const clearSelection = () => {
    setSelectedItemIds([]);
  };

  const returnToAllScopeWhenUnread = () => {
    const unreadRouteActive =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("scope") === "unread";
    if (scope === "unread" || unreadRouteActive) {
      setScope("all");
    }
  };

  const handleBatchMarkRead = async () => {
    const selectedCount = selectedItemIds.length;
    try {
      await markManyRead(selectedItemIds);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? `批量已读保存失败：${error.message}`
          : "批量已读保存失败"
      );
      return;
    }
    toast.success(`已将${selectedCount}条通知标记为已读`);
    returnToAllScopeWhenUnread();
    clearSelection();
  };

  const handleMarkAllFilteredRead = async () => {
    await markAllRead(filteredUnreadItemIds);
    returnToAllScopeWhenUnread();
  };

  const handleBatchConfirmApprovals = async () => {
    if (selectedApprovalRunIds.length === 0) return;
    let targetHref: string | null = null;
    try {
      const result = await batchConfirmApprovalRunsMutation.mutateAsync({
        runIds: selectedApprovalRunIds,
      });
      if (result.confirmedRuns.length === 1) {
        targetHref = buildAppliedOperationHref(
          result.confirmedRuns[0]!.firstAppliedOperation ?? null
        );
      }
    } catch {
      return;
    }

    try {
      await markManyRead(
        selectedItems
          .filter(item => item.kind === "approval")
          .map(item => item.id)
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? `批量审批已写入系统，但保存已读状态失败：${error.message}`
          : "批量审批已写入系统，但保存已读状态失败"
      );
    }

    toast.success(
      targetHref
        ? `已批量确认 ${selectedApprovalRunIds.length} 份审批草稿，正在打开结果`
        : `已批量确认 ${selectedApprovalRunIds.length} 份审批草稿`
    );
    if (targetHref) {
      setLocation(targetHref);
    }
    returnToAllScopeWhenUnread();
    clearSelection();
  };

  const handleBatchRetryFailed = async () => {
    if (selectedFailedRuleIds.length === 0) return;
    let targetHref: string | null = null;
    for (const ruleId of selectedFailedRuleIds) {
      const result = await retryAutomationRuleMutation.mutateAsync({ ruleId });
      if (selectedFailedRuleIds.length === 1 && result?.id != null) {
        targetHref = buildAiAssistantHref({
          sectionId: "ai-automation-jobs",
          automationRuleId: ruleId,
          automationJobId: result.id,
        });
      }
    }
    toast.success(
      targetHref
        ? `已将${selectedFailedRuleIds.length}条规则重新加入执行队列，正在打开任务`
        : `已将${selectedFailedRuleIds.length}条规则重新加入执行队列`
    );
    try {
      await markManyRead(selectedFailedNotificationIdsToMarkRead);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? `批量重试已加入执行队列，但保存已读状态失败：${error.message}`
          : "批量重试已加入执行队列，但保存已读状态失败"
      );
    }
    if (targetHref) {
      setLocation(targetHref);
    }
    returnToAllScopeWhenUnread();
    clearSelection();
  };

  const resolveProjectLabel = (projectId: number | null | undefined) => {
    if (projectId == null) return null;
    return projectTitlesById.get(projectId) ?? `项目 #${projectId}`;
  };
  const activeProjectFilterLabel = resolveProjectLabel(projectFilterId);
  const projectAutomationTriage = useMemo(() => {
    if (projectFilterId == null) return null;
    return buildProjectAutomationTriageAction({
      projectId: projectFilterId,
      scope,
    });
  }, [projectFilterId, scope]);
  const selectedProjectAutomationTriages = useMemo(
    () =>
      selectedProjectIds
        .map(projectId => {
          const baseAction = buildProjectAutomationTriageAction({
            projectId,
            scope,
          });
          const projectLabel =
            resolveProjectLabel(projectId) ?? `项目 #${projectId}`;
          return {
            projectId,
            projectLabel,
            href: baseAction.href,
          };
        })
        .sort((left, right) =>
          left.projectLabel.localeCompare(right.projectLabel)
        ),
    [resolveProjectLabel, scope, selectedProjectIds]
  );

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
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight flex items-center gap-2">
            <BellRing className="text-sky-500" size={24} />
            通知中心
          </h1>
          <p className="text-muted-foreground mt-1 text-sm lg:text-base max-w-2xl">
            统一查看 AI 待审批草稿和自动化执行结果，并管理已读状态。
          </p>
        </div>
      </div>

      <div className="px-4 lg:px-8 space-y-6">
        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Filter size={18} className="text-violet-500" />
                通知总览
              </CardTitle>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={selectAllFiltered}
                  disabled={filteredItems.length === 0}
                >
                  全选当前筛选
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={clearSelection}
                  disabled={selectedItemIds.length === 0}
                >
                  清空选择
                </Button>
                <Button
                  size="sm"
                  variant={scope === "all" ? "default" : "outline"}
                  onClick={() => setScope("all")}
                >
                  全部
                </Button>
                <Button
                  size="sm"
                  variant={scope === "unread" ? "default" : "outline"}
                  onClick={() => setScope("unread")}
                >
                  未读
                </Button>
                <Button
                  size="sm"
                  variant={scope === "approvals" ? "default" : "outline"}
                  onClick={() => setScope("approvals")}
                >
                  待审批
                </Button>
                <Button
                  size="sm"
                  variant={scope === "failed" ? "default" : "outline"}
                  onClick={() => setScope("failed")}
                >
                  失败任务
                </Button>
                <Button
                  size="sm"
                  variant={scope === "completed" ? "default" : "outline"}
                  onClick={() => setScope("completed")}
                >
                  已完成
                </Button>
                <Button
                  size="sm"
                  variant={scope === "skipped" ? "default" : "outline"}
                  onClick={() => setScope("skipped")}
                >
                  已跳过
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void handleMarkAllFilteredRead()}
                  disabled={filteredUnreadItemIds.length === 0 || isSaving}
                >
                  <CheckCheck />
                  当前列表全已读
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 pb-5">
            <div className="grid gap-3 md:grid-cols-3">
              <div className="rounded-xl border border-border/60 bg-background/40 p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  全局未读
                </p>
                <p className="mt-2 text-2xl font-semibold">{unreadCount}</p>
                {scope !== "all" || projectFilterId != null ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    当前筛选未读 {filteredUnreadCount}
                  </p>
                ) : null}
              </div>
              <div className="rounded-xl border border-border/60 bg-background/40 p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  当前列表
                </p>
                <p className="mt-2 text-2xl font-semibold">
                  {filteredItems.length}
                </p>
                {projectFilterId != null ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    当前仅显示
                    {activeProjectFilterLabel}
                    {activeProjectFilterLabel !== `项目 #${projectFilterId}`
                      ? ` (#${projectFilterId})`
                      : ""}{" "}
                    的通知
                  </p>
                ) : null}
              </div>
              <div className="rounded-xl border border-border/60 bg-background/40 p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  分诊建议
                </p>
                <p className="mt-2 text-sm font-medium">
                  {triageSummary.recommendedActionLabel}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {triageSummary.headline}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  失败 {triageSummary.failedCount} · 待审批{" "}
                  {triageSummary.approvalCount} · 跳过{" "}
                  {triageSummary.skippedCount} · 关联项目{" "}
                  {triageSummary.projectLinkedCount}
                </p>
              </div>
            </div>

            {digestGroups.length > 0 ? (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                {digestGroups.map(group => (
                  <button
                    key={group.scope}
                    type="button"
                    className="rounded-xl border border-border/60 bg-background/30 p-4 text-left transition hover:bg-background/60"
                    onClick={() => setScope(group.scope)}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium">{group.label}</p>
                      <Badge variant="outline">
                        未读 {group.unreadCount} / {group.count}
                      </Badge>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {group.actionLabel}
                      {group.latestAt
                        ? ` · 最新 ${formatRunTime(group.latestAt)}`
                        : ""}
                    </p>
                  </button>
                ))}
              </div>
            ) : null}

            {projectDigestGroups.length > 0 ? (
              <div className="rounded-xl border border-border/60 bg-background/30 p-4">
                <p className="text-sm font-medium">项目通知热点</p>
                <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-4">
                  {projectDigestGroups.map(group => {
                    const projectLabel =
                      projectTitlesById.get(group.projectId) ??
                      `项目 #${group.projectId}`;
                    return (
                      <button
                        key={group.projectId}
                        type="button"
                        className="rounded-lg border border-border/60 bg-background/40 p-3 text-left transition hover:bg-background/60"
                        onClick={() => setProjectFilterId(group.projectId)}
                      >
                        <p className="text-sm font-medium">{projectLabel}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          未读 {group.unreadCount} / {group.count} · 失败{" "}
                          {group.failedCount} · 跳过 {group.skippedCount}
                        </p>
                        {group.latestAt ? (
                          <p className="mt-1 text-xs text-muted-foreground">
                            最新 {formatRunTime(group.latestAt)}
                          </p>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {projectFilterId != null ? (
              <div className="rounded-xl border border-border/60 bg-background/30 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">
                      已按
                      {activeProjectFilterLabel}
                      {activeProjectFilterLabel !== `项目 #${projectFilterId}`
                        ? ` (#${projectFilterId})`
                        : ""}{" "}
                      过滤通知
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      你可以继续切换失败 / 完成 /
                      已跳过等范围，也可以一键恢复全部项目。
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {projectAutomationTriage ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setLocation(projectAutomationTriage.href)
                        }
                      >
                        {projectAutomationTriage.label}
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setLocation(
                          buildProjectsHubHref({
                            projectId: projectFilterId,
                            section: "automation",
                          })
                        )
                      }
                    >
                      回项目中心看该项目
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setProjectFilterId(null)}
                    >
                      清除项目筛选
                    </Button>
                  </div>
                </div>
              </div>
            ) : null}

            <div className="rounded-xl border border-border/60 bg-background/30 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">
                    已选 {selectedItemIds.length} 条通知
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {duplicateFailedNotificationCount > 0
                      ? `同一规则的多条失败通知会合并重试；本次只会把每条规则最新一条失败通知标为已读。`
                      : "可对当前筛选列表执行批量已读、批量审批、批量重试失败任务。"}
                  </p>
                  {selectedProjectAutomationTriages.length > 0 ? (
                    <p className="mt-2 text-xs text-muted-foreground">
                      当前选择涉及 {selectedProjectAutomationTriages.length}{" "}
                      个项目，可直接进入 AI 逐个分诊。
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void handleBatchMarkRead()}
                    disabled={selectedItemIds.length === 0 || isSaving}
                  >
                    <CheckCheck />
                    批量已读
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void handleBatchConfirmApprovals()}
                    disabled={
                      selectedApprovalRunIds.length === 0 ||
                      batchConfirmApprovalRunsMutation.isPending
                    }
                  >
                    <CheckCheck />
                    批量审批
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void handleBatchRetryFailed()}
                    disabled={
                      selectedFailedRuleIds.length === 0 ||
                      retryAutomationRuleMutation.isPending
                    }
                  >
                    <RefreshCw />
                    批量重试
                  </Button>
                </div>
              </div>
              {selectedProjectAutomationTriages.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedProjectAutomationTriages.map(item => (
                    <Button
                      key={`selected-project-triage-${item.projectId}`}
                      size="sm"
                      variant="ghost"
                      onClick={() => setLocation(item.href)}
                    >
                      分诊 {item.projectLabel}
                    </Button>
                  ))}
                </div>
              ) : null}
            </div>

            {isLoading ? (
              <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-6 text-sm text-muted-foreground">
                正在加载通知...
              </div>
            ) : filteredItems.length === 0 ? (
              <div
                className="rounded-xl border border-dashed border-border/60 bg-background/30 px-4 py-8 text-sm text-muted-foreground"
                data-testid="notifications-empty-state"
              >
                <p>
                  {scope === "unread" ? "当前没有未读通知。" : "当前没有通知。"}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {scope !== "all" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setScope("all")}
                    >
                      查看全部通知
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setLocation("/ai")}
                  >
                    打开 AI 工作台
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setLocation(buildProjectsHubHref())}
                  >
                    查看项目目标
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredItems.map(item => {
                  const projectLabel = resolveProjectLabel(item.sourceRecordId);
                  return (
                    <div
                      key={item.id}
                      id={`notification-item-${item.id}`}
                      ref={registerScrollTarget(`notification-item-${item.id}`)}
                      data-testid={`notification-item-${item.id}`}
                      data-notification-id={item.id}
                      data-highlighted={
                        highlightNotificationId === item.id ? "true" : "false"
                      }
                      className={`rounded-xl border p-4 ${
                        highlightNotificationId === item.id
                          ? "border-amber-300 bg-amber-50/80 dark:border-amber-700 dark:bg-amber-950/20"
                          : item.unread
                            ? "border-sky-300 bg-sky-50/60 dark:border-sky-900/50 dark:bg-sky-950/10"
                            : "border-border/60 bg-background/40"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <Checkbox
                            checked={selectedItemIds.includes(item.id)}
                            onCheckedChange={checked =>
                              toggleSelectedItem(item.id, checked === true)
                            }
                            aria-label={`选择通知 ${item.title}`}
                          />
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-medium">
                                {item.title}
                              </p>
                              <Badge variant="outline">
                                {item.sourceLabel}
                              </Badge>
                              {projectLabel ? (
                                <Badge variant="outline">
                                  项目：{projectLabel}
                                </Badge>
                              ) : null}
                              {item.unread ? <Badge>未读</Badge> : null}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {formatRunTime(item.createdAt)}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {item.body}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {(item.actions && item.actions.length > 0
                            ? item.actions
                            : [
                                {
                                  key: "open",
                                  label: "打开",
                                  href: item.href,
                                },
                              ]
                          ).map((action, index) => (
                            <Button
                              key={`${item.id}:${action.key}:${action.label}`}
                              size="sm"
                              variant={
                                action.key === "open" || index === 0
                                  ? "default"
                                  : "outline"
                              }
                              onClick={() =>
                                void handleOpenNotification({
                                  id: item.id,
                                  href: action.href,
                                  unread: item.unread,
                                })
                              }
                            >
                              <ExternalLink />
                              {action.label}
                            </Button>
                          ))}
                          {item.unread ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => void markRead(item.id)}
                              disabled={isSaving}
                            >
                              标为已读
                            </Button>
                          ) : null}
                          {item.kind === "automation-failed" && item.ruleId ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                void handleRetryAutomationRule({
                                  notificationId: item.id,
                                  ruleId: item.ruleId!,
                                })
                              }
                              aria-label={`重试通知 ${item.title}`}
                              disabled={retryAutomationRuleMutation.isPending}
                            >
                              <RefreshCw />
                              重试
                            </Button>
                          ) : null}
                          {item.kind === "approval" && item.runId ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                void handleConfirmApprovalNotification({
                                  notificationId: item.id,
                                  runId: item.runId!,
                                })
                              }
                              disabled={confirmApprovalRunMutation.isPending}
                            >
                              <CheckCheck />
                              快速确认
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
