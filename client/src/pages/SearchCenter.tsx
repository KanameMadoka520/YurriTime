import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { useNotificationCenter } from "@/hooks/useNotificationCenter";
import { buildFileManagerHref } from "@/lib/filesRoute";
import { trpc } from "@/lib/trpc";
import {
  buildAiPlaybookActions,
  pickLatestAiActionFile,
  pickNextPendingAiActionRun,
} from "@/lib/aiActionRegistry";
import {
  buildAiPlanEvidenceGapQueue,
  buildAiPlanEvidenceGapQueuePlanHref,
  formatAiPlanEvidenceGapConfirmationQuestionsMarkdown,
  formatAiPlanEvidenceGapDailyChecklistMarkdown,
  formatAiPlanEvidenceGapQuickWinMarkdown,
  formatAiPlanEvidenceGapQueueMarkdown,
  formatAiPlanEvidenceGapSprintMarkdown,
  getAiPlanEvidenceGapHealthAdvice,
} from "@/lib/aiPlanEvidenceGaps";
import { buildGlobalSearchSections } from "@/lib/globalSearch";
import {
  AI_PLAYBOOK_ROUTINES_KEY,
  listEnabledAiPlaybookRoutines,
  parseAiPlaybookRoutines,
} from "@/lib/aiPlaybookRoutines";
import {
  AI_RUN_LOG_PRESETS_KEY,
  markAiRunLogPresetOpened,
  parseAiRunLogPresets,
  serializeAiRunLogPresets,
} from "@/lib/aiRunLogPresets";
import {
  CUSTOM_RECORD_TEMPLATES_KEY,
  parseCustomRecordTemplates,
} from "@/lib/customRecordTemplates";
import { buildCustomRecordsHref } from "@/lib/recordsRoute";
import {
  buildSearchCenterHref,
  parseSearchCenterRoute,
} from "@/lib/searchRoute";
import {
  buildGlobalSearchAiSummaryHref,
  formatGlobalSearchResultsCsv,
  formatGlobalSearchSummaryMarkdown,
} from "@/lib/globalSearchExport";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { useLocation, useSearch } from "wouter";

function getAiPlanEvidenceAdviceClassName(severity: string) {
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

async function copyTextToClipboard(value: string) {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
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

  const copied = document.execCommand("copy");
  document.body.removeChild(textarea);
  if (!copied) {
    throw new Error("copy failed");
  }
}

function downloadMarkdownFile(filename: string, content: string) {
  downloadTextFile(filename, content, "text/markdown;charset=utf-8");
}

function downloadTextFile(filename: string, content: string, type: string) {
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

export default function SearchCenter() {
  const { loading } = useAuth({ redirectOnUnauthenticated: true });
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const routeSearch = useSearch();
  const routeIntent = useMemo(
    () => parseSearchCenterRoute(routeSearch),
    [routeSearch]
  );
  const queryOptions = {
    retry: false,
    refetchOnWindowFocus: false,
  } as const;

  const [query, setQuery] = useState(routeIntent.query);
  const targetSectionRef = useRef<HTMLDivElement | null>(null);
  const deferredQuery = useDeferredValue(query);
  const { items: notificationItems } = useNotificationCenter({
    enabled: !loading,
  });

  const runs = trpc.ai.listRuns.useQuery(undefined, queryOptions).data ?? [];
  const customRecords =
    trpc.customRecord.list.useQuery(undefined, queryOptions).data ?? [];
  const files = trpc.file.list.useQuery(undefined, queryOptions).data ?? [];
  const problems =
    trpc.problem.list.useQuery(undefined, queryOptions).data ?? [];
  const contests =
    trpc.contest.list.useQuery(undefined, queryOptions).data ?? [];
  const pomodoros =
    trpc.pomodoro.list.useQuery(undefined, queryOptions).data ?? [];
  const sleepRecords =
    trpc.sleep.list.useQuery(undefined, queryOptions).data ?? [];
  const scheduleBlocks =
    trpc.schedule.list.useQuery(undefined, queryOptions).data ?? [];
  const aiPlaybookRoutinesRaw =
    trpc.settings.get.useQuery({ key: AI_PLAYBOOK_ROUTINES_KEY }, queryOptions)
      .data ?? null;
  const customRecordTemplatesRaw =
    trpc.settings.get.useQuery(
      { key: CUSTOM_RECORD_TEMPLATES_KEY },
      queryOptions
    ).data ?? null;
  const aiRunLogPresetsRaw =
    trpc.settings.get.useQuery(
      { key: AI_RUN_LOG_PRESETS_KEY },
      queryOptions
    ).data ?? null;
  const saveRunLogPresetsSettingMutation = trpc.settings.set.useMutation();
  const customRecordTemplates = useMemo(
    () => parseCustomRecordTemplates(customRecordTemplatesRaw),
    [customRecordTemplatesRaw]
  );
  const aiRunLogPresets = useMemo(
    () => parseAiRunLogPresets(aiRunLogPresetsRaw),
    [aiRunLogPresetsRaw]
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
  const aiRoutines = useMemo(
    () =>
      listEnabledAiPlaybookRoutines(
        parseAiPlaybookRoutines(aiPlaybookRoutinesRaw),
        aiPlaybookActions
      ),
    [aiPlaybookActions, aiPlaybookRoutinesRaw]
  );
  const aiPlanEvidenceGapQueue = useMemo(
    () =>
      buildAiPlanEvidenceGapQueue(customRecords, {
        query: deferredQuery,
      }),
    [customRecords, deferredQuery]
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
    () => getAiPlanEvidenceGapHealthAdvice(aiPlanEvidenceGapQueue),
    [aiPlanEvidenceGapQueue]
  );
  const aiPlanEvidenceGapMarkdown = useMemo(
    () =>
      formatAiPlanEvidenceGapQueueMarkdown(aiPlanEvidenceGapQueue, {
        includeLinks: true,
      }),
    [aiPlanEvidenceGapQueue]
  );
  const aiPlanEvidenceDailyChecklistMarkdown = useMemo(
    () =>
      formatAiPlanEvidenceGapDailyChecklistMarkdown(aiPlanEvidenceGapQueue, {
        includeLinks: true,
      }),
    [aiPlanEvidenceGapQueue]
  );
  const aiPlanEvidenceSprintMarkdown = useMemo(
    () =>
      formatAiPlanEvidenceGapSprintMarkdown(aiPlanEvidenceGapQueue, {
        includeLinks: true,
      }),
    [aiPlanEvidenceGapQueue]
  );
  const aiPlanEvidenceQuickWinMarkdown = useMemo(
    () =>
      formatAiPlanEvidenceGapQuickWinMarkdown(aiPlanEvidenceGapQueue, {
        includeLinks: true,
      }),
    [aiPlanEvidenceGapQueue]
  );
  const aiPlanEvidenceConfirmationQuestionsMarkdown = useMemo(
    () =>
      formatAiPlanEvidenceGapConfirmationQuestionsMarkdown(
        aiPlanEvidenceGapQueue,
        {
          includeLinks: true,
        }
      ),
    [aiPlanEvidenceGapQueue]
  );

  useEffect(() => {
    setQuery(routeIntent.query);
  }, [routeIntent.query]);

  useEffect(() => {
    const normalizedQuery = query.trim();
    const normalizedRouteQuery = routeIntent.query.trim();
    if (normalizedQuery === normalizedRouteQuery) {
      return;
    }

    const nextHref = buildSearchCenterHref({
      query: normalizedQuery,
      section: routeIntent.section,
    });
    const currentPath =
      typeof window === "undefined"
        ? ""
        : `${window.location.pathname}${window.location.search}`;

    if (currentPath !== nextHref) {
      setLocation(nextHref, { replace: true });
    }
  }, [query, routeIntent.query, routeIntent.section, setLocation]);

  const sections = useMemo(
    () =>
      buildGlobalSearchSections({
        query: deferredQuery,
        runs,
        aiRunLogPresets,
        customRecords,
        templates: customRecordTemplates,
        files,
        problems,
        contests,
        pomodoros,
        sleepRecords,
        scheduleBlocks,
        notifications: notificationItems,
        aiActions: aiPlaybookActions.filter(
          action => action.showInCommandPalette
        ),
        aiRoutines,
      }),
    [
      aiPlaybookActions,
      aiRunLogPresets,
      aiRoutines,
      contests,
      customRecords,
      customRecordTemplates,
      deferredQuery,
      files,
      notificationItems,
      pomodoros,
      problems,
      runs,
      scheduleBlocks,
      sleepRecords,
    ]
  );

  const handleOpenSearchItem = (item: {
    href: string;
    runLogPresetId?: string;
  }) => {
    if (item.runLogPresetId) {
      const serialized = serializeAiRunLogPresets(
        markAiRunLogPresetOpened(aiRunLogPresets, item.runLogPresetId)
      );
      utils.settings.get.setData({ key: AI_RUN_LOG_PRESETS_KEY }, serialized);
      saveRunLogPresetsSettingMutation.mutate({
        key: AI_RUN_LOG_PRESETS_KEY,
        value: serialized,
      });
    }
    setLocation(item.href);
  };

  useEffect(() => {
    if (!routeIntent.section) return;
    const targetExists =
      routeIntent.section === "evidence-gaps"
        ? aiPlanEvidenceGapQueue.allTotal > 0
        : sections.some(section => section.key === routeIntent.section);
    if (!targetExists) return;

    const timerId = window.setTimeout(() => {
      targetSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 120);

    return () => window.clearTimeout(timerId);
  }, [aiPlanEvidenceGapQueue.allTotal, routeIntent.section, sections]);

  const totalCount = sections.reduce(
    (sum, section) => sum + section.items.length,
    0
  );
  const visibleSections = useMemo(
    () =>
      routeIntent.view === "section" && routeIntent.section
        ? sections.filter(section => section.key === routeIntent.section)
        : sections,
    [routeIntent.section, routeIntent.view, sections]
  );
  const visibleTotalCount = visibleSections.reduce(
    (sum, section) => sum + section.items.length,
    0
  );
  const searchSummaryMarkdown = useMemo(
    () =>
      formatGlobalSearchSummaryMarkdown({
        query: deferredQuery,
        sections: visibleSections,
        totalCount: visibleTotalCount,
        activeSectionTitle: visibleSections[0]?.title ?? null,
      }),
    [deferredQuery, visibleSections, visibleTotalCount]
  );
  const searchResultsCsv = useMemo(
    () =>
      formatGlobalSearchResultsCsv({
        query: deferredQuery,
        sections: visibleSections,
        totalCount: visibleTotalCount,
      }),
    [deferredQuery, visibleSections, visibleTotalCount]
  );
  const searchAiSummaryHref = useMemo(
    () =>
      buildGlobalSearchAiSummaryHref({
        query: deferredQuery,
        sections: visibleSections,
        totalCount: visibleTotalCount,
      }),
    [deferredQuery, visibleSections, visibleTotalCount]
  );
  const handleCopySearchSummary = async () => {
    try {
      await copyTextToClipboard(searchSummaryMarkdown);
      toast.success("已复制搜索摘要");
    } catch {
      toast.error("复制搜索摘要失败");
    }
  };
  const handleCopySearchLink = async () => {
    try {
      const origin =
        typeof window === "undefined" ? "" : window.location.origin;
      await copyTextToClipboard(
        `${origin}${buildSearchCenterHref({
          query: deferredQuery,
          section: routeIntent.view === "section" ? routeIntent.section : null,
        })}`
      );
      toast.success("已复制搜索链接");
    } catch {
      toast.error("复制搜索链接失败");
    }
  };
  const handleDownloadSearchSummary = () => {
    try {
      const datePart = new Date().toISOString().slice(0, 10);
      downloadMarkdownFile(
        `yurritime-search-summary-${datePart}.md`,
        searchSummaryMarkdown
      );
      toast.success("已下载搜索摘要");
    } catch {
      toast.error("下载搜索摘要失败");
    }
  };
  const handleDownloadSearchCsv = () => {
    try {
      const datePart = new Date().toISOString().slice(0, 10);
      downloadTextFile(
        `yurritime-search-results-${datePart}.csv`,
        searchResultsCsv,
        "text/csv;charset=utf-8"
      );
      toast.success("已导出搜索 CSV");
    } catch {
      toast.error("导出搜索 CSV 失败");
    }
  };
  const handleCopyAiPlanEvidenceSummary = async () => {
    try {
      await copyTextToClipboard(aiPlanEvidenceGapMarkdown);
      toast.success("已复制 AI 证据缺口摘要");
    } catch {
      toast.error("复制 AI 证据缺口摘要失败");
    }
  };
  const handleCopyAiPlanEvidenceDailyChecklist = async () => {
    try {
      await copyTextToClipboard(aiPlanEvidenceDailyChecklistMarkdown);
      toast.success("已复制今日 AI 补证据清单");
    } catch {
      toast.error("复制今日 AI 补证据清单失败");
    }
  };
  const handleCopyAiPlanEvidenceSprint = async () => {
    try {
      await copyTextToClipboard(aiPlanEvidenceSprintMarkdown);
      toast.success("已复制 15 分钟 AI 补证据冲刺");
    } catch {
      toast.error("复制 15 分钟 AI 补证据冲刺失败");
    }
  };
  const handleCopyAiPlanEvidenceQuickWin = async () => {
    try {
      await copyTextToClipboard(aiPlanEvidenceQuickWinMarkdown);
      toast.success("已复制 AI 证据快赢清单");
    } catch {
      toast.error("复制 AI 证据快赢清单失败");
    }
  };
  const handleCopyAiPlanEvidenceConfirmationQuestions = async () => {
    try {
      await copyTextToClipboard(aiPlanEvidenceConfirmationQuestionsMarkdown);
      toast.success("已复制 AI 证据待确认问题包");
    } catch {
      toast.error("复制 AI 证据待确认问题包失败");
    }
  };
  const handleDownloadAiPlanEvidenceSummary = () => {
    try {
      const datePart = new Date().toISOString().slice(0, 10);
      downloadMarkdownFile(
        `yurritime-ai-evidence-gaps-${datePart}.md`,
        aiPlanEvidenceGapMarkdown
      );
      toast.success("已下载 AI 证据缺口摘要");
    } catch {
      toast.error("下载 AI 证据缺口摘要失败");
    }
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
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight flex items-center gap-2">
            <Search className="text-sky-500" size={24} />
            搜索中心
          </h1>
          <p className="text-muted-foreground mt-1 text-sm lg:text-base max-w-2xl">
            统一搜索页面、记录模板、自定义记录、文件、AI runs
            和算法记录。也可以搜索 “缺验证”“缺产物”快速找到需要补强的 AI
            计划证据。支持 `Ctrl/Cmd + K` 快速打开。
          </p>
        </div>
      </div>

      <div className="px-4 lg:px-8 space-y-6">
        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">检索输入</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pb-5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="搜索页面、记录标题、模板、文件名、AI 总结、题目标签、缺验证、缺产物..."
                className="pl-10"
                autoFocus
              />
            </div>
            <p className="text-xs text-muted-foreground">
              当前共{" "}
              {routeIntent.view === "section" ? visibleTotalCount : totalCount}{" "}
              条结果
              {routeIntent.view === "section"
                ? `，当前分组：${
                    visibleSections[0]?.title ?? routeIntent.section
                  }，适合固定分享该分组视图`
                : deferredQuery.trim()
                  ? `，关键词：${deferredQuery.trim()}`
                  : "，未输入时展示最近内容"}
            </p>
            {sections.length > 0 ? (
              <div
                className="flex flex-wrap gap-2"
                data-testid="search-section-filters"
              >
                {sections.map(section => (
                  <Button
                    key={section.key}
                    type="button"
                    size="sm"
                    variant={
                      routeIntent.section === section.key ? "secondary" : "outline"
                    }
                    onClick={() =>
                      setLocation(
                        buildSearchCenterHref({
                          query: deferredQuery,
                          section:
                            routeIntent.section === section.key
                              ? null
                              : (section.key as typeof routeIntent.section),
                        }),
                        { replace: true }
                      )
                    }
                  >
                    {section.title} · {section.items.length}
                  </Button>
                ))}
                {routeIntent.view === "section" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setLocation(
                        buildSearchCenterHref({
                          query: deferredQuery,
                          section: null,
                        }),
                        { replace: true }
                      )
                    }
                  >
                    查看全部结果
                  </Button>
                ) : null}
              </div>
            ) : null}
            <div
              className="flex flex-wrap gap-2"
              data-testid="search-summary-actions"
            >
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  void handleCopySearchLink();
                }}
              >
                复制搜索链接
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  void handleCopySearchSummary();
                }}
                disabled={totalCount === 0}
              >
                复制摘要
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleDownloadSearchSummary}
                disabled={totalCount === 0}
              >
                下载摘要
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleDownloadSearchCsv}
                disabled={totalCount === 0}
              >
                导出 CSV
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setLocation(searchAiSummaryHref)}
                disabled={totalCount === 0}
              >
                AI 汇总结果
              </Button>
            </div>
          </CardContent>
        </Card>

        {aiPlanEvidenceGapQueue.allTotal > 0 ? (
          <Card
            id="search-section-evidence-gaps"
            ref={
              routeIntent.section === "evidence-gaps"
                ? targetSectionRef
                : undefined
            }
            className="glass-card border-0 border-l-4 border-l-amber-500"
            data-testid="search-ai-plan-evidence-gap-queue"
            data-route-target={
              routeIntent.section === "evidence-gaps" ? "true" : "false"
            }
          >
            <CardHeader className="pb-2">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <CardTitle className="text-base font-semibold">
                    AI 证据缺口队列
                  </CardTitle>
                  {routeIntent.section === "evidence-gaps" ? (
                    <span className="mt-2 inline-flex rounded-full bg-amber-500/10 px-2 py-1 text-[11px] text-amber-700 dark:text-amber-300">
                      路由定位
                    </span>
                  ) : null}
                  <p className="mt-1 text-xs text-muted-foreground">
                    {aiPlanEvidenceGapQueue.isFiltered
                      ? `当前筛选 ${aiPlanEvidenceGapQueue.total}/${aiPlanEvidenceGapQueue.allTotal} 条，`
                      : `待补 ${aiPlanEvidenceGapQueue.total} 条，`}
                    {aiPlanEvidenceGapQueue.debtLabel}{" "}
                    {aiPlanEvidenceGapQueue.debtScore}/100，缺验证{" "}
                    {aiPlanEvidenceGapQueue.missingVerification} 条，缺产物{" "}
                    {aiPlanEvidenceGapQueue.missingArtifact} 条。
                    {aiPlanEvidenceGapQueue.needsConfirmationTotal > 0
                      ? ` 待确认 ${aiPlanEvidenceGapQueue.needsConfirmationTotal} 条。`
                      : ""}
                    {aiPlanEvidenceGapQueue.directFillTotal > 0
                      ? ` 可直接补 ${aiPlanEvidenceGapQueue.directFillTotal} 条。`
                      : ""}
                    {aiPlanEvidenceGapQueue.quickWinTotal > 0
                      ? ` 快赢 ${aiPlanEvidenceGapQueue.quickWinTotal} 条，预计 ${aiPlanEvidenceGapQueue.quickWinMinutes} 分钟。`
                      : ""}
                    {aiPlanEvidenceGapQueue.overdueTotal > 0
                      ? ` 已超期 ${aiPlanEvidenceGapQueue.overdueTotal} 条。`
                      : ""}
                    {aiPlanEvidenceGapQueue.criticalOverdueTotal > 0
                      ? ` 严重超期 ${aiPlanEvidenceGapQueue.criticalOverdueTotal} 条。`
                      : ""}
                    {aiPlanEvidenceGapQueue.highRiskTotal > 0
                      ? ` 高风险 ${aiPlanEvidenceGapQueue.highRiskTotal} 条。`
                      : ""}
                    {aiPlanEvidenceGapQueue.staleTotal > 0
                      ? ` 长期积压 ${aiPlanEvidenceGapQueue.staleTotal} 条。`
                      : ""}
                    {aiPlanEvidenceGapQueue.oldestItem
                      ? ` 最久：${aiPlanEvidenceGapQueue.oldestItem.ageLabel}。`
                      : ""}
                    {aiPlanEvidenceGapQueue.nextItem
                      ? ` 下一条：${aiPlanEvidenceGapQueue.nextItem.title}，因为${aiPlanEvidenceGapQueue.nextItem.rankReason}。`
                      : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {aiPlanEvidenceGapQueue.nextItem ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          setLocation(aiPlanEvidenceGapQueue.nextItem!.fillHref)
                        }
                      >
                        处理下一条
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setLocation(
                            aiPlanEvidenceGapQueue.nextItem!.aiHelpHref
                          )
                        }
                      >
                        AI 帮补下一条
                      </Button>
                      {aiPlanEvidenceGapQueue.aiTriageHref ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setLocation(aiPlanEvidenceGapQueue.aiTriageHref!)
                          }
                        >
                          AI 生成补齐计划
                        </Button>
                      ) : null}
                      {aiPlanEvidenceGapQueue.dailyWorklistHref ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setLocation(
                              aiPlanEvidenceGapQueue.dailyWorklistHref!
                            )
                          }
                        >
                          AI 生成今日清单
                        </Button>
                      ) : null}
                      {aiPlanEvidenceGapQueue.sprintHref ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setLocation(aiPlanEvidenceGapQueue.sprintHref!)
                          }
                        >
                          AI 生成15分钟冲刺
                        </Button>
                      ) : null}
                      {aiPlanEvidenceGapQueue.quickWinHref ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setLocation(aiPlanEvidenceGapQueue.quickWinHref!)
                          }
                        >
                          AI 生成快赢清单
                        </Button>
                      ) : null}
                      {aiPlanEvidenceGapQueue.confirmationQuestionsHref ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setLocation(
                              aiPlanEvidenceGapQueue.confirmationQuestionsHref!
                            )
                          }
                        >
                          AI 生成待确认问题
                        </Button>
                      ) : null}
                      {aiPlanEvidenceHighRiskTriageHref ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setLocation(aiPlanEvidenceHighRiskTriageHref)
                          }
                        >
                          AI 生成高风险计划
                        </Button>
                      ) : null}
                      {aiPlanEvidenceStaleTriageHref ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setLocation(aiPlanEvidenceStaleTriageHref)
                          }
                        >
                          AI 生成积压清理计划
                        </Button>
                      ) : null}
                      {aiPlanEvidenceGapQueue.oldestItem &&
                      aiPlanEvidenceGapQueue.oldestItem.id !==
                        aiPlanEvidenceGapQueue.nextItem.id ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setLocation(
                                aiPlanEvidenceGapQueue.oldestItem!.fillHref
                              )
                            }
                          >
                            处理最久积压
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setLocation(
                                aiPlanEvidenceGapQueue.oldestItem!.aiHelpHref
                              )
                            }
                          >
                            AI 帮补最久积压
                          </Button>
                        </>
                      ) : null}
                    </>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void handleCopyAiPlanEvidenceSummary();
                    }}
                  >
                    复制摘要
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void handleCopyAiPlanEvidenceDailyChecklist();
                    }}
                  >
                    复制今日清单
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void handleCopyAiPlanEvidenceSprint();
                    }}
                  >
                    复制15分钟冲刺
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void handleCopyAiPlanEvidenceQuickWin();
                    }}
                  >
                    复制快赢清单
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void handleCopyAiPlanEvidenceConfirmationQuestions();
                    }}
                  >
                    复制待确认问题
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleDownloadAiPlanEvidenceSummary}
                  >
                    下载摘要
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setLocation(
                        buildSearchCenterHref({
                          query: "缺验证",
                          section: "evidence-gaps",
                        })
                      )
                    }
                  >
                    只看缺验证
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setLocation(
                        buildSearchCenterHref({
                          query: "缺产物",
                          section: "evidence-gaps",
                        })
                      )
                    }
                  >
                    只看缺产物
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setLocation(
                        buildSearchCenterHref({
                          query: "高风险",
                          section: "evidence-gaps",
                        })
                      )
                    }
                  >
                    只看高风险
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setLocation(
                        buildSearchCenterHref({
                          query: "超期",
                          section: "evidence-gaps",
                        })
                      )
                    }
                  >
                    只看超期
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setLocation(
                        buildSearchCenterHref({
                          query: "长期积压",
                          section: "evidence-gaps",
                        })
                      )
                    }
                  >
                    只看长期积压
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setLocation(
                        buildSearchCenterHref({
                          query: "待确认",
                          section: "evidence-gaps",
                        })
                      )
                    }
                  >
                    只看待确认
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setLocation(
                        buildSearchCenterHref({
                          query: "可直接补",
                          section: "evidence-gaps",
                        })
                      )
                    }
                  >
                    只看可直接补
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setLocation(
                        buildSearchCenterHref({
                          query: "快赢补证据",
                          section: "evidence-gaps",
                        })
                      )
                    }
                  >
                    只看快赢
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setLocation(
                        buildSearchCenterHref({
                          query: "补齐配方",
                          section: "evidence-gaps",
                        })
                      )
                    }
                  >
                    看补齐配方
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setLocation(
                        buildSearchCenterHref({
                          query: "证据缺口",
                          section: "evidence-gaps",
                        })
                      )
                    }
                  >
                    查看全部缺口
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-2 pb-5">
              {aiPlanEvidenceGapHealthAdvice.length > 0 ? (
                <div
                  className="grid gap-2 lg:grid-cols-3"
                  data-testid="search-ai-plan-evidence-health-advice"
                >
                  {aiPlanEvidenceGapHealthAdvice.map(advice => (
                    <div
                      key={advice.id}
                      className={`rounded-xl border p-3 ${getAiPlanEvidenceAdviceClassName(advice.severity)}`}
                    >
                      <p className="text-xs font-semibold">{advice.title}</p>
                      <p className="mt-1 text-xs opacity-90">{advice.body}</p>
                      {advice.actionHref && advice.actionLabel ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="mt-2 h-7 text-xs"
                          onClick={() => setLocation(advice.actionHref!)}
                        >
                          建议：{advice.actionLabel}
                        </Button>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}

              {aiPlanEvidenceGapQueue.items.length > 0 ? (
                aiPlanEvidenceGapQueue.items.slice(0, 4).map(item => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3"
                  >
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                      <div className="min-w-0 space-y-1">
                        <p className="text-sm font-medium">{item.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.date} · {item.ageLabel} · 缺少
                          {item.supportGapText}
                          {` · ${item.slaLabel} · 预计 ${item.effortMinutes} 分钟`}
                          {item.value != null
                            ? ` · ${item.value}${item.unit ? ` ${item.unit}` : ""}`
                            : ""}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          排序原因：{item.rankReason}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          下一步：{item.nextActionLabel}，{item.nextActionText}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          确认：{item.confirmationLabel}，
                          {item.confirmationReason}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          待确认问题：{item.confirmationQuestionText}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          最小完成：{item.minimumDoneText}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          验证配方：{item.verificationRecipe}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          产物配方：{item.artifactRecipe}
                        </p>
                        <div className="flex flex-wrap gap-1">
                          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-700 dark:text-amber-300">
                            {item.priorityLabel}
                          </span>
                          <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[11px] text-rose-700 dark:text-rose-300">
                            {item.riskLabel} {item.riskScore}
                          </span>
                          <span className="rounded-full bg-sky-500/10 px-2 py-0.5 text-[11px] text-sky-700 dark:text-sky-300">
                            SLA {item.slaLabel}
                          </span>
                          <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-700 dark:text-emerald-300">
                            {item.effortLabel}
                          </span>
                          <span className="rounded-full bg-indigo-500/10 px-2 py-0.5 text-[11px] text-indigo-700 dark:text-indigo-300">
                            {item.confirmationLabel}
                          </span>
                          {item.isStale ? (
                            <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[11px] text-rose-700 dark:text-rose-300">
                              长期积压
                            </span>
                          ) : null}
                          {aiPlanEvidenceGapQueue.oldestItem?.id === item.id ? (
                            <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[11px] text-rose-700 dark:text-rose-300">
                              最久积压
                            </span>
                          ) : null}
                          {item.supportBadges.map(label => (
                            <span
                              key={label}
                              className="rounded-full bg-background/70 px-2 py-0.5 text-[11px] text-muted-foreground"
                            >
                              {label}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setLocation(item.recordHref)}
                        >
                          打开记录
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => setLocation(item.fillHref)}
                        >
                          补齐证据
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setLocation(item.aiHelpHref)}
                        >
                          AI 帮我补
                        </Button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <p className="rounded-xl border border-border/60 bg-background/40 p-3 text-xs text-muted-foreground">
                  当前关键词没有匹配到证据缺口，可点击“查看全部缺口”恢复完整队列。
                </p>
              )}

              {aiPlanEvidenceGapQueue.total > 4 ? (
                <p className="text-xs text-muted-foreground">
                  还有 {aiPlanEvidenceGapQueue.total - 4}{" "}
                  条未展示，可点击“查看全部缺口”进入完整结果。
                </p>
              ) : null}
            </CardContent>
          </Card>
        ) : null}

        {sections.length === 0 ? (
          <Card className="glass-card border-0">
            <CardContent
              className="py-10 text-sm text-muted-foreground"
              data-testid="search-empty-state"
            >
              <p>
                没有匹配结果。可以换个关键词，或者先去创建新记录 / 上传文件。
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    setLocation(
                      buildCustomRecordsHref({
                        createNew: true,
                      })
                    )
                  }
                >
                  新建记录
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setLocation(buildFileManagerHref({ openUpload: true }))}
                >
                  上传文件
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setLocation("/ai")}
                >
                  打开 AI 工作台
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          sections.map(section => {
            const isTargetSection = routeIntent.section === section.key;
            return (
              <Card
                key={section.key}
                id={`search-section-${section.key}`}
                ref={isTargetSection ? targetSectionRef : undefined}
                data-testid={`search-section-${section.key}`}
                data-route-target={isTargetSection ? "true" : "false"}
                className={`glass-card border-0 ${
                  isTargetSection
                    ? "ring-2 ring-sky-400/70 ring-offset-2 ring-offset-background"
                    : ""
                }`}
              >
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-base font-semibold">
                      {section.title}
                    </CardTitle>
                    {isTargetSection ? (
                      <span className="rounded-full bg-sky-500/10 px-2 py-1 text-[11px] text-sky-700 dark:text-sky-300">
                        路由定位
                      </span>
                    ) : null}
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 pb-5">
                  {section.items.map(item => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-border/60 bg-background/40 p-4 transition-colors hover:bg-accent/40"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => handleOpenSearchItem(item)}
                          className="min-w-0 flex-1 space-y-1 text-left"
                        >
                          <p className="text-sm font-medium">{item.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {item.subtitle}
                          </p>
                        </button>
                        <div className="flex flex-wrap items-center gap-2">
                          {item.actions?.map(action => (
                            <Button
                              key={`${item.id}:${action.label}`}
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={() => setLocation(action.href)}
                            >
                              {action.label}
                            </Button>
                          ))}
                          <span className="rounded-full bg-muted px-2 py-1 text-[11px] text-muted-foreground">
                            {item.badge}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            );
          })
        )}

        <Card className="glass-card border-0">
          <CardContent className="flex flex-wrap gap-2 py-4">
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setLocation(
                  buildCustomRecordsHref({
                    createNew: true,
                  })
                )
              }
            >
              新建记录
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setLocation(buildFileManagerHref())}
            >
              管理文件
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setLocation("/ai")}
            >
              打开 AI Agent
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
