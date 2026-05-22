import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Link, useLocation, useSearch } from "wouter";
import { useConsumeRouteQuery } from "@/hooks/useConsumeRouteQuery";
import { useDelayedHighlightScroll } from "@/hooks/useDelayedHighlightScroll";
import { useScrollTargetRegistry } from "@/hooks/useScrollTargetRegistry";
import { trpc } from "@/lib/trpc";
import { buildAiAssistantHref } from "@/lib/aiAssistantRoute";
import { buildCustomRecordsHref } from "@/lib/recordsRoute";
import { buildFileManagerHref } from "@/lib/filesRoute";
import { type AutomationRuleHealthState } from "@/lib/aiAutomationDisplay";
import { buildOperationsHealthHref } from "@/lib/operationsRoute";
import {
  buildProjectAutomationHealthSummaries,
  buildProjectAutomationNotificationAction,
  buildProjectAutomationRulePreview,
  buildProjectAutomationRules,
  buildProjectActionLinks,
  buildProjectAgingInsights,
  buildProjectRecoveryBatchHref,
  buildDailyGoalOverview,
  buildDailyGoalSeries,
  buildProjectBoard,
  buildProjectFileActionLinks,
  buildProjectHubRecords,
  buildProjectHubSummary,
  buildProjectPlanArchive,
  buildProjectRecoveryPulse,
  buildProjectTagSummary,
  listRecentProjectFiles,
  listProjectNextActions,
  mergeProjectAutomationRules,
  type ProjectBulkRuleMode,
  type ProjectAutomationHealthSummary,
  type ProjectHubRecord,
} from "@/lib/projectHub";
import {
  type ProjectsHubSection,
  parseProjectHubProjectId,
  parseProjectsHubSection,
} from "@/lib/projectsRoute";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { GitBranchPlus, Target, Bot, Calendar, ArrowRight } from "lucide-react";
import { toast } from "sonner";

const BOARD_COLUMN_STYLES = {
  todo: "border-slate-300/70 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-950/20",
  doing:
    "border-sky-300/70 bg-sky-50/70 dark:border-sky-700 dark:bg-sky-950/20",
  blocked:
    "border-amber-300/70 bg-amber-50/70 dark:border-amber-700 dark:bg-amber-950/20",
  done: "border-emerald-300/70 bg-emerald-50/70 dark:border-emerald-700 dark:bg-emerald-950/20",
} as const;

const PROJECT_AUTOMATION_HEALTH_STYLES: Record<
  AutomationRuleHealthState,
  string
> = {
  "attention-failed":
    "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
  "attention-skipped":
    "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
  "active-running":
    "bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300",
  "active-pending":
    "bg-violet-100 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300",
  "ok-enqueued":
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  "ok-completed":
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  paused:
    "bg-slate-100 text-slate-700 dark:bg-slate-900/60 dark:text-slate-300",
  idle: "bg-muted text-muted-foreground",
};

function getProjectAutomationBadgeTone(
  summary: Pick<ProjectAutomationHealthSummary, "primaryRuleState" | "status">
) {
  if (summary.primaryRuleState) {
    return PROJECT_AUTOMATION_HEALTH_STYLES[summary.primaryRuleState];
  }

  if (summary.status === "attention") {
    return PROJECT_AUTOMATION_HEALTH_STYLES["attention-skipped"];
  }
  if (summary.status === "active") {
    return PROJECT_AUTOMATION_HEALTH_STYLES["active-pending"];
  }
  if (summary.status === "healthy") {
    return PROJECT_AUTOMATION_HEALTH_STYLES["ok-completed"];
  }
  if (summary.status === "paused") {
    return PROJECT_AUTOMATION_HEALTH_STYLES.paused;
  }
  return PROJECT_AUTOMATION_HEALTH_STYLES.idle;
}

function getProjectAutomationFeatureSummary(
  summary: Pick<
    ProjectAutomationHealthSummary,
    "planningRuleId" | "workflowRuleId" | "ruleCount" | "enabledRuleCount"
  >
) {
  const features: string[] = [];
  if (summary.planningRuleId) features.push("规划");
  if (summary.workflowRuleId) features.push("工作流");

  const parts = [
    `${summary.ruleCount} 条规则`,
    features.length > 0 ? features.join(" / ") : "项目规则",
  ];
  if (summary.enabledRuleCount < summary.ruleCount) {
    parts.push(`启用 ${summary.enabledRuleCount} 条`);
  }
  return parts.join(" · ");
}

function getProjectAutomationNote(
  summary: Pick<ProjectAutomationHealthSummary, "note">
) {
  return summary.note;
}

function formatProjectAutomationRuleKindLabel(
  kind: ProjectAutomationHealthSummary["primaryRuleKind"]
) {
  return kind === "planning"
    ? "规划"
    : kind === "workflow"
      ? "工作流"
      : "项目规则";
}

function getProjectAutomationActivitySummary(
  summary: Pick<
    ProjectAutomationHealthSummary,
    "recentEnqueuedCount" | "recentSkippedCount" | "recentFailedCount"
  >
) {
  if (
    summary.recentFailedCount <= 0 &&
    summary.recentSkippedCount <= 0 &&
    summary.recentEnqueuedCount <= 0
  ) {
    return "";
  }

  return `失败 ${summary.recentFailedCount} · 跳过 ${summary.recentSkippedCount} · 已入队 ${summary.recentEnqueuedCount}`;
}

function clampPercent(value: number) {
  return Math.max(0, Math.min(100, value));
}

function formatPercent(value: number) {
  return `${Math.round(clampPercent(value))}%`;
}

export default function ProjectsHub() {
  const [, setLocation] = useLocation();
  const routeSearch = useSearch();
  const { registerScrollTarget, scrollToTarget } =
    useScrollTargetRegistry<string>();
  const utils = trpc.useUtils();
  const queryOptions = {
    retry: false,
    refetchOnWindowFocus: false,
  } as const;
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const customRecords =
    trpc.customRecord.list.useQuery(undefined, queryOptions).data ?? [];
  const files = trpc.file.list.useQuery(undefined, queryOptions).data ?? [];
  const dailyGoals =
    trpc.dailyGoal.list.useQuery(undefined, queryOptions).data ?? [];
  const automationRules =
    trpc.automation.listRules.useQuery(undefined, queryOptions).data ?? [];
  const automationJobs =
    trpc.automation.listJobs.useQuery(undefined, queryOptions).data ?? [];
  const automationEvaluations =
    trpc.automation.listEvaluations.useQuery(undefined, queryOptions).data ??
    [];
  const setDailyGoalMutation = trpc.dailyGoal.set.useMutation({
    onSuccess: async () => {
      await utils.dailyGoal.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const saveAutomationRulesMutation = trpc.automation.saveRules.useMutation({
    onSuccess: async () => {
      await utils.automation.listRules.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  const projectRecords = useMemo(
    () => buildProjectHubRecords(customRecords),
    [customRecords]
  );
  const projectTags = useMemo(
    () => buildProjectTagSummary(projectRecords),
    [projectRecords]
  );
  const [selectedTag, setSelectedTag] = useState("all");
  const [selectedProjectIds, setSelectedProjectIds] = useState<number[]>([]);
  const [highlightProjectId, setHighlightProjectId] = useState<number | null>(
    null
  );
  const [highlightSection, setHighlightSection] =
    useState<ProjectsHubSection | null>(null);
  const [bulkRuleDialogState, setBulkRuleDialogState] = useState<{
    mode: ProjectBulkRuleMode;
    records: Pick<
      ProjectHubRecord,
      "id" | "title" | "statusLabel" | "nextStep" | "impact" | "plainNotes"
    >[];
  } | null>(null);

  useEffect(() => {
    if (selectedTag === "all") return;
    if (projectTags.some(item => item.tag === selectedTag)) return;
    setSelectedTag("all");
  }, [projectTags, selectedTag]);

  useEffect(() => {
    const validProjectIds = new Set(projectRecords.map(record => record.id));
    setSelectedProjectIds(current => {
      const next = current.filter(id => validProjectIds.has(id));
      return next.length === current.length ? current : next;
    });
    setHighlightProjectId(current =>
      current != null && !validProjectIds.has(current) ? null : current
    );
  }, [projectRecords]);

  useConsumeRouteQuery({
    search: routeSearch,
    onConsume: params => {
      const projectId = parseProjectHubProjectId(params.get("projectId"));
      const section = parseProjectsHubSection(params.get("section"));
      if (projectId == null && section == null) return null;

      if (projectId != null) {
        setSelectedTag("all");
        setSelectedProjectIds([projectId]);
        setHighlightProjectId(projectId);
      }
      if (section != null) {
        setHighlightSection(section);
      }

      return "/projects";
    },
    replaceRoute: href => {
      setLocation(href, { replace: true });
    },
  });

  const filteredProjectRecords = useMemo(
    () =>
      selectedTag === "all"
        ? projectRecords
        : projectRecords.filter(record =>
            record.displayTags.includes(selectedTag)
          ),
    [projectRecords, selectedTag]
  );
  const projectBoard = useMemo(
    () => buildProjectBoard(filteredProjectRecords),
    [filteredProjectRecords]
  );
  const highlightedProjectVisible =
    highlightProjectId != null &&
    filteredProjectRecords.some(record => record.id === highlightProjectId);
  const highlightedSectionVisible = highlightSection === "automation";

  useDelayedHighlightScroll({
    highlightId: highlightProjectId,
    targetExists: highlightedProjectVisible,
    onScroll: projectId => {
      if (highlightSection === "automation") return;
      scrollToTarget(`project-board-record-${projectId}`, {
        behavior: "smooth",
        block: "center",
      });
    },
    onClear: projectId => {
      setHighlightProjectId(current =>
        current === projectId ? null : current
      );
    },
  });

  useDelayedHighlightScroll({
    highlightId: highlightSection,
    targetExists: highlightedSectionVisible,
    onScroll: section => {
      if (section !== "automation") return;
      scrollToTarget("project-automation-overview", {
        behavior: "smooth",
        block: "center",
      });
    },
    onClear: section => {
      setHighlightSection(current => (current === section ? null : current));
    },
  });
  const projectNextActions = useMemo(
    () => listProjectNextActions(filteredProjectRecords),
    [filteredProjectRecords]
  );
  const projectAgingInsights = useMemo(
    () =>
      buildProjectAgingInsights({
        records: filteredProjectRecords,
        today,
      }),
    [filteredProjectRecords, today]
  );
  const projectRecoveryPulse = useMemo(
    () =>
      buildProjectRecoveryPulse({
        records: filteredProjectRecords,
        today,
      }),
    [filteredProjectRecords, today]
  );
  const projectRecoveryBatchHref = useMemo(
    () =>
      buildProjectRecoveryBatchHref({
        pulse: projectRecoveryPulse,
        records: filteredProjectRecords,
      }),
    [filteredProjectRecords, projectRecoveryPulse]
  );
  const planArchive = useMemo(
    () => buildProjectPlanArchive(customRecords),
    [customRecords]
  );
  const recentFiles = useMemo(() => listRecentProjectFiles(files), [files]);
  const dailyGoalSeries = useMemo(
    () => buildDailyGoalSeries(dailyGoals, today),
    [dailyGoals, today]
  );
  const dailyGoalOverview = useMemo(
    () => buildDailyGoalOverview(dailyGoals, today),
    [dailyGoals, today]
  );
  const summary = useMemo(
    () =>
      buildProjectHubSummary({
        projectRecords,
        dailyGoals,
        customRecords,
        today,
      }),
    [customRecords, dailyGoals, projectRecords, today]
  );
  const projectAutomationSummaries = useMemo(
    () =>
      buildProjectAutomationHealthSummaries({
        records: projectRecords,
        rules: automationRules,
        jobs: automationJobs,
        evaluationEvents: automationEvaluations,
        limit: projectRecords.length,
      }),
    [automationEvaluations, automationJobs, automationRules, projectRecords]
  );
  const projectAutomationByRecordId = useMemo(() => {
    return new Map(
      projectAutomationSummaries
        .filter(summary => summary.ruleCount > 0)
        .map(summary => [summary.projectId, summary] as const)
    );
  }, [projectAutomationSummaries]);
  const projectAutomationOverview = useMemo(() => {
    const linkedSummaries = projectAutomationSummaries.filter(
      summary => summary.ruleCount > 0
    );

    return {
      linkedProjects: linkedSummaries.length,
      attentionProjects: linkedSummaries.filter(
        summary => summary.status === "attention"
      ).length,
      activeProjects: linkedSummaries.filter(
        summary => summary.status === "active"
      ).length,
      healthyProjects: linkedSummaries.filter(
        summary => summary.status === "healthy"
      ).length,
    };
  }, [projectAutomationSummaries]);
  const selectedProjectIdSet = useMemo(
    () => new Set(selectedProjectIds),
    [selectedProjectIds]
  );
  const filteredProjectIds = useMemo(
    () => filteredProjectRecords.map(record => record.id),
    [filteredProjectRecords]
  );
  const filteredProjectIdSet = useMemo(
    () => new Set(filteredProjectIds),
    [filteredProjectIds]
  );
  const selectedProjectRecords = useMemo(
    () => projectRecords.filter(record => selectedProjectIdSet.has(record.id)),
    [projectRecords, selectedProjectIdSet]
  );
  const selectedProjectAutomationHref = useMemo(() => {
    if (selectedProjectRecords.length !== 1) return null;
    return buildAiAssistantHref({
      sectionId: "ai-automation-panel",
      automationSourceKind: "project",
      automationSourceRecordId: selectedProjectRecords[0]!.id,
    });
  }, [selectedProjectRecords]);
  const selectedProjectsAutomationOverviewHref = useMemo(() => {
    if (selectedProjectRecords.length <= 1) return null;
    return buildAiAssistantHref({
      sectionId: "ai-automation-operations",
    });
  }, [selectedProjectRecords]);
  const selectedProjectAutomationTriages = useMemo(
    () =>
      selectedProjectRecords
        .map(record => ({
          id: record.id,
          title: record.title.trim() || `项目 #${record.id}`,
          href: buildAiAssistantHref({
            sectionId: "ai-automation-panel",
            automationSourceKind: "project",
            automationSourceRecordId: record.id,
          }),
        }))
        .sort((left, right) => left.title.localeCompare(right.title)),
    [selectedProjectRecords]
  );
  const bulkRuleSnapshotRecords = bulkRuleDialogState?.records ?? [];
  const generatedBulkRules = useMemo(
    () =>
      bulkRuleDialogState
        ? buildProjectAutomationRules(
            bulkRuleDialogState.records,
            bulkRuleDialogState.mode
          )
        : [],
    [bulkRuleDialogState]
  );
  const existingAutomationRuleIdSet = useMemo(
    () => new Set(automationRules.map(rule => rule.id)),
    [automationRules]
  );
  const generatedBulkRulePreview = useMemo(
    () =>
      buildProjectAutomationRulePreview(
        generatedBulkRules,
        bulkRuleSnapshotRecords,
        existingAutomationRuleIdSet
      ),
    [bulkRuleSnapshotRecords, existingAutomationRuleIdSet, generatedBulkRules]
  );
  const mergedBulkRules = useMemo(
    () => mergeProjectAutomationRules(automationRules, generatedBulkRules),
    [automationRules, generatedBulkRules]
  );
  const selectedVisibleProjectCount = useMemo(
    () => selectedProjectIds.filter(id => filteredProjectIdSet.has(id)).length,
    [filteredProjectIdSet, selectedProjectIds]
  );
  const hiddenSelectedProjectCount =
    selectedProjectRecords.length - selectedVisibleProjectCount;
  const hasHiddenSelectedProjects = hiddenSelectedProjectCount > 0;
  const bulkRuleUpdatedCount = useMemo(
    () =>
      generatedBulkRules.filter(rule =>
        existingAutomationRuleIdSet.has(rule.id)
      ).length,
    [existingAutomationRuleIdSet, generatedBulkRules]
  );
  const bulkRuleNewCount = generatedBulkRules.length - bulkRuleUpdatedCount;
  const bulkRuleWillOverflow = mergedBulkRules.length > 32;
  const isAutomationOverviewHighlighted = highlightSection === "automation";
  const revealAutomationOverview = (successMessage: string) => {
    setHighlightSection("automation");
    toast.success(`${successMessage} 已定位到项目自动化总览。`);
  };
  const operationsHealthHref = useMemo(
    () =>
      buildOperationsHealthHref({
        projectId:
          selectedProjectRecords.length === 1
            ? selectedProjectRecords[0]!.id
            : null,
        projectsSection: "automation",
      }),
    [selectedProjectRecords]
  );
  const [todayTargetDraft, setTodayTargetDraft] = useState(
    dailyGoalOverview.todayTarget > 0
      ? String(dailyGoalOverview.todayTarget)
      : "3"
  );

  useEffect(() => {
    setTodayTargetDraft(
      dailyGoalOverview.todayTarget > 0
        ? String(dailyGoalOverview.todayTarget)
        : "3"
    );
  }, [dailyGoalOverview.todayTarget]);

  const handleSaveTodayTarget = async () => {
    const parsed = Number(todayTargetDraft.trim());
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 100) {
      toast.error("今日目标需要是 0 到 100 之间的整数");
      return;
    }

    await setDailyGoalMutation.mutateAsync({
      date: today,
      target: parsed,
    });
    toast.success("今日算法目标已更新");
  };

  const toggleProjectSelection = (projectId: number, checked: boolean) => {
    setSelectedProjectIds(current => {
      if (checked) {
        if (current.includes(projectId)) return current;
        return [...current, projectId];
      }
      return current.filter(id => id !== projectId);
    });
  };

  const handleSelectAllVisibleProjects = () => {
    if (filteredProjectIds.length === 0) return;
    setSelectedProjectIds(current =>
      Array.from(new Set([...current, ...filteredProjectIds]))
    );
  };

  const handleClearSelectedProjects = () => {
    setSelectedProjectIds([]);
  };

  const handleKeepVisibleSelectedProjects = () => {
    setSelectedProjectIds(current =>
      current.filter(id => filteredProjectIdSet.has(id))
    );
  };

  const handleOpenBulkRuleDialog = (mode: ProjectBulkRuleMode) => {
    if (selectedProjectRecords.length === 0) {
      toast.error("请先至少选择一个项目节点");
      return;
    }

    const snapshotRecords = selectedProjectRecords.map(record => ({
      id: record.id,
      title: record.title,
      statusLabel: record.statusLabel,
      nextStep: record.nextStep,
      impact: record.impact,
      plainNotes: record.plainNotes,
    }));
    const nextGeneratedRules = buildProjectAutomationRules(
      snapshotRecords,
      mode
    );
    const nextMergedRules = mergeProjectAutomationRules(
      automationRules,
      nextGeneratedRules
    );

    if (nextMergedRules.length > 32) {
      toast.error(
        `保存后自动化规则会达到 ${nextMergedRules.length} 条，超过上限 32 条，请减少选择或先清理旧规则`
      );
      return;
    }

    setBulkRuleDialogState({
      mode,
      records: snapshotRecords,
    });
  };

  const handleSaveBulkRules = async (openAfterSave: boolean) => {
    if (generatedBulkRules.length === 0) {
      toast.error("当前没有可保存的项目自动化规则");
      return;
    }
    if (bulkRuleWillOverflow) {
      toast.error(
        `保存后自动化规则会达到 ${mergedBulkRules.length} 条，超过上限 32 条`
      );
      return;
    }

    await saveAutomationRulesMutation.mutateAsync(mergedBulkRules);
    setBulkRuleDialogState(null);
    const successMessage = `已保存 ${generatedBulkRules.length} 条项目自动化规则；新建 ${bulkRuleNewCount} 条，刷新 ${bulkRuleUpdatedCount} 条。已存在规则会保留原来的启用状态、时间和条件设置。`;

    if (openAfterSave) {
      toast.success(`${successMessage} 正在打开 AI 自动化面板。`);
      setLocation(
        buildAiAssistantHref({
          sectionId: "ai-automation-panel",
        })
      );
      return;
    }

    revealAutomationOverview(successMessage);
  };

  return (
    <div className="pb-24 lg:pb-8">
      <div className="relative overflow-hidden glow-indigo">
        <div className="relative px-6 lg:px-8 pt-8 pb-6">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="space-y-4"
          >
            <div>
              <h1 className="text-2xl lg:text-3xl font-bold tracking-tight flex items-center gap-2">
                <GitBranchPlus className="text-emerald-500" size={22} />
                项目目标
              </h1>
              <p className="text-muted-foreground mt-1 text-sm lg:text-base max-w-3xl">
                把项目节点、下一步动作、AI
                计划和目标节奏放到一个地方。这里不只是看记录，而是持续推进。
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" className="gap-2">
                <Link
                  href={buildCustomRecordsHref({
                    templateId: "starter_project",
                  })}
                >
                  <GitBranchPlus size={16} />
                  新建项目节点
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="gap-2">
                <Link
                  href={buildAiAssistantHref({
                    action: "planning",
                    autoRun: true,
                    planHorizon: "week",
                    planGoal:
                      "梳理当前项目优先级，并给出接下来一周最值得推进的动作。",
                  })}
                >
                  <Bot size={16} />
                  AI 制定计划
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="gap-2">
                <Link href={buildCustomRecordsHref()}>
                  <ArrowRight size={16} />
                  查看全部记录
                </Link>
              </Button>
            </div>
          </motion.div>
        </div>
      </div>

      <div className="px-4 lg:px-8 space-y-6">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Card className="glass-card border-0">
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">活跃项目节点</p>
              <p className="mt-2 text-3xl font-semibold">{summary.active}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                共 {summary.total} 条项目节点，含进行中与待办。
              </p>
            </CardContent>
          </Card>
          <Card className="glass-card border-0">
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">阻塞节点</p>
              <p className="mt-2 text-3xl font-semibold">{summary.blocked}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                优先清理卡点，避免项目积压。
              </p>
            </CardContent>
          </Card>
          <Card className="glass-card border-0">
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">近 7 天完成节点</p>
              <p className="mt-2 text-3xl font-semibold">
                {summary.completedLast7Days}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                本周新完成里程碑 / 节点。
              </p>
            </CardContent>
          </Card>
          <Card className="glass-card border-0">
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">近 7 天 AI 计划</p>
              <p className="mt-2 text-3xl font-semibold">
                {summary.plansLast7Days}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                已沉淀的 AI 日 / 周计划条目。
              </p>
            </CardContent>
          </Card>
        </div>

        <Card className="glass-card border-0">
          <CardContent className="pt-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium">项目恢复脉冲</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {projectRecoveryPulse.headline}
                </p>
              </div>
              <Badge
                variant={
                  projectRecoveryPulse.status === "clear"
                    ? "outline"
                    : "secondary"
                }
              >
                {projectRecoveryPulse.recommendedActionLabel}
              </Badge>
              {projectRecoveryBatchHref ? (
                <Button asChild size="sm" variant="outline">
                  <Link href={projectRecoveryBatchHref}>批量恢复建议</Link>
                </Button>
              ) : null}
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              <div className="rounded-xl border border-border/60 bg-background/40 p-3">
                <p className="text-xs text-muted-foreground">停滞项目</p>
                <p className="mt-1 text-xl font-semibold">
                  {projectRecoveryPulse.agingCount}
                </p>
              </div>
              <div className="rounded-xl border border-border/60 bg-background/40 p-3">
                <p className="text-xs text-muted-foreground">阻塞且缺下一步</p>
                <p className="mt-1 text-xl font-semibold">
                  {projectRecoveryPulse.blockedWithoutNextStepCount}
                </p>
              </div>
              <div className="rounded-xl border border-border/60 bg-background/40 p-3">
                <p className="text-xs text-muted-foreground">缺少下一步</p>
                <p className="mt-1 text-xl font-semibold">
                  {projectRecoveryPulse.missingNextStepCount}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {projectAgingInsights.length > 0 ? (
          <Card className="glass-card border-0">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Bot size={18} className="text-amber-500" />
                项目停滞恢复建议
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {projectAgingInsights.map(item => (
                <div
                  key={`project-aging-${item.id}`}
                  className="rounded-xl border border-border/60 bg-background/40 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">{item.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {item.statusLabel} · 已停留 {item.ageDays} 天
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={
                        item.severity === "action"
                          ? "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200"
                          : ""
                      }
                    >
                      {item.severity === "action" ? "优先恢复" : "建议复核"}
                    </Badge>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    {item.reason}
                  </p>
                  {item.nextStep ? (
                    <p className="mt-2 text-xs text-muted-foreground">
                      下一步：{item.nextStep}
                    </p>
                  ) : null}
                  <Button asChild size="sm" variant="outline" className="mt-3">
                    <Link href={item.recoveryHref}>让 AI 生成恢复动作</Link>
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        ) : null}

        <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
          <Card className="glass-card border-0">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Target size={18} className="text-indigo-500" />
                今日算法目标节奏
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    当前完成 {dailyGoalOverview.todayCompleted} /{" "}
                    {dailyGoalOverview.todayTarget || 0} 题
                  </p>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-500 transition-all"
                      style={{
                        width: `${clampPercent(
                          dailyGoalOverview.todayTarget <= 0
                            ? 0
                            : (dailyGoalOverview.todayCompleted /
                                dailyGoalOverview.todayTarget) *
                                100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-end gap-2">
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">今日目标</p>
                    <Input
                      className="w-28"
                      type="number"
                      min={0}
                      max={100}
                      value={todayTargetDraft}
                      onChange={event =>
                        setTodayTargetDraft(event.target.value)
                      }
                    />
                  </div>
                  <Button
                    size="sm"
                    onClick={() => void handleSaveTodayTarget()}
                    disabled={setDailyGoalMutation.isPending}
                  >
                    保存目标
                  </Button>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-3">
                  <p className="text-xs text-muted-foreground">近 7 天完成率</p>
                  <p className="mt-2 text-xl font-semibold">
                    {formatPercent(dailyGoalOverview.completionRate)}
                  </p>
                </div>
                <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-3">
                  <p className="text-xs text-muted-foreground">近 7 天总进度</p>
                  <p className="mt-2 text-xl font-semibold">
                    {dailyGoalOverview.weekCompleted} /{" "}
                    {dailyGoalOverview.weekTarget}
                  </p>
                </div>
                <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-3">
                  <p className="text-xs text-muted-foreground">达标天数</p>
                  <p className="mt-2 text-xl font-semibold">
                    {dailyGoalOverview.completedGoalDays} /{" "}
                    {dailyGoalSeries.length}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {dailyGoalSeries.map(item => (
                  <div
                    key={item.date}
                    className="grid grid-cols-[64px_1fr_auto] items-center gap-3"
                  >
                    <div className="text-xs text-muted-foreground">
                      {item.isToday ? `${item.label} · 今天` : item.label}
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-500 transition-all"
                        style={{
                          width: `${clampPercent(item.completionRate)}%`,
                        }}
                      />
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {item.completed} / {item.target}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="glass-card border-0">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <ArrowRight size={18} className="text-emerald-500" />
                下一步动作
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {projectNextActions.length > 0 ? (
                projectNextActions.map(item => {
                  const automationSummary = projectAutomationByRecordId.get(
                    item.id
                  );
                  const actionLinks = buildProjectActionLinks(
                    {
                      id: item.id,
                      title: item.title,
                      nextStep: item.nextStep,
                      impact: item.impact,
                      plainNotes: item.plainNotes,
                    },
                    automationSummary
                  );

                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-border/60 bg-background/40 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{item.statusLabel}</Badge>
                        <span className="text-xs text-muted-foreground">
                          {item.date}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-medium">{item.title}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {item.nextStep}
                        </p>
                      </div>
                      {item.tags.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {item.tags.map(tag => (
                            <span
                              key={`${item.id}-${tag}`}
                              className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      ) : null}
                      <div className="flex flex-wrap gap-2">
                        <Button asChild size="sm" variant="outline">
                          <Link href={actionLinks.planningHref}>
                            <Bot size={14} />
                            AI 规划
                          </Link>
                        </Button>
                        <Button asChild size="sm" variant="outline">
                          <Link href={actionLinks.workflowHref}>
                            <Bot size={14} />
                            跑工作流
                          </Link>
                        </Button>
                        <Button asChild size="sm" variant="ghost">
                          <Link href={actionLinks.planningRuleHref}>
                            规划规则
                          </Link>
                        </Button>
                        <Button asChild size="sm" variant="ghost">
                          <Link href={actionLinks.workflowRuleHref}>
                            工作流规则
                          </Link>
                        </Button>
                        <Button asChild size="sm" variant="ghost">
                          <Link
                            href={`/schedule?new=1&category=other&title=${encodeURIComponent(
                              item.nextStep
                            )}`}
                          >
                            <Calendar size={14} />
                            排进日程
                          </Link>
                        </Button>
                        <Button asChild size="sm" variant="ghost">
                          <Link
                            href={buildCustomRecordsHref({
                              recordId: item.id,
                            })}
                          >
                            查看记录
                          </Link>
                        </Button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="rounded-xl border border-dashed border-border/60 bg-background/30 px-4 py-8 text-sm text-muted-foreground">
                  当前筛选下还没有明确的“下一步动作”。可以先给项目节点补上
                  `next_step` 字段，或者让 AI 先生成一份计划草稿。
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="glass-card border-0">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Bot size={18} className="text-sky-500" />
              AI 计划归档
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {planArchive.length > 0 ? (
              <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
                {planArchive.map(item => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-border/60 bg-background/40 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">
                        {item.recordType === "ai-weekly-plan"
                          ? "AI 周计划"
                          : "AI 日计划"}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {item.date}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-medium">{item.title}</p>
                      {item.goal ? (
                        <p className="mt-1 text-xs text-muted-foreground">
                          目标：{item.goal}
                        </p>
                      ) : null}
                      {item.summary ? (
                        <p className="mt-2 text-sm text-muted-foreground line-clamp-3">
                          {item.summary}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button asChild size="sm" variant="outline">
                        <Link
                          href={buildAiAssistantHref({
                            action: "planning",
                            autoRun: true,
                            planHorizon:
                              item.recordType === "ai-weekly-plan"
                                ? "week"
                                : "day",
                            planGoal: item.goal || item.title,
                          })}
                        >
                          重新生成
                        </Link>
                      </Button>
                      <Button asChild size="sm" variant="ghost">
                        <Link
                          href={buildCustomRecordsHref({
                            recordId: item.id,
                          })}
                        >
                          查看记录
                        </Link>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border/60 bg-background/30 px-4 py-8 text-sm text-muted-foreground">
                还没有 AI
                计划记录。可以直接从这里发起一份日/周计划，再把结果沉淀成可检索的记录。
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="glass-card border-0">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Calendar size={18} className="text-amber-500" />
              文件转项目
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentFiles.length > 0 ? (
              <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-4">
                {recentFiles.map(file => {
                  const actionLinks = buildProjectFileActionLinks(file);

                  return (
                    <div
                      key={file.id}
                      className="rounded-xl border border-border/60 bg-background/40 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{file.category}</Badge>
                        <span className="text-xs text-muted-foreground">
                          {file.mimeType}
                        </span>
                        {file.createdLabel ? (
                          <span className="text-xs text-muted-foreground">
                            {file.createdLabel}
                          </span>
                        ) : null}
                      </div>
                      <div>
                        <p className="text-sm font-medium break-all">
                          {file.filename}
                        </p>
                        {file.notes ? (
                          <p className="mt-1 text-xs text-muted-foreground line-clamp-3">
                            {file.notes}
                          </p>
                        ) : (
                          <p className="mt-1 text-xs text-muted-foreground">
                            可直接提炼成项目节点、任务草稿或推进工作流。
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button asChild size="sm" variant="outline">
                          <Link href={actionLinks.analysisHref}>项目分析</Link>
                        </Button>
                        <Button asChild size="sm" variant="outline">
                          <Link href={actionLinks.recordPreviewHref}>
                            生成项目草稿
                          </Link>
                        </Button>
                        <Button asChild size="sm" variant="ghost">
                          <Link href={actionLinks.workflowHref}>
                            生成工作流
                          </Link>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                className="rounded-xl border border-dashed border-border/60 bg-background/30 px-4 py-8 text-sm text-muted-foreground"
                data-testid="projects-files-empty-state"
              >
                <p>
                  还没有最近文件。可以先上传会议纪要、需求文档、截图或周报，再从文件直接提炼项目节点和工作流。
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button asChild size="sm">
                    <Link href={buildFileManagerHref({ openUpload: true })}>
                      上传项目文件
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link
                      href={buildCustomRecordsHref({
                        templateId: "starter_project",
                      })}
                    >
                      新建项目节点
                    </Link>
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="glass-card border-0">
          <CardHeader className="pb-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <GitBranchPlus size={18} className="text-emerald-500" />
                项目状态看板
              </CardTitle>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant={selectedTag === "all" ? "default" : "outline"}
                  onClick={() => setSelectedTag("all")}
                >
                  全部
                </Button>
                {projectTags.map(item => (
                  <Button
                    key={item.tag}
                    size="sm"
                    variant={selectedTag === item.tag ? "default" : "outline"}
                    onClick={() => setSelectedTag(item.tag)}
                  >
                    {item.tag} · {item.count}
                  </Button>
                ))}
              </div>
            </div>
            <div
              id="project-automation-overview"
              ref={registerScrollTarget("project-automation-overview")}
              data-testid="project-automation-overview"
              data-focus-section="automation"
              data-focus-target={
                isAutomationOverviewHighlighted ? "true" : "false"
              }
              className={
                isAutomationOverviewHighlighted
                  ? "rounded-2xl border border-amber-300 bg-amber-50/80 px-4 py-3 dark:border-amber-700 dark:bg-amber-950/20"
                  : "rounded-2xl border border-border/60 bg-background/40 px-4 py-3"
              }
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-medium">
                    已选 {selectedProjectRecords.length} 个项目
                  </p>
                  {isAutomationOverviewHighlighted ? (
                    <p className="text-xs font-medium text-amber-800 dark:text-amber-200">
                      已定位到项目自动化总览，可继续筛选项目、批量生成规则或跳到全局巡检。
                    </p>
                  ) : null}
                  <p className="text-xs text-muted-foreground">
                    当前筛选命中 {filteredProjectRecords.length}{" "}
                    个项目，本筛选内已选 {selectedVisibleProjectCount}{" "}
                    个。批量生成的规则默认关闭；若命中已有同 ID
                    规则，会保留你调过的时间、条件和启用状态。
                  </p>
                  {hasHiddenSelectedProjects ? (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="rounded-full bg-amber-500/10 px-2.5 py-1 text-xs text-amber-800 dark:text-amber-200">
                        另有 {hiddenSelectedProjectCount} 个已选项目不在当前筛选内，批量动作仍会包含它们。
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={handleKeepVisibleSelectedProjects}
                      >
                        只保留当前筛选内选择
                      </Button>
                    </div>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground">
                    {projectAutomationOverview.linkedProjects > 0 ? (
                      <>
                        <span className="rounded-full bg-muted px-2.5 py-1">
                          已关联自动化{" "}
                          {projectAutomationOverview.linkedProjects} 个项目
                        </span>
                        <span className="rounded-full bg-muted px-2.5 py-1">
                          需关注 {projectAutomationOverview.attentionProjects}{" "}
                          个
                        </span>
                        <span className="rounded-full bg-muted px-2.5 py-1">
                          队列活跃 {projectAutomationOverview.activeProjects} 个
                        </span>
                        <span className="rounded-full bg-muted px-2.5 py-1">
                          近期顺畅 {projectAutomationOverview.healthyProjects}{" "}
                          个
                        </span>
                      </>
                    ) : (
                      <span className="rounded-full bg-muted px-2.5 py-1">
                        当前还没有项目来源自动化规则；本地批量生成后可继续在 AI
                        自动化面板里诊断和启用。
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="outline">
                    <Link
                      href={buildAiAssistantHref({
                        sectionId: "ai-automation-panel",
                      })}
                    >
                      打开自动化诊断
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link href={operationsHealthHref}>查看运行健康</Link>
                  </Button>
                  {selectedProjectAutomationHref ? (
                    <Button asChild size="sm" variant="outline">
                      <Link href={selectedProjectAutomationHref}>
                        诊断所选项目
                      </Link>
                    </Button>
                  ) : null}
                  {selectedProjectsAutomationOverviewHref ? (
                    <Button asChild size="sm" variant="outline">
                      <Link href={selectedProjectsAutomationOverviewHref}>
                        查看自动化总览风险
                      </Link>
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleSelectAllVisibleProjects}
                    disabled={filteredProjectRecords.length === 0}
                  >
                    全选当前筛选
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleClearSelectedProjects}
                    disabled={selectedProjectRecords.length === 0}
                  >
                    清空选择
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleOpenBulkRuleDialog("planning")}
                    disabled={selectedProjectRecords.length === 0}
                  >
                    生成规划规则
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleOpenBulkRuleDialog("workflow")}
                    disabled={selectedProjectRecords.length === 0}
                  >
                    生成工作流规则
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => handleOpenBulkRuleDialog("both")}
                    disabled={selectedProjectRecords.length === 0}
                  >
                    两种都生成
                  </Button>
                </div>
              </div>
              {selectedProjectAutomationTriages.length > 1 ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedProjectAutomationTriages.map(item => (
                    <Button
                      key={`selected-project-automation-${item.id}`}
                      asChild
                      size="sm"
                      variant="ghost"
                    >
                      <Link href={item.href}>诊断 {item.title}</Link>
                    </Button>
                  ))}
                </div>
              ) : null}
            </div>
          </CardHeader>
          <CardContent>
            {filteredProjectRecords.length > 0 ? (
              <div className="grid gap-4 xl:grid-cols-4">
                {projectBoard.map(column => (
                  <div
                    key={column.status}
                    className={`rounded-2xl border p-4 space-y-3 ${BOARD_COLUMN_STYLES[column.status]}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">{column.label}</p>
                        <p className="text-xs text-muted-foreground">
                          {column.count} 条节点
                        </p>
                      </div>
                    </div>

                    {column.records.length > 0 ? (
                      column.records.map(record => {
                        const automationSummary =
                          projectAutomationByRecordId.get(record.id);
                        const actionLinks = buildProjectActionLinks(
                          record,
                          automationSummary
                        );
                        const notificationAction = automationSummary
                          ? buildProjectAutomationNotificationAction(
                              automationSummary
                            )
                          : null;
                        const automationActivitySummary = automationSummary
                          ? getProjectAutomationActivitySummary(
                              automationSummary
                            )
                          : "";

                        return (
                          <div
                            key={record.id}
                            id={`project-board-record-${record.id}`}
                            ref={registerScrollTarget(
                              `project-board-record-${record.id}`
                            )}
                            data-focus-project-id={record.id}
                            data-focus-target={
                              highlightProjectId === record.id
                                ? "true"
                                : "false"
                            }
                            className={
                              highlightProjectId === record.id
                                ? "rounded-xl border border-amber-300 bg-amber-50/80 p-3 space-y-3 dark:border-amber-700 dark:bg-amber-950/20"
                                : "rounded-xl border border-border/60 bg-background/80 p-3 space-y-3"
                            }
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge variant="outline">
                                  {record.statusLabel}
                                </Badge>
                                <span className="text-[11px] text-muted-foreground">
                                  {record.date}
                                </span>
                                {record.templateName ? (
                                  <span className="text-[11px] text-muted-foreground">
                                    {record.templateName}
                                  </span>
                                ) : null}
                              </div>
                              <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
                                <Checkbox
                                  checked={selectedProjectIdSet.has(record.id)}
                                  onCheckedChange={checked =>
                                    toggleProjectSelection(
                                      record.id,
                                      checked === true
                                    )
                                  }
                                  aria-label={`选择项目 ${record.title}`}
                                />
                                批量选择
                              </label>
                            </div>
                            <div>
                              <p className="text-sm font-medium">
                                {record.title}
                              </p>
                              {record.impact ? (
                                <p className="mt-1 text-xs text-muted-foreground line-clamp-3">
                                  影响：{record.impact}
                                </p>
                              ) : record.plainNotes ? (
                                <p className="mt-1 text-xs text-muted-foreground line-clamp-3">
                                  {record.plainNotes}
                                </p>
                              ) : null}
                            </div>
                            {record.nextStep ? (
                              <div className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                                下一步：{record.nextStep}
                              </div>
                            ) : null}
                            {automationSummary ? (
                              <div className="rounded-lg border border-border/60 bg-background/70 px-3 py-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-[11px] font-medium text-muted-foreground">
                                    自动化
                                  </span>
                                  <Badge
                                    data-testid={`project-automation-badge-${record.id}`}
                                    data-automation-health={
                                      automationSummary.primaryRuleState ??
                                      automationSummary.status
                                    }
                                    className={getProjectAutomationBadgeTone(
                                      automationSummary
                                    )}
                                  >
                                    {automationSummary.primaryRuleStateLabel ??
                                      automationSummary.statusLabel}
                                  </Badge>
                                  <span className="text-[11px] text-muted-foreground">
                                    {getProjectAutomationFeatureSummary(
                                      automationSummary
                                    )}
                                  </span>
                                </div>
                                <p className="mt-1 text-[11px] text-muted-foreground line-clamp-2">
                                  {getProjectAutomationNote(automationSummary)}
                                </p>
                                {automationSummary.primaryRuleDetailHref ? (
                                  <div className="mt-2">
                                    <Link
                                      href={
                                        automationSummary.primaryRuleDetailHref
                                      }
                                      className="text-[11px] text-sky-600 hover:underline dark:text-sky-300"
                                    >
                                      查看主规则诊断
                                    </Link>
                                  </div>
                                ) : null}
                                {notificationAction ? (
                                  <div className="mt-2">
                                    <Link
                                      href={notificationAction.href}
                                      className="text-[11px] text-violet-600 hover:underline dark:text-violet-300"
                                    >
                                      {notificationAction.label}
                                    </Link>
                                  </div>
                                ) : null}
                                {automationSummary.ruleSummaries.length > 0 ? (
                                  <div className="mt-2 space-y-1.5">
                                    {automationSummary.ruleSummaries
                                      .slice(0, 2)
                                      .map(ruleSummary => (
                                        <div
                                          key={ruleSummary.ruleId}
                                          className="rounded-lg bg-muted/40 px-2.5 py-2 text-[11px]"
                                        >
                                          <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-medium text-foreground">
                                              {formatProjectAutomationRuleKindLabel(
                                                ruleSummary.sourceRuleKind
                                              )}
                                            </span>
                                            <span className="text-muted-foreground">
                                              {ruleSummary.stateLabel}
                                            </span>
                                          </div>
                                          <p className="mt-1 text-muted-foreground line-clamp-2">
                                            {ruleSummary.note}
                                          </p>
                                          {ruleSummary.conditionSummary &&
                                          ruleSummary.conditionSummary !==
                                            ruleSummary.note ? (
                                            <p className="mt-1 text-muted-foreground line-clamp-2">
                                              条件：
                                              {ruleSummary.conditionSummary}
                                            </p>
                                          ) : null}
                                          <div className="mt-2">
                                            <Link
                                              href={ruleSummary.detailHref}
                                              className="text-[11px] text-sky-600 hover:underline dark:text-sky-300"
                                            >
                                              打开 AI 诊断
                                            </Link>
                                          </div>
                                        </div>
                                      ))}
                                  </div>
                                ) : null}
                                {automationActivitySummary ? (
                                  <p className="mt-1 text-[11px] text-muted-foreground">
                                    {automationActivitySummary}
                                  </p>
                                ) : null}
                              </div>
                            ) : null}
                            {record.displayTags.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {record.displayTags.map(tag => (
                                  <span
                                    key={`${record.id}-${tag}`}
                                    className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            ) : null}
                            <div className="flex flex-wrap gap-2">
                              <Button asChild size="sm" variant="ghost">
                                <Link
                                  href={buildCustomRecordsHref({
                                    recordId: record.id,
                                  })}
                                >
                                  查看记录
                                </Link>
                              </Button>
                              <Button asChild size="sm" variant="outline">
                                <Link href={actionLinks.planningHref}>
                                  AI 规划
                                </Link>
                              </Button>
                              <Button asChild size="sm" variant="outline">
                                <Link href={actionLinks.workflowHref}>
                                  工作流
                                </Link>
                              </Button>
                              <Button asChild size="sm" variant="ghost">
                                <Link href={actionLinks.planningRuleHref}>
                                  规划规则
                                </Link>
                              </Button>
                              <Button asChild size="sm" variant="ghost">
                                <Link href={actionLinks.workflowRuleHref}>
                                  工作流规则
                                </Link>
                              </Button>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-3 py-6 text-xs text-muted-foreground">
                        这一列目前为空。
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div
                className="rounded-xl border border-dashed border-border/60 bg-background/30 px-4 py-10 text-sm text-muted-foreground"
                data-testid="projects-board-empty-state"
              >
                <p>
                  还没有项目节点。先创建一条 `project`
                  记录，或者直接使用系统自带的“项目节点”模板。
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button asChild size="sm">
                    <Link
                      href={buildCustomRecordsHref({
                        templateId: "starter_project",
                      })}
                    >
                      新建项目节点
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link href={buildFileManagerHref({ openUpload: true })}>
                      上传项目文件
                    </Link>
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
      <Dialog
        open={bulkRuleDialogState !== null}
        onOpenChange={open => {
          if (!open && !saveAutomationRulesMutation.isPending) {
            setBulkRuleDialogState(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>批量生成项目自动化规则</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-2xl border border-border/60 bg-background/40 px-4 py-3 space-y-2">
              <p className="text-sm font-medium">
                即将为 {bulkRuleSnapshotRecords.length} 个项目生成{" "}
                {generatedBulkRules.length} 条自动化规则草稿
              </p>
              <p className="text-sm text-muted-foreground">
                这份预览基于你打开窗口时选中的项目快照，不会随着后续切换筛选或勾选变化而漂移。新规则默认关闭，不会立即执行；若命中已有同
                ID
                规则，会保留你已经调过的启用状态、时间、周期和条件，只刷新项目相关文案。
              </p>
              <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                <span className="rounded-full bg-muted px-2.5 py-1">
                  新建 {bulkRuleNewCount} 条
                </span>
                <span className="rounded-full bg-muted px-2.5 py-1">
                  刷新 {bulkRuleUpdatedCount} 条
                </span>
                <span className="rounded-full bg-muted px-2.5 py-1">
                  保存后总计 {mergedBulkRules.length} / 32 条
                </span>
              </div>
              {bulkRuleWillOverflow ? (
                <div className="rounded-xl border border-amber-300/70 bg-amber-50/70 px-3 py-2 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950/20 dark:text-amber-200">
                  当前保存会超过 32
                  条规则上限，请减少选择范围或先删除一些旧规则。
                </div>
              ) : null}
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {generatedBulkRulePreview.map(item => (
                <div
                  key={item.id}
                  className="rounded-xl border border-border/60 bg-background/40 p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">
                      {item.kind === "planning" ? "规划规则" : "工作流规则"}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {item.sourceTitle}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {item.isExisting ? "刷新已有规则" : "新建规则草稿"}
                    </span>
                  </div>
                  <p className="text-sm font-medium">{item.label}</p>
                  <p className="text-xs text-muted-foreground line-clamp-4">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setBulkRuleDialogState(null)}
                disabled={saveAutomationRulesMutation.isPending}
              >
                取消
              </Button>
              <Button
                variant="outline"
                onClick={() => void handleSaveBulkRules(false)}
                disabled={
                  saveAutomationRulesMutation.isPending || bulkRuleWillOverflow
                }
              >
                保存草稿
              </Button>
              <Button
                onClick={() => void handleSaveBulkRules(true)}
                disabled={
                  saveAutomationRulesMutation.isPending || bulkRuleWillOverflow
                }
              >
                保存并打开 AI 自动化
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
