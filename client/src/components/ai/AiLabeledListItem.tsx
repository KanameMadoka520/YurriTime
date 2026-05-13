import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";

type AiLabeledListItemProps = {
  badgeLabel?: ReactNode;
  text: ReactNode;
  className?: string;
};

export function AiLabeledListItem({
  badgeLabel,
  text,
  className = "rounded-lg border border-border/60 bg-background/40 px-3 py-2",
}: AiLabeledListItemProps) {
  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-2">
        {badgeLabel ? <Badge variant="outline">{badgeLabel}</Badge> : null}
        <p className="text-xs text-muted-foreground">{text}</p>
      </div>
    </div>
  );
}
