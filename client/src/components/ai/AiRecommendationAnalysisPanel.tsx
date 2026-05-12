import {
  AiExportPanel,
  type AiExportPanelAction,
} from "@/components/ai/AiExportPanel";

type AiRecommendationAnalysisSection = {
  testId: string;
  title: string;
  description: string;
  meta?: string;
  actions: readonly AiExportPanelAction[];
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
          <AiExportPanel
            key={section.testId}
            testId={section.testId}
            title={section.title}
            description={section.description}
            meta={section.meta}
            actions={section.actions}
            className={sectionClassName}
            titleClassName={titleClassName}
          />
        ))}
      </div>
    </div>
  );
}
