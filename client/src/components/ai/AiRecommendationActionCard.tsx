import {
  BellRing,
  Bot,
  Brain,
  Files,
  GitBranchPlus,
  Clock3,
  ListChecks,
  MessageSquare,
  Star,
  type LucideIcon,
} from "lucide-react";
import type {
  AiPlaybookIconKey,
  AiPlaybookRecommendation,
} from "@/lib/aiActionRegistry";
import {
  getAiPlaybookActionButtonLabel,
  getAiPlaybookActionLaunchHint,
  getAiPlaybookActionModeBadgeLabel,
} from "@/lib/aiActionRegistry";
import {
  AI_PLAYBOOK_RECOMMENDATION_SNOOZE_PRESETS,
  type AiPlaybookRecommendationSnoozePreset,
} from "@/lib/aiRecommendationDismissals";
import {
  AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_REASONS,
  type AiPlaybookRecommendationFeedbackReason,
} from "@/lib/aiRecommendationFeedbacks";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

type RecommendationLaunchMode =
  | {
      type: "button";
      onOpenAction: (href: string) => void;
    }
  | {
      type: "link";
    };

type RecommendationFavoriteControl = {
  isFavorite: boolean;
  onToggleFavorite?: (actionId: string) => void;
};

type RecommendationSnoozeControl = {
  onSnooze?: (
    actionId: string,
    preset: AiPlaybookRecommendationSnoozePreset
  ) => void;
  presets?: readonly {
    id: AiPlaybookRecommendationSnoozePreset;
    label: string;
  }[];
};

type RecommendationFeedbackControl = {
  onFeedback?: (
    actionId: string,
    reason: AiPlaybookRecommendationFeedbackReason
  ) => void;
  reasons?: readonly {
    id: AiPlaybookRecommendationFeedbackReason;
    label: string;
  }[];
};

type AiRecommendationActionCardProps = {
  recommendation: AiPlaybookRecommendation;
  testIdPrefix: string;
  launchMode: RecommendationLaunchMode;
  buttonLabelMode?: "verb" | "verb-action";
  cardClassName?: string;
  iconClassName?: string;
  manualBadgeLabel?: string;
  routineLabels?: readonly string[];
  favoriteControl?: RecommendationFavoriteControl;
  snoozeControl?: RecommendationSnoozeControl;
  feedbackControl?: RecommendationFeedbackControl;
};

const ICONS = {
  review: Bot,
  planning: ListChecks,
  approval: BellRing,
  memory: Brain,
  file: Files,
  project: GitBranchPlus,
  alerts: BellRing,
  workflow: GitBranchPlus,
} satisfies Record<AiPlaybookIconKey, LucideIcon>;

function getRecommendationSourceLabels(
  recommendation: AiPlaybookRecommendation
) {
  return Array.from(
    new Set(
      recommendation.scoreBreakdown
        .map(item => item.sourceLabel ?? item.sourceId ?? "")
        .filter(Boolean)
    )
  );
}

function formatRecommendationSourceBadge(labels: readonly string[]) {
  const visibleLabels = labels.slice(0, 2);
  const hiddenCount = Math.max(0, labels.length - visibleLabels.length);
  return `来源：${visibleLabels.join(" + ")}${
    hiddenCount > 0 ? ` +${hiddenCount}` : ""
  }`;
}

export function AiRecommendationActionCard({
  recommendation,
  testIdPrefix,
  launchMode,
  buttonLabelMode = "verb",
  cardClassName = "rounded-xl border border-border/60 bg-background/35 p-4",
  iconClassName = "text-sky-500",
  manualBadgeLabel = "手动确认",
  routineLabels = [],
  favoriteControl,
  snoozeControl,
  feedbackControl,
}: AiRecommendationActionCardProps) {
  const { action } = recommendation;
  const Icon = ICONS[action.iconKey];
  const buttonLabel = getAiPlaybookActionButtonLabel(action);
  const launchHint = getAiPlaybookActionLaunchHint(action);
  const sourceLabels = getRecommendationSourceLabels(recommendation);
  const buttonText =
    buttonLabelMode === "verb-action"
      ? `${buttonLabel} ${action.label}`
      : buttonLabel;

  return (
    <article
      key={action.id}
      className={cardClassName}
      data-testid={`${testIdPrefix}-${action.id}`}
    >
      <div className="flex h-full flex-col gap-3">
        <div className="flex items-start gap-3">
          <div className="rounded-lg border border-border/60 bg-background/60 p-2">
            <Icon size={17} className={iconClassName} />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="text-sm font-semibold">{action.label}</h3>
            <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">
              {action.description}
            </p>
            {launchHint ? (
              <p className="text-xs leading-5 text-muted-foreground">
                {launchHint}
              </p>
            ) : null}
            <p className="text-xs leading-5 text-amber-600 dark:text-amber-300">
              推荐理由：{recommendation.reason}
            </p>
            {recommendation.details.length > 0 ? (
              <details
                className="rounded-lg border border-border/60 bg-background/45 px-3 py-2 text-xs text-muted-foreground"
                data-testid={`${testIdPrefix}-details-${action.id}`}
              >
                <summary className="cursor-pointer font-medium text-foreground">
                  为什么推荐
                </summary>
                <ul className="mt-2 list-disc space-y-1 pl-4">
                  {recommendation.details.map(detail => (
                    <li key={detail}>{detail}</li>
                  ))}
                </ul>
              </details>
            ) : null}
            {routineLabels.length > 0 ? (
              <p className="text-xs leading-5 text-muted-foreground">
                所属例程：{routineLabels.join("、")}
              </p>
            ) : null}
          </div>
          {favoriteControl?.onToggleFavorite ? (
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={() => favoriteControl.onToggleFavorite?.(action.id)}
              aria-label={
                favoriteControl.isFavorite
                  ? `取消收藏 ${action.label}`
                  : `收藏 ${action.label}`
              }
            >
              <Star
                className={
                  favoriteControl.isFavorite
                    ? "fill-amber-400 text-amber-500"
                    : "text-muted-foreground"
                }
              />
            </Button>
          ) : null}
          {snoozeControl?.onSnooze ? (
            <div className="flex flex-wrap justify-end gap-1">
              {(
                snoozeControl.presets ??
                AI_PLAYBOOK_RECOMMENDATION_SNOOZE_PRESETS
              ).map(preset => (
                <Button
                  key={preset.id}
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1 px-2 text-xs text-muted-foreground"
                  onClick={() => snoozeControl.onSnooze?.(action.id, preset.id)}
                  aria-label={`${preset.label} ${action.label}`}
                >
                  <Clock3 size={14} />
                  {preset.label}
                </Button>
              ))}
            </div>
          ) : null}
        </div>

        {feedbackControl?.onFeedback ? (
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 text-xs text-muted-foreground">反馈</span>
            {(
              feedbackControl.reasons ??
              AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_REASONS
            ).map(reason => (
              <Button
                key={reason.id}
                size="sm"
                variant="outline"
                className="h-7 gap-1 px-2 text-xs text-muted-foreground"
                onClick={() =>
                  feedbackControl.onFeedback?.(action.id, reason.id)
                }
                aria-label={`${reason.label} ${action.label}`}
              >
                <MessageSquare size={14} />
                {reason.label}
              </Button>
            ))}
          </div>
        ) : null}

        <div className="mt-auto flex flex-wrap items-center gap-2">
          <Badge variant="secondary">推荐分 {recommendation.score}</Badge>
          {sourceLabels.length > 0 ? (
            <Badge variant="outline">
              {formatRecommendationSourceBadge(sourceLabels)}
            </Badge>
          ) : null}
          <Badge variant={action.autoRun ? "secondary" : "outline"}>
            {getAiPlaybookActionModeBadgeLabel(action, {
              manualLabel: manualBadgeLabel,
            })}
          </Badge>
          {action.producesDraft ? (
            <Badge variant="outline">生成草稿</Badge>
          ) : null}
          {action.requiresFile ? (
            <Badge variant="outline">
              {action.fallback ? "需要文件" : "最新文件"}
            </Badge>
          ) : null}
          {favoriteControl?.isFavorite ? (
            <Badge variant="outline">常用</Badge>
          ) : null}
        </div>

        {launchMode.type === "link" ? (
          <Button
            asChild
            size="sm"
            variant={action.fallback ? "outline" : "default"}
            className="mt-auto"
          >
            <Link href={action.href}>{buttonText}</Link>
          </Button>
        ) : (
          <Button
            size="sm"
            variant={action.fallback ? "outline" : "default"}
            onClick={() => launchMode.onOpenAction(action.href)}
            aria-label={`${buttonLabel} ${action.label}`}
          >
            {buttonText}
          </Button>
        )}
      </div>
    </article>
  );
}
