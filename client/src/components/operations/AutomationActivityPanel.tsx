import { useEffect, useMemo, useRef, useState } from "react";
import type {
  AutomationActivityEvent,
  AutomationActivityOverview,
  AutomationActivityWindowKey,
} from "@shared/automation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatRunTime } from "@/lib/aiDisplay";
import { buildAiAssistantHref } from "@/lib/aiAssistantRoute";
import {
  buildAutomationEvaluationNotificationId,
  buildAutomationJobNotificationId,
  buildNotificationsHref,
} from "@/lib/notificationsRoute";
import { buildOperationsHealthHref } from "@/lib/operationsRoute";
import { buildProjectsHubHref } from "@/lib/projectsRoute";
import {
  formatAutomationActivityBucketLabel,
  formatAutomationActivityBucketSummary,
  formatAutomationActivityEventKindLabel,
  formatAutomationActivityEventTone,
  getLatestAutomationScanEvent,
  getAutomationActivityBucketFailureTotal,
  getAutomationActivityBucketTotal,
  summarizeAutomationScanBuckets,
} from "@/lib/automationOperations";
import { Activity, ChevronRight, History } from "lucide-react";
import { Link } from "wouter";

type AutomationActivityPanelProps = {
  activity: AutomationActivityOverview | null;
};

function isActionableAutomationEvent(event: AutomationActivityEvent) {
  return (
    event.kind === "job-failed" ||
    event.kind === "evaluation-skipped" ||
    event.kind === "scan-error" ||
    event.kind === "job-completed" ||
    event.kind === "evaluation-enqueued" ||
    event.kind === "scan-ok"
  );
}

function buildAutomationEventDrilldown(event: AutomationActivityEvent) {
  const projectFilter =
    event.sourceRecordType === "project" && event.sourceRecordId != null
      ? {
          automationSourceKind: "project" as const,
          automationSourceRecordId: event.sourceRecordId,
          automationSourceRuleKind: event.sourceRuleKind ?? null,
        }
      : {
          automationSourceKind: null,
          automationSourceRecordId: null,
          automationSourceRuleKind: null,
        };
  switch (event.kind) {
    case "job-failed":
      return {
        href: buildAiAssistantHref({
          sectionId: "ai-automation-jobs",
          ...projectFilter,
          automationRuleView: "failures",
          runId: event.runId,
          automationRuleId: event.ruleId,
          automationJobId: event.jobId,
          automationJobStatus: "failed",
          automationSearch: event.jobId ? null : event.label,
        }),
        runHref: event.runId
          ? buildAiAssistantHref({
              sectionId: "ai-run-log",
              runId: event.runId,
            })
          : null,
        actionLabel: "去 AI 自动化面板排查任务",
        recommendation: "优先检查最近失败任务、关联规则和 AI 输出是否一起异常。",
      };
    case "evaluation-skipped":
      return {
        href: buildAiAssistantHref({
          sectionId: "ai-automation-evaluations",
          ...projectFilter,
          automationRuleView: "list",
          automationRuleId: event.ruleId,
          automationEvaluationId: event.evaluationId,
          automationEvaluationScope: "skipped",
          automationSearch: event.evaluationId ? null : event.label,
        }),
        runHref: null,
        actionLabel: "去 AI 自动化面板看规则条件",
        recommendation: "优先确认规则是否停用，或本轮触发条件是否没有命中。",
      };
    case "scan-error":
      return {
        href: buildAiAssistantHref({
          sectionId: "ai-automation-operations",
          ...projectFilter,
        }),
        runHref: null,
        actionLabel: "去 AI 自动化面板看运行态势",
        recommendation: "优先确认最近扫描、owner 状态和底层服务是否一起出现异常。",
      };
    case "job-completed":
      return {
        href: buildAiAssistantHref({
          sectionId: "ai-automation-jobs",
          ...projectFilter,
          automationRuleView: "failures",
          runId: event.runId,
          automationRuleId: event.ruleId,
          automationJobId: event.jobId,
          automationJobStatus: "completed",
          automationSearch: event.jobId ? null : event.label,
        }),
        runHref: event.runId
          ? buildAiAssistantHref({
              sectionId: "ai-run-log",
              runId: event.runId,
            })
          : null,
        actionLabel: "去 AI 自动化面板看完成任务",
        recommendation: "可继续确认这条任务是否稳定完成，以及是否需要保留运行结果。",
      };
    case "evaluation-enqueued":
      return {
        href: buildAiAssistantHref({
          sectionId: "ai-automation-evaluations",
          ...projectFilter,
          automationRuleView: "list",
          automationRuleId: event.ruleId,
          automationEvaluationId: event.evaluationId,
          automationEvaluationScope: "enqueued",
          automationSearch: event.evaluationId ? null : event.label,
        }),
        runHref: null,
        actionLabel: "去 AI 自动化面板看入队记录",
        recommendation: "可继续确认该规则最近是否持续入队，避免后续任务积压。",
      };
    case "scan-ok":
    default:
      return {
        href: buildAiAssistantHref({
          sectionId: "ai-automation-operations",
          ...projectFilter,
        }),
        runHref: null,
        actionLabel: "去 AI 自动化面板看运行态势",
        recommendation: "可继续查看最近扫描摘要与卡住任务，确认整体节奏是否稳定。",
      };
  }
}

function buildAutomationEventNotificationHref(event: AutomationActivityEvent) {
  const projectId =
    event.sourceRecordType === "project" && event.sourceRecordId != null
      ? event.sourceRecordId
      : null;

  switch (event.kind) {
    case "job-failed":
      return buildNotificationsHref({
        scope: "failed",
        projectId,
        notificationId: event.jobId
          ? buildAutomationJobNotificationId({
              status: "failed",
              jobId: event.jobId,
            })
          : null,
      });
    case "job-completed":
      return buildNotificationsHref({
        scope: "completed",
        projectId,
        notificationId: event.jobId
          ? buildAutomationJobNotificationId({
              status: "completed",
              jobId: event.jobId,
            })
          : null,
      });
    case "evaluation-skipped":
      return buildNotificationsHref({
        scope: "skipped",
        projectId,
        notificationId: event.evaluationId
          ? buildAutomationEvaluationNotificationId({
              evaluationId: event.evaluationId,
            })
          : null,
      });
    case "evaluation-enqueued":
      return buildNotificationsHref({
        projectId,
      });
    case "scan-error":
      return buildNotificationsHref({
        projectId,
      });
    case "scan-ok":
    default:
      return buildNotificationsHref({
        projectId,
      });
  }
}

function formatAutomationEventScope(event: AutomationActivityEvent) {
  return event.userId ? `用户 #${event.userId}` : "全局事件";
}

function formatAutomationEventDetailTitle(event: AutomationActivityEvent) {
  if (event.severity === "error") return "失败事件详情";
  if (event.severity === "warning") return "告警事件详情";
  if (event.severity === "success") return "成功事件详情";
  return "运行事件详情";
}

function formatAutomationScanSourceLabel(
  source: AutomationActivityEvent["scanSource"]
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
      return "待确认";
    default:
      return "暂无";
  }
}

function formatAutomationOwnerStatusLabel(
  status: AutomationActivityEvent["ownerStatus"],
  ownerSource: AutomationActivityEvent["ownerSource"]
) {
  const sourceLabel = formatAutomationScanSourceLabel(ownerSource);

  switch (status) {
    case "self":
      return ownerSource ? `当前实例值守 · ${sourceLabel}` : "当前实例值守";
    case "other":
      return ownerSource ? `其他实例值守 · ${sourceLabel}` : "其他实例值守";
    case "none":
      return "当前无人值守";
    case "unknown":
      return "值守待确认";
    default:
      return "暂无";
  }
}

function formatAutomationSourceRecordTypeLabel(
  recordType: AutomationActivityEvent["sourceRecordType"]
) {
  switch (recordType) {
    case "project":
      return "项目记录";
    case "ai-weekly-review":
      return "AI 周复盘";
    case "ai-monthly-review":
      return "AI 月复盘";
    case "ai-daily-plan":
      return "AI 日计划";
    case "ai-weekly-plan":
      return "AI 周计划";
    default:
      return recordType ?? "未标记类型";
  }
}

function formatAutomationSourceRuleKindLabel(
  ruleKind: AutomationActivityEvent["sourceRuleKind"]
) {
  switch (ruleKind) {
    case "planning":
      return "项目规划规则";
    case "workflow":
      return "项目工作流规则";
    default:
      return null;
  }
}

function resolveAutomationSourceRecordTitle(event: AutomationActivityEvent) {
  if (event.sourceRecordTitle?.trim()) return event.sourceRecordTitle.trim();
  if (event.sourceRecordId != null) return `记录 #${event.sourceRecordId}`;
  return null;
}

function getAutomationScanSummaryTone(input: {
  latestScan: AutomationActivityEvent | null;
  totals: {
    ok: number;
    error: number;
  };
}) {
  if (input.latestScan?.kind === "scan-error") {
    return "border-rose-300/60 bg-rose-50/60 dark:border-rose-900/60 dark:bg-rose-950/10";
  }
  if (input.totals.error > 0) {
    return "border-amber-300/60 bg-amber-50/60 dark:border-amber-900/60 dark:bg-amber-950/10";
  }
  if (input.latestScan?.kind === "scan-ok" || input.totals.ok > 0) {
    return "border-emerald-300/60 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/10";
  }
  return "border-border/60 bg-background/40";
}

function formatAutomationScanSummaryNote(input: {
  latestScan: AutomationActivityEvent | null;
  totals: {
    ok: number;
    error: number;
  };
}) {
  if (input.latestScan?.kind === "scan-error") {
    return input.latestScan.summary || "最近一次扫描失败，建议优先查看时间线。";
  }
  if (input.totals.error > 0) {
    return `当前时间窗内有 ${input.totals.error} 次扫描失败，建议继续查看时间线。`;
  }
  if (input.latestScan?.kind === "scan-ok") {
    return "最近一次扫描完成，当前时间窗内未发现新的扫描失败。";
  }
  if (input.totals.ok > 0) {
    return "当前时间窗内扫描总体稳定。";
  }
  return "当前时间窗暂无扫描事件。";
}

function isAutomationScanEvent(event: AutomationActivityEvent | null | undefined) {
  return event?.kind === "scan-error" || event?.kind === "scan-ok";
}

function getAutomationBucketDurationMs(
  granularity: AutomationActivityOverview["windows"][number]["granularity"]
) {
  return granularity === "hour" ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
}

export function AutomationActivityPanel({
  activity,
}: AutomationActivityPanelProps) {
  const [windowKey, setWindowKey] = useState<AutomationActivityWindowKey>("7d");
  const [failuresOnly, setFailuresOnly] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const timelineRef = useRef<HTMLDivElement | null>(null);
  const windows = activity?.windows ?? [];
  const selectedWindow =
    windows.find(window => window.key === windowKey) ?? windows[0] ?? null;
  const sortedWindowBuckets = useMemo(() => {
    const baseBuckets = [...(selectedWindow?.buckets ?? [])];
    baseBuckets.sort(
      (left, right) =>
        Date.parse(left.bucketStartAt) - Date.parse(right.bucketStartAt)
    );
    return baseBuckets;
  }, [selectedWindow?.buckets]);
  const windowStartMs =
    sortedWindowBuckets.length > 0
      ? Date.parse(sortedWindowBuckets[0].bucketStartAt)
      : null;
  const windowEndMs =
    sortedWindowBuckets.length > 0
      ? Date.parse(
          sortedWindowBuckets[sortedWindowBuckets.length - 1]!.bucketStartAt
        ) +
        getAutomationBucketDurationMs(
          sortedWindowBuckets[sortedWindowBuckets.length - 1]!.granularity
        )
      : null;
  const buckets = useMemo(() => {
    const baseBuckets = sortedWindowBuckets;
    return failuresOnly
      ? baseBuckets.filter(
          bucket => getAutomationActivityBucketFailureTotal(bucket) > 0
        )
      : baseBuckets;
  }, [failuresOnly, sortedWindowBuckets]);
  const windowEvents = useMemo(() => {
    const baseEvents = activity?.recentEvents ?? [];
    return baseEvents.filter(event => {
      if (windowStartMs != null) {
        const occurredAtMs = Date.parse(event.occurredAt);
        if (Number.isFinite(occurredAtMs) && occurredAtMs < windowStartMs) {
          return false;
        }
        if (
          Number.isFinite(occurredAtMs) &&
          windowEndMs != null &&
          occurredAtMs >= windowEndMs
        ) {
          return false;
        }
      }
      return true;
    });
  }, [activity?.recentEvents, windowEndMs, windowStartMs]);
  const recentEvents = useMemo(() => {
    if (!failuresOnly) return windowEvents;
    return windowEvents.filter(
      event => event.severity === "warning" || event.severity === "error"
    );
  }, [failuresOnly, windowEvents]);
  const latestScanEvent = useMemo(
    () => getLatestAutomationScanEvent(windowEvents),
    [windowEvents]
  );
  const scanTotals = useMemo(
    () => summarizeAutomationScanBuckets(sortedWindowBuckets),
    [sortedWindowBuckets]
  );
  const scanSummaryNote = formatAutomationScanSummaryNote({
    latestScan: latestScanEvent,
    totals: scanTotals,
  });
  const failedNotificationsHref =
    latestScanEvent?.kind === "scan-error" || scanTotals.error > 0
      ? buildNotificationsHref({
          scope: "failed",
          projectId:
            latestScanEvent?.sourceRecordType === "project" &&
            latestScanEvent.sourceRecordId != null
              ? latestScanEvent.sourceRecordId
              : null,
        })
      : null;
  const selectedEvent =
    recentEvents.find(event => event.id === selectedEventId) ?? null;
  const maxBucketTotal = Math.max(
    1,
    ...buckets.map(bucket =>
      failuresOnly
        ? getAutomationActivityBucketFailureTotal(bucket)
        : getAutomationActivityBucketTotal(bucket)
    )
  );

  useEffect(() => {
    if (selectedEventId && !selectedEvent) {
      setSelectedEventId(null);
    }
  }, [selectedEvent, selectedEventId]);

  const handleOpenLatestScanDetail = () => {
    if (!latestScanEvent) return;
    if (
      failuresOnly &&
      latestScanEvent.severity !== "warning" &&
      latestScanEvent.severity !== "error"
    ) {
      setFailuresOnly(false);
    }
    setSelectedEventId(latestScanEvent.id);
  };

  const handleFocusFailuresTimeline = () => {
    setFailuresOnly(true);
    timelineRef.current?.scrollIntoView?.({
      behavior: "smooth",
      block: "start",
    });
  };

  return (
    <section className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
      <Card className="glass-card border-0">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <Activity size={18} className="text-sky-500" />
            近期运行趋势
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {windows.map(window => (
              <Button
                key={window.key}
                type="button"
                size="sm"
                variant={
                  window.key === (selectedWindow?.key ?? windowKey)
                    ? "default"
                    : "outline"
                }
                onClick={() => setWindowKey(window.key)}
              >
                {window.title}
              </Button>
            ))}
            <Button
              type="button"
              size="sm"
              variant={failuresOnly ? "default" : "outline"}
              onClick={() => setFailuresOnly(current => !current)}
            >
              仅看失败/告警
            </Button>
          </div>

          <div
            className={`grid gap-3 rounded-2xl border px-4 py-3 sm:grid-cols-3 ${getAutomationScanSummaryTone(
              {
                latestScan: latestScanEvent,
                totals: scanTotals,
              }
            )}`}
          >
            <div>
              <p className="text-xs text-muted-foreground">扫描/值守摘要</p>
              <p className="mt-2 text-sm font-medium">{scanSummaryNote}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">最近扫描</p>
              <p className="mt-2 text-sm font-medium">
                {latestScanEvent
                  ? `${formatRunTime(latestScanEvent.occurredAt)} · ${formatAutomationActivityEventKindLabel(latestScanEvent.kind)}`
                  : "暂无扫描事件"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {latestScanEvent
                  ? formatAutomationScanSourceLabel(latestScanEvent.scanSource)
                  : "等待下一次扫描"}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">最近值守观察</p>
              <p className="mt-2 text-sm font-medium">
                {latestScanEvent?.ownerStatus
                  ? formatAutomationOwnerStatusLabel(
                      latestScanEvent.ownerStatus,
                      latestScanEvent.ownerSource
                    )
                  : "暂无值守观察"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                当前时间窗扫描：成功 {scanTotals.ok} / 失败 {scanTotals.error}
              </p>
            </div>
            <div className="sm:col-span-3 flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleOpenLatestScanDetail}
                disabled={!latestScanEvent}
              >
                查看最近扫描详情
              </Button>
              <Button
                type="button"
                size="sm"
                variant={failuresOnly ? "default" : "outline"}
                onClick={handleFocusFailuresTimeline}
              >
                只看失败/告警时间线
              </Button>
              {failedNotificationsHref ? (
                <Button asChild type="button" size="sm" variant="outline">
                  <Link href={failedNotificationsHref}>打开失败通知</Link>
                </Button>
              ) : null}
            </div>
          </div>

          {buckets.length > 0 ? (
            buckets.map(bucket => {
              const total = failuresOnly
                ? getAutomationActivityBucketFailureTotal(bucket)
                : getAutomationActivityBucketTotal(bucket);
              const barWidth = `${Math.max(
                8,
                Math.round((total / maxBucketTotal) * 100)
              )}%`;

              return (
                <div
                  key={bucket.bucketStartAt}
                  className="rounded-2xl border border-border/60 bg-background/40 px-4 py-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">
                        {formatAutomationActivityBucketLabel(bucket)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        活跃用户 {bucket.activeUsers}
                      </p>
                    </div>
                    <Badge variant="outline">{total} 次运行事件</Badge>
                  </div>
                  <div className="mt-3 h-2 rounded-full bg-muted/70">
                    <div
                      className={`h-2 rounded-full ${
                        failuresOnly
                          ? "bg-rose-500/80"
                          : bucket.failedJobs > 0 || bucket.scanErrorCount > 0
                            ? "bg-amber-500/80"
                            : "bg-sky-500/80"
                      }`}
                      style={{ width: barWidth }}
                    />
                  </div>
                  <p className="mt-3 text-xs text-muted-foreground">
                    {formatAutomationActivityBucketSummary(bucket)}
                  </p>
                </div>
              );
            })
          ) : (
            <div className="rounded-2xl border border-border/60 bg-background/40 px-4 py-3 text-sm text-muted-foreground">
              {failuresOnly
                ? "当前时间窗内没有失败或告警事件。"
                : "暂无近期运行趋势。等系统采集到任务、评估或扫描事件后，这里会显示最近运行节奏。"}
            </div>
          )}
        </CardContent>
      </Card>

      <div ref={timelineRef}>
        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <History size={18} className="text-amber-500" />
              最近事件时间线
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentEvents.length > 0 ? (
              recentEvents.map(event => {
                const actionable = isActionableAutomationEvent(event);
                const sourceRecordTitle = resolveAutomationSourceRecordTitle(
                  event
                );
                const content = (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant="outline"
                          className={formatAutomationActivityEventTone(
                            event.severity
                          )}
                        >
                          {formatAutomationActivityEventKindLabel(event.kind)}
                        </Badge>
                        <p className="text-sm font-medium">{event.label}</p>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatRunTime(event.occurredAt)}
                      </p>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {event.summary}
                    </p>
                    {sourceRecordTitle ? (
                      <p className="mt-2 text-xs text-muted-foreground">
                        关联记录：{sourceRecordTitle}
                      </p>
                    ) : null}
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-muted-foreground">
                        {formatAutomationEventScope(event)}
                      </p>
                      {actionable ? (
                        <span className="inline-flex items-center gap-1 text-xs text-sky-600 dark:text-sky-300">
                          查看详情
                          <ChevronRight size={14} />
                        </span>
                      ) : null}
                    </div>
                  </>
                );

                if (!actionable) {
                  return (
                    <div
                      key={event.id}
                      className="rounded-2xl border border-border/60 bg-background/40 px-4 py-3"
                    >
                      {content}
                    </div>
                  );
                }

                return (
                  <button
                    key={event.id}
                    type="button"
                    onClick={() => setSelectedEventId(event.id)}
                    className="w-full rounded-2xl border border-border/60 bg-background/40 px-4 py-3 text-left transition hover:border-sky-300/60 hover:bg-background/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60"
                  >
                    {content}
                  </button>
                );
              })
            ) : (
              <div className="rounded-2xl border border-border/60 bg-background/40 px-4 py-3 text-sm text-muted-foreground">
                {failuresOnly
                  ? "当前时间窗内没有失败或告警事件时间线。"
                  : "暂无近期事件。等任务完成、失败或规则触发后，这里会自动形成时间线。"}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Sheet
        open={selectedEvent != null}
        onOpenChange={open => {
          if (!open) {
            setSelectedEventId(null);
          }
        }}
      >
        {selectedEvent ? (
          (() => {
            const drilldown = buildAutomationEventDrilldown(selectedEvent);
            const recordHref =
              selectedEvent.sourceRecordId != null
                ? `/records?recordId=${selectedEvent.sourceRecordId}`
                : null;
            const projectHubHref =
              selectedEvent.sourceRecordType === "project" &&
              selectedEvent.sourceRecordId != null
                ? buildProjectsHubHref({
                    projectId: selectedEvent.sourceRecordId,
                    section: "automation",
                  })
                : null;
            const operationsHref =
              selectedEvent.sourceRecordType === "project" &&
              selectedEvent.sourceRecordId != null
                ? buildOperationsHealthHref({
                    projectId: selectedEvent.sourceRecordId,
                    projectsSection: "automation",
                  })
                : buildOperationsHealthHref();
            const sourceRecordTitle =
              resolveAutomationSourceRecordTitle(selectedEvent);
            const notificationsHref =
              buildAutomationEventNotificationHref(selectedEvent);
            const sourceRuleKindLabel = formatAutomationSourceRuleKindLabel(
              selectedEvent.sourceRuleKind
            );

            return (
              <SheetContent side="right" className="w-full sm:max-w-xl">
                <SheetHeader className="pb-0">
                  <SheetTitle>
                    {formatAutomationEventDetailTitle(selectedEvent)}
                  </SheetTitle>
                  <SheetDescription>
                    先确认发生时间、影响对象和摘要，再决定是否进入 AI 自动化面板继续查看。
                  </SheetDescription>
                </SheetHeader>

                <div className="flex-1 space-y-4 overflow-y-auto px-4 pb-4">
                  <div className="rounded-2xl border border-border/60 bg-background/40 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className={formatAutomationActivityEventTone(
                          selectedEvent.severity
                        )}
                      >
                        {formatAutomationActivityEventKindLabel(
                          selectedEvent.kind
                        )}
                      </Badge>
                      <p className="text-sm font-medium">{selectedEvent.label}</p>
                    </div>
                    <p className="mt-3 text-sm text-muted-foreground">
                      {selectedEvent.summary}
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-border/60 bg-background/40 p-4">
                      <p className="text-xs text-muted-foreground">发生时间</p>
                      <p className="mt-2 text-sm font-medium">
                        {formatRunTime(selectedEvent.occurredAt)}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-border/60 bg-background/40 p-4">
                      <p className="text-xs text-muted-foreground">影响对象</p>
                      <p className="mt-2 text-sm font-medium">
                        {formatAutomationEventScope(selectedEvent)}
                      </p>
                    </div>
                  </div>

                  {selectedEvent.scanSource || selectedEvent.ownerStatus ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-2xl border border-border/60 bg-background/40 p-4">
                        <p className="text-xs text-muted-foreground">扫描来源</p>
                        <p className="mt-2 text-sm font-medium">
                          {formatAutomationScanSourceLabel(selectedEvent.scanSource)}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-border/60 bg-background/40 p-4">
                        <p className="text-xs text-muted-foreground">值守状态</p>
                        <p className="mt-2 text-sm font-medium">
                          {formatAutomationOwnerStatusLabel(
                            selectedEvent.ownerStatus,
                            selectedEvent.ownerSource
                          )}
                        </p>
                      </div>
                    </div>
                  ) : null}

                  {sourceRecordTitle ? (
                    <div className="rounded-2xl border border-border/60 bg-background/40 p-4">
                      <p className="text-xs text-muted-foreground">关联记录</p>
                      <p className="mt-2 text-sm font-medium">
                        {sourceRecordTitle}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
                        {selectedEvent.sourceRecordType ? (
                          <span>
                            类型：
                            {formatAutomationSourceRecordTypeLabel(
                              selectedEvent.sourceRecordType
                            )}
                          </span>
                        ) : null}
                        {selectedEvent.sourceRecordId != null ? (
                          <span>ID #{selectedEvent.sourceRecordId}</span>
                        ) : null}
                        {sourceRuleKindLabel ? (
                          <span>规则：{sourceRuleKindLabel}</span>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  <div className="rounded-2xl border border-border/60 bg-background/40 p-4">
                    <p className="text-xs text-muted-foreground">建议排查</p>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {drilldown.recommendation}
                    </p>
                  </div>
                </div>

                <SheetFooter className="border-t border-border/60">
                  <Button asChild>
                    <Link href={drilldown.href}>{drilldown.actionLabel}</Link>
                  </Button>
                  {drilldown.runHref ? (
                    <Button asChild variant="outline">
                      <Link href={drilldown.runHref}>定位对应运行</Link>
                    </Button>
                  ) : null}
                  {recordHref ? (
                    <Button asChild variant="outline">
                      <Link href={recordHref}>打开关联记录</Link>
                    </Button>
                  ) : null}
                  {projectHubHref ? (
                    <Button asChild variant="outline">
                      <Link href={projectHubHref}>回项目中心</Link>
                    </Button>
                  ) : null}
                  {projectHubHref ? (
                    <Button asChild variant="outline">
                      <Link href={operationsHref}>查看该项目运行健康</Link>
                    </Button>
                  ) : null}
                  {isAutomationScanEvent(selectedEvent) ? (
                    <Button asChild variant="outline">
                      <Link href={operationsHref}>返回运行健康总览</Link>
                    </Button>
                  ) : null}
                  <Button asChild variant="outline">
                    <Link href={notificationsHref}>打开通知中心</Link>
                  </Button>
                </SheetFooter>
              </SheetContent>
            );
          })()
        ) : null}
      </Sheet>
    </section>
  );
}
