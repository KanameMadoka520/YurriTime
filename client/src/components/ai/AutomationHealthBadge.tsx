import type { AutomationSystemHealth } from "@shared/automation";
import { Badge } from "@/components/ui/badge";
import {
  formatAutomationBadgeLabel,
  formatAutomationOwnerSummary,
  formatAutomationOwnerTone,
} from "@/lib/automationHealth";
import { Activity } from "lucide-react";
import { Link } from "wouter";

type AutomationHealthBadgeProps = {
  health: AutomationSystemHealth | null;
  href: string;
  isLoading?: boolean;
  compact?: boolean;
};

export function AutomationHealthBadge({
  health,
  href,
  isLoading = false,
  compact = false,
}: AutomationHealthBadgeProps) {
  return (
    <Link href={href}>
      <div
        aria-label="自动化状态"
        title={formatAutomationOwnerSummary(health)}
        className="inline-flex"
      >
        <Badge
          variant="outline"
          className={`gap-1.5 ${formatAutomationOwnerTone(health)} ${
            compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
          }`}
        >
          <Activity size={compact ? 12 : 13} />
          <span className="whitespace-nowrap">
            {formatAutomationBadgeLabel(health, isLoading)}
          </span>
        </Badge>
      </div>
    </Link>
  );
}
