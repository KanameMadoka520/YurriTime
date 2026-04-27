import type { AutomationSystemHealth } from "@shared/automation";

export function formatAutomationOwnerSourceLabel(
  source: AutomationSystemHealth["runtime"]["owner"]["source"]
) {
  switch (source) {
    case "worker":
      return "独立 Worker";
    case "embedded-local":
      return "本地内嵌调度";
    case "embedded-server":
      return "服务端内嵌调度";
    case "manual-scan":
      return "手动扫描";
    case "unknown":
    case null:
    default:
      return null;
  }
}

export function formatAutomationLatestTickStatusLabel(
  status: NonNullable<AutomationSystemHealth["latestTick"]>["status"]
) {
  switch (status) {
    case "ok":
      return "成功";
    case "error":
      return "失败";
    case "idle":
    default:
      return "空闲";
  }
}

export function formatAutomationOwnerSummary(health: AutomationSystemHealth | null) {
  if (!health) return "系统健康暂不可用";
  const sourceLabel = formatAutomationOwnerSourceLabel(health.runtime.owner.source);

  switch (health.runtime.owner.status) {
    case "self":
      return sourceLabel ? `当前实例值守 · ${sourceLabel}` : "当前实例值守";
    case "other":
      return sourceLabel ? `其他实例值守 · ${sourceLabel}` : "其他实例值守";
    case "none":
      return "当前无人值守";
    case "unknown":
    default:
      return "值守状态待确认";
  }
}

export function formatAutomationOwnerTone(health: AutomationSystemHealth | null) {
  if (!health) return "bg-muted text-muted-foreground";

  switch (health.runtime.owner.status) {
    case "self":
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300";
    case "other":
      return "bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300";
    case "none":
      return "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300";
    case "unknown":
    default:
      return "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300";
  }
}

export function formatAutomationBadgeLabel(
  health: AutomationSystemHealth | null,
  isLoading = false
) {
  if (isLoading) return "读取中";
  if (!health) return "待确认";

  switch (health.runtime.owner.status) {
    case "self":
      return "当前值守";
    case "other":
      return "其他值守";
    case "none":
      return "待接管";
    case "unknown":
    default:
      return "待确认";
  }
}
