import type { ReactNode } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export type AiExportPanelAction =
  | {
      kind: "button";
      label: string;
      icon?: ReactNode;
      onClick: () => void;
      variant?: "default" | "outline" | "secondary" | "ghost" | "link";
    }
  | {
      kind: "link";
      label: string;
      icon?: ReactNode;
      href: string;
      variant?: "default" | "outline" | "secondary" | "ghost" | "link";
    };

type AiExportPanelProps = {
  testId: string;
  title: string;
  description: string;
  meta?: string;
  actions: readonly AiExportPanelAction[];
  children?: ReactNode;
  className?: string;
  titleClassName?: string;
};

function ExportPanelActionButton({
  action,
}: {
  action: AiExportPanelAction;
}) {
  if (action.kind === "link") {
    return (
      <Button asChild size="sm" variant={action.variant ?? "default"}>
        <Link href={action.href}>
          {action.icon}
          {action.label}
        </Link>
      </Button>
    );
  }

  return (
    <Button
      type="button"
      size="sm"
      variant={action.variant ?? "default"}
      onClick={action.onClick}
    >
      {action.icon}
      {action.label}
    </Button>
  );
}

export function AiExportPanel({
  testId,
  title,
  description,
  meta,
  actions,
  children,
  className = "rounded-xl border border-border/60 bg-background/35 p-4",
  titleClassName = "text-sm font-medium",
}: AiExportPanelProps) {
  return (
    <div className={className} data-testid={testId}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className={titleClassName}>{title}</p>
            <p className="text-xs leading-5 text-muted-foreground">
              {description}
            </p>
            {meta ? (
              <p className="text-xs text-muted-foreground">{meta}</p>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            {actions.map(action => (
              <ExportPanelActionButton
                key={`${testId}-${action.label}`}
                action={action}
              />
            ))}
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
