import { useEffect, useState } from "react";
import { AutomationSystemHealthStrip } from "@/components/ai/AutomationSystemHealthStrip";
import { AutomationActivityPanel } from "@/components/operations/AutomationActivityPanel";
import { ServiceHealthCard } from "@/components/operations/ServiceHealthCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatRunTime } from "@/lib/aiDisplay";
import { buildAiAssistantHref } from "@/lib/aiAssistantRoute";
import { buildNotificationsHref } from "@/lib/notificationsRoute";
import {
  parseOperationsProjectId,
  parseOperationsProjectsSection,
} from "@/lib/operationsRoute";
import type { ProjectsHubSection } from "@/lib/projectsRoute";
import { buildProjectsHubHref } from "@/lib/projectsRoute";
import {
  formatAutomationLatestTickStatusLabel,
  formatAutomationOwnerSummary,
} from "@/lib/automationHealth";
import { formatServiceHealthSummary } from "@/lib/serviceHealth";
import { trpc } from "@/lib/trpc";
import {
  Activity,
  BellRing,
  Bot,
  Clock3,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { Link, useLocation, useSearch } from "wouter";
import type { AutomationSystemHealth } from "@shared/automation";
import type { SystemServicesHealth } from "@shared/system";

type OperationsAttentionItem = {
  id: string;
  message: string;
  href: string;
  actionLabel: string;
  tone: "warning" | "danger" | "info";
};

function buildAttentionItems(input: {
  automation: AutomationSystemHealth | null;
  services: SystemServicesHealth | null;
  projectsHref: string;
  operationsHref: string;
  failedJobsHref: string;
  aiPanelHref: string;
}) {
  const items: OperationsAttentionItem[] = [];
  if (input.automation?.runtime.owner.status === "none") {
    items.push({
      id: "owner-none",
      message: "当前没有活跃 owner，先检查 worker 或内嵌调度是否在线。",
      href: input.operationsHref,
      actionLabel: "看运行态势",
      tone: "danger",
    });
  }
  if (input.automation?.runtime.owner.status === "unknown") {
    items.push({
      id: "owner-unknown",
      message: "owner 状态待确认，先查看 system.health 返回值和实例日志。",
      href: input.operationsHref,
      actionLabel: "看运行态势",
      tone: "warning",
    });
  }
  if (!input.automation?.latestTick?.completedAt) {
    items.push({
      id: "missing-latest-tick",
      message: "还没有最近扫描记录，先确认调度是否真正跑起来。",
      href: input.operationsHref,
      actionLabel: "看运行态势",
      tone: "warning",
    });
  }
  if ((input.automation?.errorUsers ?? 0) > 0) {
    items.push({
      id: "error-users",
      message: `有 ${input.automation?.errorUsers ?? 0} 个用户最近扫描失败，建议优先看失败任务。`,
      href: input.failedJobsHref,
      actionLabel: "看失败任务",
      tone: "danger",
    });
  }
  if ((input.automation?.staleUsers ?? 0) > 0) {
    items.push({
      id: "stale-users",
      message: `有 ${input.automation?.staleUsers ?? 0} 个用户快照陈旧，说明最近扫描推进不稳定。`,
      href: input.operationsHref,
      actionLabel: "看运行态势",
      tone: "warning",
    });
  }
  if ((input.automation?.neverScannedUsers ?? 0) > 0) {
    items.push({
      id: "never-scanned-users",
      message: `仍有 ${input.automation?.neverScannedUsers ?? 0} 个用户从未扫描，可能是新用户或调度未覆盖。`,
      href: input.operationsHref,
      actionLabel: "看运行态势",
      tone: "warning",
    });
  }
  if (
    (input.automation?.errorUsers ?? 0) > 0 ||
    (input.automation?.staleUsers ?? 0) > 0 ||
    (input.automation?.neverScannedUsers ?? 0) > 0
  ) {
    items.push({
      id: "project-risk",
      message: "这些自动化风险往往会落到具体项目节奏上，建议回项目中心核对受影响项目。",
      href: input.projectsHref,
      actionLabel: "看项目风险",
      tone: (input.automation?.errorUsers ?? 0) > 0 ? "danger" : "warning",
    });
  }

  if (input.services?.database.status === "degraded") {
    items.push({
      id: "database-degraded",
      message: "数据库状态降级，先确认本地数据文件或 MySQL 连接是否可用。",
      href: input.operationsHref,
      actionLabel: "看运行态势",
      tone: "danger",
    });
  }
  if (input.services?.storage.status === "degraded") {
    items.push({
      id: "storage-degraded",
      message: "存储状态降级，附件上传、备份与文件分析可能受影响。",
      href: input.operationsHref,
      actionLabel: "看运行态势",
      tone: "warning",
    });
  }
  if (input.services?.ai.status === "degraded") {
    items.push({
      id: "ai-degraded",
      message: "AI 状态降级，建议先在 /ai 中补一次连接测试并查看最近失败记录。",
      href: input.aiPanelHref,
      actionLabel: "进入 AI 面板",
      tone: "danger",
    });
  }
  if (
    input.services?.ai.status === "unknown" &&
    input.services.database.status !== "degraded" &&
    input.services.ai.enabledUsers > 0
  ) {
    items.push({
      id: "ai-unknown",
      message: "AI 已启用但缺少最新验证，建议在 /ai 中补一次连接测试。",
      href: input.aiPanelHref,
      actionLabel: "进入 AI 面板",
      tone: "warning",
    });
  }
  if (input.services?.ai.status === "not-configured") {
    items.push({
      id: "ai-not-configured",
      message: "AI 仍未配置；基础记录可用，但自动化生成与文件分析能力不会生效。",
      href: input.aiPanelHref,
      actionLabel: "进入 AI 面板",
      tone: "info",
    });
  }

  return items;
}

export default function OperationsHealth() {
  const [, setLocation] = useLocation();
  const routeSearch = useSearch();
  const systemHealthQuery = trpc.system.health.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: 30_000,
  });
  const [returnProjectContext, setReturnProjectContext] = useState<{
    projectId: number | null;
    projectsSection: ProjectsHubSection | null;
  }>({
    projectId: null,
    projectsSection: null,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(
      routeSearch.startsWith("?") ? routeSearch.slice(1) : routeSearch
    );
    const projectId = parseOperationsProjectId(params.get("projectId"));
    const projectsSection = parseOperationsProjectsSection(
      params.get("projectsSection")
    );
    if (projectId == null && projectsSection == null) return;

    setReturnProjectContext({
      projectId,
      projectsSection,
    });
    setLocation("/operations", { replace: true });
  }, [routeSearch, setLocation]);

  const health = systemHealthQuery.data?.automation ?? null;
  const services = systemHealthQuery.data?.services ?? null;
  const ownerSummary = formatAutomationOwnerSummary(health);
  const automationProjectFilter =
    returnProjectContext.projectId != null
      ? {
          automationSourceKind: "project" as const,
          automationSourceRecordId: returnProjectContext.projectId,
        }
      : {};
  const projectsAutomationHref = buildProjectsHubHref({
    projectId: returnProjectContext.projectId,
    section: returnProjectContext.projectsSection ?? "automation",
  });
  const operationsHref = buildAiAssistantHref({
    sectionId: "ai-automation-operations",
    ...automationProjectFilter,
  });
  const aiPanelHref = buildAiAssistantHref({
    sectionId: "ai-automation-panel",
    ...automationProjectFilter,
  });
  const failedJobsHref = buildAiAssistantHref({
    sectionId: "ai-automation-jobs",
    automationRuleView: "failures",
    automationJobStatus: "failed",
    automationJobSource:
      returnProjectContext.projectId != null ? "project" : undefined,
    ...automationProjectFilter,
  });
  const failedNotificationsHref = buildNotificationsHref({
    scope: "failed",
    projectId: returnProjectContext.projectId,
  });
  const hasRiskFailures = (health?.errorUsers ?? 0) > 0;
  const hasRiskBacklog =
    (health?.staleUsers ?? 0) > 0 || (health?.neverScannedUsers ?? 0) > 0;
  const notificationsHref =
    hasRiskFailures || returnProjectContext.projectId != null
      ? buildNotificationsHref({
          scope: hasRiskFailures ? "failed" : null,
          projectId: returnProjectContext.projectId,
        })
      : "/notifications";
  const attentionItems = buildAttentionItems({
    automation: health,
    services,
    projectsHref: projectsAutomationHref,
    operationsHref,
    failedJobsHref,
    aiPanelHref,
  });

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <section className="rounded-3xl border border-border/60 bg-background/70 p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Activity size={18} className="text-amber-500" />
                <p className="text-sm font-medium text-muted-foreground">
                  Operations
                </p>
              </div>
              <h1 className="text-2xl font-semibold tracking-tight">运行健康</h1>
              <p className="max-w-2xl text-sm text-muted-foreground">
                这里是人工巡检入口。先看值守 owner、最近扫描、异常/陈旧快照，再决定是否进入
                `/ai` 做规则级和任务级排查。
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">
                {systemHealthQuery.data?.serverTime
                  ? `服务器时间 ${formatRunTime(systemHealthQuery.data.serverTime)}`
                  : "等待系统时间"}
              </Badge>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void systemHealthQuery.refetch()}
                disabled={systemHealthQuery.isFetching}
              >
                <RefreshCw size={14} />
                {systemHealthQuery.isFetching ? "刷新中..." : "刷新"}
              </Button>
            </div>
          </div>
        </section>

        <AutomationSystemHealthStrip
          health={health}
          isLoading={systemHealthQuery.isPending}
          href={aiPanelHref}
        />

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Card className="glass-card border-0">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <ShieldCheck size={18} className="text-emerald-500" />
                值守状态
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="font-medium">{ownerSummary}</p>
              <p className="text-muted-foreground">
                最近观察：
                {health?.runtime.owner.observedAt
                  ? formatRunTime(health.runtime.owner.observedAt)
                  : "暂无"}
              </p>
              <Button asChild size="sm" variant="outline" className="w-full">
                <Link href={operationsHref}>查看值守态势</Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="glass-card border-0">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Clock3 size={18} className="text-sky-500" />
                最近扫描
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="font-medium">
                {health?.latestTick?.completedAt
                  ? formatRunTime(health.latestTick.completedAt)
                  : "暂无记录"}
              </p>
              <p className="text-muted-foreground">
                {health?.latestTick
                  ? `${formatAutomationLatestTickStatusLabel(health.latestTick.status)} · ${health.latestTick.source}`
                  : "等待下一次扫描"}
              </p>
              <Button asChild size="sm" variant="outline" className="w-full">
                <Link href={operationsHref}>查看最近扫描</Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="glass-card border-0">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <ShieldAlert size={18} className="text-rose-500" />
                风险快照
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="font-medium">
                异常 {health?.errorUsers ?? 0} · 陈旧 {health?.staleUsers ?? 0}
              </p>
              <p className="text-muted-foreground">
                从未扫描 {health?.neverScannedUsers ?? 0} · 已跟踪 {health?.trackedUsers ?? 0}
              </p>
              {hasRiskFailures ? (
                <Button asChild size="sm" variant="outline" className="w-full">
                  <Link href={failedNotificationsHref}>查看失败通知</Link>
                </Button>
              ) : hasRiskBacklog ? (
                <Button asChild size="sm" variant="outline" className="w-full">
                  <Link href={operationsHref}>查看风险详情</Link>
                </Button>
              ) : null}
            </CardContent>
          </Card>

          <ServiceHealthCard services={services} automation={health} />
        </section>

        <AutomationActivityPanel activity={health?.activity ?? null} />

        <section className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
          <Card className="glass-card border-0">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">当前要先看什么</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {attentionItems.length > 0 ? (
                attentionItems.map(item => (
                  <div
                    key={item.id}
                    className={`rounded-xl border px-4 py-3 ${
                      item.tone === "danger"
                        ? "border-rose-300/60 bg-rose-50/70 dark:border-rose-900/60 dark:bg-rose-950/20"
                        : item.tone === "warning"
                          ? "border-amber-300/60 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/20"
                          : "border-sky-300/60 bg-sky-50/70 dark:border-sky-900/60 dark:bg-sky-950/20"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <p className="text-sm text-muted-foreground">{item.message}</p>
                      <Button asChild size="sm" variant="outline">
                        <Link href={item.href}>{item.actionLabel}</Link>
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-xl border border-emerald-300/60 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/20 dark:text-emerald-200">
                  当前没有明显告警。{formatServiceHealthSummary(services)}，值守 owner、最近扫描和用户快照都在正常推进。
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="glass-card border-0">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">下一步动作</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button asChild variant="outline" className="w-full justify-between">
                <Link
                  href={aiPanelHref}
                >
                  <span className="flex items-center gap-2">
                    <Bot size={16} className="text-sky-500" />
                    进入 AI 自动化面板
                  </span>
                  <span>查看规则/任务</span>
                </Link>
              </Button>
              <Button asChild variant="outline" className="w-full justify-between">
                <Link href={notificationsHref}>
                  <span className="flex items-center gap-2">
                    <BellRing size={16} className="text-amber-500" />
                    打开通知中心
                  </span>
                  <span>处理失败与积压</span>
                </Link>
              </Button>
              <Button asChild variant="outline" className="w-full justify-between">
                <Link href={projectsAutomationHref}>
                  <span className="flex items-center gap-2">
                    <Activity size={16} className="text-emerald-500" />
                    回项目中心看项目风险
                  </span>
                  <span>回到项目视角</span>
                </Link>
              </Button>
              <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-3 text-xs text-muted-foreground">
                自动化值守页用于全局巡检；真正的规则级、任务级与评估级排查仍然在 `/ai`
                中完成。
              </div>
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  );
}
