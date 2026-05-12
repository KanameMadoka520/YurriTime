import type { ReactNode } from "react";

type AiEmptyStatePanelProps = {
  children: ReactNode;
  className?: string;
};

export function AiEmptyStatePanel({
  children,
  className = "rounded-xl border border-dashed border-border/60 bg-background/30 px-4 py-8 text-sm text-muted-foreground",
}: AiEmptyStatePanelProps) {
  return <div className={className}>{children}</div>;
}
