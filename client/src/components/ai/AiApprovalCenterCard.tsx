import type { AiRunRecord, LearningCenterState } from "@shared/ai";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AiEmptyStatePanel } from "@/components/ai/AiEmptyStatePanel";
import { AiSectionPanel } from "@/components/ai/AiSectionPanel";
import { buildAiApprovalState } from "@/lib/aiApprovals";
import { formatFeatureLabel, formatRunTime } from "@/lib/aiDisplay";
import { trpc } from "@/lib/trpc";
import { BellRing, Bot, ExternalLink } from "lucide-react";
import { Link } from "wouter";

type AiApprovalCenterCardProps = {
  runs: AiRunRecord[];
  notificationPermission: NotificationPermission | "unsupported";
  onRequestNotifications: () => void;
};

export function AiApprovalCenterCard({
  runs,
  notificationPermission,
  onRequestNotifications,
}: AiApprovalCenterCardProps) {
  const state = buildAiApprovalState(runs);
  const learningCenterQuery = trpc.ai.getLearningCenter.useQuery(undefined, {
    refetchOnWindowFocus: false,
  });
  const learningState = learningCenterQuery.data ?? null;
  const primaryPendingRun = state.recentPendingPreviewRuns[0] ?? null;
  const pendingLearningGovernanceActions =
    learningState?.governanceActions.filter(action => action.status === "pending") ??
    [];
  const learningGovernanceTypeCounts = pendingLearningGovernanceActions.reduce(
    (map, action) => {
      map.set(action.type, (map.get(action.type) ?? 0) + 1);
      return map;
    },
    new Map<string, number>()
  );
  const primaryGovernanceHref = "/ai?section=ai-approval-inbox";

  function renderGovernanceSummaryLine(
    action: LearningCenterState["governanceActions"][number]
  ) {
    switch (action.resourceType) {
      case "draft":
        return "学习计划草稿待审批";
      case "risk":
        return "风险复核待处理";
      case "memory":
        return "记忆资产复核待处理";
      case "automation":
        return "自动化推荐待处理";
      default:
        return "治理动作待处理";
    }
  }

  return (
    <Card className="glass-card border-0">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <BellRing size={18} className="text-sky-500" />
            AI 审批中心
          </CardTitle>
          {notificationPermission !== "unsupported" &&
          notificationPermission !== "granted" ? (
            <Button
              size="sm"
              variant="outline"
              onClick={onRequestNotifications}
            >
              启用浏览器提醒
            </Button>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-4 pb-5">
        <div className="grid gap-3 md:grid-cols-2">
          <AiSectionPanel
            title={
              <span className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                待审批草稿
              </span>
            }
            className="rounded-xl border border-border/60 bg-background/40 p-4"
          >
            <p className="mt-2 text-2xl font-semibold">
              {state.summary.pendingPreviewCount}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {state.summary.stalePreviewCount > 0
                ? `${state.summary.stalePreviewCount} 条已积压超过 12 小时`
                : "当前没有长时间积压的草稿"}
            </p>
          </AiSectionPanel>
          <AiSectionPanel
            title={
              <span className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                学习治理动作
              </span>
            }
            className="rounded-xl border border-border/60 bg-background/40 p-4"
          >
            <p className="mt-2 text-2xl font-semibold">
              {pendingLearningGovernanceActions.length}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {pendingLearningGovernanceActions.length === 0 ? (
                <span className="text-sm text-muted-foreground">
                  当前没有待处理的学习治理动作
                </span>
              ) : (
                Array.from(learningGovernanceTypeCounts.entries()).map(
                  ([type, count]) => (
                    <Badge key={type} variant="outline">
                      {type} {count}
                    </Badge>
                  )
                )
              )}
            </div>
          </AiSectionPanel>
        </div>

        {pendingLearningGovernanceActions.length > 0 ? (
          <div className="space-y-3">
            {pendingLearningGovernanceActions.slice(0, 4).map(action => (
              <AiSectionPanel
                key={action.id}
                title={
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <span>{action.title}</span>
                    <Badge variant="outline">{action.type}</Badge>
                  </span>
                }
                description={renderGovernanceSummaryLine(action)}
                actions={
                  <Button asChild size="sm">
                    <Link href={primaryGovernanceHref}>
                      <ExternalLink />
                      打开治理
                    </Link>
                  </Button>
                }
                className="rounded-xl border border-border/60 bg-background/40 p-4"
              >
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {action.summary}
                </p>
              </AiSectionPanel>
            ))}
          </div>
        ) : null}

        {state.recentPendingPreviewRuns.length === 0 &&
        pendingLearningGovernanceActions.length === 0 ? (
          <AiEmptyStatePanel>
            当前没有待审批 AI
            草稿，也没有学习治理动作。自动化或文件工作流生成新草稿后，会在这里集中出现。
          </AiEmptyStatePanel>
        ) : (
          <div className="space-y-3">
            {state.recentPendingPreviewRuns.slice(0, 4).map(run => (
              <AiSectionPanel
                key={run.id}
                title={
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <span>{formatFeatureLabel(run.feature)}</span>
                    <Badge variant="outline">{run.operations.length} 条操作</Badge>
                  </span>
                }
                description={`最近更新于 ${formatRunTime(run.updatedAt)}`}
                actions={
                  <Button asChild size="sm">
                    <Link href={`/ai?runId=${encodeURIComponent(run.id)}`}>
                      <ExternalLink />
                      打开审批
                    </Link>
                  </Button>
                }
                className="rounded-xl border border-border/60 bg-background/40 p-4"
              >
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {run.summary || "草稿已就绪，等待确认。"}
                </p>
              </AiSectionPanel>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link
              href={
                primaryPendingRun
                  ? `/ai?runId=${encodeURIComponent(primaryPendingRun.id)}`
                  : pendingLearningGovernanceActions.length > 0
                    ? primaryGovernanceHref
                    : "/ai"
              }
            >
              <Bot />
              前往 AI 工作台
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
