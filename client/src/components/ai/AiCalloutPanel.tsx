import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";

type AiCalloutPanelProps = {
  title: ReactNode;
  description?: ReactNode;
  badgeLabel?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  testId?: string;
  className?: string;
  bodyClassName?: string;
};

export function AiCalloutPanel({
  title,
  description,
  badgeLabel,
  actions,
  children,
  testId,
  className = "rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-muted-foreground",
  bodyClassName = "mt-2",
}: AiCalloutPanelProps) {
  return (
    <div className={className} data-testid={testId}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium text-foreground">{title}</p>
          {badgeLabel ? <Badge variant="outline">{badgeLabel}</Badge> : null}
        </div>
        {actions}
      </div>
      {description ? <p className="mt-1">{description}</p> : null}
      {children ? <div className={bodyClassName}>{children}</div> : null}
    </div>
  );
}
