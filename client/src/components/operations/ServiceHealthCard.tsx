import type { AutomationSystemHealth } from "@shared/automation";
import type { SystemServicesHealth } from "@shared/system";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  describeAiHealth,
  describeDatabaseHealth,
  describeStorageHealth,
  formatServiceHealthSummary,
  formatServiceStatusLabel,
  formatServiceStatusTone,
} from "@/lib/serviceHealth";
import { ServerCog } from "lucide-react";

type ServiceHealthCardProps = {
  services: SystemServicesHealth | null;
  automation: AutomationSystemHealth | null;
};

function formatAutomationRuntimeFooter(automation: AutomationSystemHealth | null) {
  if (!automation) {
    return "等待自动化运行参数返回。";
  }

  let ownerHint = "当前值守状态待确认";
  switch (automation.runtime.owner.status) {
    case "self":
      ownerHint = "当前实例持有调度";
      break;
    case "other":
      ownerHint = "当前实例待命，由其他实例值守";
      break;
    case "none":
      ownerHint = "当前暂无实例持有调度";
      break;
  }

  return `${
    automation.runtime.storageMode === "database" ? "MySQL 模式" : "本地模式"
  } · 间隔 ${automation.runtime.tickIntervalMs}ms · ${ownerHint}`;
}

export function ServiceHealthCard({
  services,
  automation,
}: ServiceHealthCardProps) {
  const summary = formatServiceHealthSummary(services);

  return (
    <Card className="glass-card border-0">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <ServerCog size={18} className="text-amber-500" />
          服务级健康
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="outline"
            className={formatServiceStatusTone(services?.status ?? "unknown")}
          >
            {formatServiceStatusLabel(services?.status ?? "unknown")}
          </Badge>
          <p className="font-medium">{summary}</p>
        </div>

        <div className="space-y-2 text-muted-foreground">
          <p>{describeDatabaseHealth(services?.database ?? null)}</p>
          <p>{describeStorageHealth(services?.storage ?? null)}</p>
          <p>{describeAiHealth(services?.ai ?? null)}</p>
        </div>

        <div className="rounded-xl border border-border/60 bg-background/40 px-3 py-2 text-xs text-muted-foreground">
          {formatAutomationRuntimeFooter(automation)}
        </div>
      </CardContent>
    </Card>
  );
}
