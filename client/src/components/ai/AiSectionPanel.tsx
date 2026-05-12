import type { ReactNode } from "react";

type AiSectionPanelProps = {
  title: ReactNode;
  description?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
  bodyClassName?: string;
};

export function AiSectionPanel({
  title,
  description,
  meta,
  actions,
  children,
  className = "rounded-xl border border-border/60 bg-background/40 p-4",
  bodyClassName = "mt-3",
}: AiSectionPanelProps) {
  const hasHeader = title || description || meta || actions;

  return (
    <div className={className}>
      {hasHeader ? (
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-sm font-medium text-foreground">{title}</p>
            {description ? (
              <p className="text-xs text-muted-foreground">{description}</p>
            ) : null}
            {meta ? (
              <div className="mt-1 text-xs text-muted-foreground">{meta}</div>
            ) : null}
          </div>
          {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
        </div>
      ) : null}
      {children ? (
        <div className={hasHeader ? bodyClassName : undefined}>{children}</div>
      ) : null}
    </div>
  );
}
