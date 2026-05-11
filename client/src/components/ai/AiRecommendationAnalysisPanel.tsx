import { Link } from "wouter";
import { Button } from "@/components/ui/button";

type AiRecommendationAnalysisAction =
  | {
      kind: "button";
      label: string;
      onClick: () => void;
      variant?: "default" | "outline" | "secondary" | "ghost" | "link";
    }
  | {
      kind: "link";
      label: string;
      href: string;
      variant?: "default" | "outline" | "secondary" | "ghost" | "link";
    };

type AiRecommendationAnalysisSection = {
  testId: string;
  title: string;
  description: string;
  meta?: string;
  actions: readonly AiRecommendationAnalysisAction[];
};

type AiRecommendationAnalysisPanelProps = {
  testId: string;
  title: string;
  description: string;
  sections: readonly AiRecommendationAnalysisSection[];
  className?: string;
  sectionClassName?: string;
  titleClassName?: string;
};

function AnalysisActionButton({
  action,
}: {
  action: AiRecommendationAnalysisAction;
}) {
  if (action.kind === "link") {
    return (
      <Button asChild size="sm" variant={action.variant ?? "default"}>
        <Link href={action.href}>{action.label}</Link>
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
      {action.label}
    </Button>
  );
}

export function AiRecommendationAnalysisPanel({
  testId,
  title,
  description,
  sections,
  className = "rounded-xl border border-border/60 bg-background/35 p-4",
  sectionClassName = "flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border/50 bg-background/30 p-3",
  titleClassName = "text-sm font-medium",
}: AiRecommendationAnalysisPanelProps) {
  return (
    <div className={className} data-testid={testId}>
      <div className="space-y-4">
        <div className="space-y-1">
          <p className={titleClassName}>{title}</p>
          <p className="text-xs leading-5 text-muted-foreground">
            {description}
          </p>
        </div>
        {sections.map(section => (
          <div
            key={section.testId}
            className={sectionClassName}
            data-testid={section.testId}
          >
            <div className="space-y-1">
              <p className={titleClassName}>{section.title}</p>
              <p className="text-xs leading-5 text-muted-foreground">
                {section.description}
              </p>
              {section.meta ? (
                <p className="text-xs text-muted-foreground">{section.meta}</p>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              {section.actions.map(action => (
                <AnalysisActionButton
                  key={`${section.testId}-${action.label}`}
                  action={action}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
