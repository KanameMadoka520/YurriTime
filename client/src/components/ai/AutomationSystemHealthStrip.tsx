import type { AutomationSystemHealth } from "@shared/automation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatRunTime } from "@/lib/aiDisplay";
import {
  formatAutomationLatestTickStatusLabel,
  formatAutomationOwnerSummary,
  formatAutomationOwnerTone,
} from "@/lib/automationHealth";
import { Activity, ArrowRight, ServerCog } from "lucide-react";
import { Link } from "wouter";

function formatAutomationLatestTick(health: AutomationSystemHealth | null) {
  if (!health?.latestTick?.completedAt) return "最近扫描：暂无记录";
  return `最近扫描：${formatRunTime(health.latestTick.completedAt)} · ${formatAutomationLatestTickStatusLabel(health.latestTick.status)}`;
}

type AutomationSystemHealthStripProps = {
  health: AutomationSystemHealth | null;
  href: string;
  isLoading?: boolean;
};

export function AutomationSystemHealthStrip({
  health,
  href,
  isLoading = false,
}: AutomationSystemHealthStripProps) {
  return (
    <div className="rounded-xl border border-border/60 bg-background/35 p-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Activity size={16} className="text-amber-500" />
            <p className="text-sm font-medium">自动化运行态势</p>
            <Badge
              variant="outline"
              className={formatAutomationOwnerTone(health)}
            >
              {isLoading ? "读取中" : formatAutomationOwnerSummary(health)}
            </Badge>
          </div>
          <div className="space-y-1 text-xs text-muted-foreground">
            <p>{formatAutomationLatestTick(health)}</p>
            <p>
              {health
                ? `用户快照 ${health.trackedUsers}/${health.totalUsers} · 异常 ${health.errorUsers} · 陈旧 ${health.staleUsers}`
                : "等系统健康返回后，会在这里显示 owner、最近扫描与异常快照情况。"}
            </p>
            <p>
              {health
                ? `模式 ${health.runtime.storageMode === "database" ? "MySQL" : "本地"} · 间隔 ${health.runtime.tickIntervalMs}ms`
                : "可从 AI 面板继续查看规则健康、触发评估与任务历史。"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <ServerCog size={18} className="text-sky-500" />
          <Button asChild size="sm" variant="outline">
            <Link href={href}>
              查看健康
              <ArrowRight size={14} />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
