import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";

type AiSummaryQueuePanelProps = {
  testId?: string;
  title: string;
  badgeLabel?: string;
  footer?: string;
  children: ReactNode;
  className?: string;
  titleClassName?: string;
};

export function AiSummaryQueuePanel({
  testId,
  title,
  badgeLabel,
  footer,
  children,
  className = "space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm",
  titleClassName = "font-medium text-foreground",
}: AiSummaryQueuePanelProps) {
  return (
    <div className={className} data-testid={testId}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={titleClassName}>{title}</p>
        {badgeLabel ? <Badge variant="secondary">{badgeLabel}</Badge> : null}
      </div>
      {children}
      {footer ? <p className="text-xs text-muted-foreground">{footer}</p> : null}
    </div>
  );
}
