import type { AutomationSystemHealth } from "@shared/automation";
import type { SystemServicesHealth } from "@shared/system";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  describeAiHealth,
  describeDatabaseHealth,
  describeStorageHealth,
  formatServiceHealthJson,
  formatServiceHealthMarkdown,
  formatServiceHealthSummary,
  formatServiceStatusLabel,
  formatServiceStatusTone,
} from "@/lib/serviceHealth";
import { Archive, Copy, ServerCog } from "lucide-react";
import { toast } from "sonner";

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
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function ServiceHealthCard({
  services,
  automation,
}: ServiceHealthCardProps) {
  const summary = formatServiceHealthSummary(services);
  const handleCopyDiagnostics = async () => {
    try {
      await copyTextToClipboard(formatServiceHealthMarkdown(services));
      toast.success("已复制服务健康诊断");
    } catch {
      toast.error("复制服务健康诊断失败");
    }
  };
  const handleDownloadDiagnostics = () => {
    try {
      const datePart = new Date().toISOString().slice(0, 10);
      downloadTextFile(
        `yurritime-service-health-${datePart}.json`,
        formatServiceHealthJson(services),
        "application/json;charset=utf-8"
      );
      toast.success("已下载服务健康 JSON");
    } catch {
      toast.error("下载服务健康 JSON 失败");
    }
  };

  return (
    <Card className="glass-card border-0">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <ServerCog size={18} className="text-amber-500" />
          服务级健康
        </CardTitle>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              void handleCopyDiagnostics();
            }}
          >
            <Copy size={14} />
            复制诊断
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleDownloadDiagnostics}
          >
            <Archive size={14} />
            下载 JSON
          </Button>
        </div>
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
