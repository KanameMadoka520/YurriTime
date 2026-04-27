import type { AiRunRecord } from "@shared/ai";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buildAiApprovalState } from "@/lib/aiApprovals";
import { formatFeatureLabel, formatRunTime } from "@/lib/aiDisplay";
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
  const primaryPendingRun = state.recentPendingPreviewRuns[0] ?? null;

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
          <div className="rounded-xl border border-border/60 bg-background/40 p-4">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
              待审批草稿
            </p>
            <p className="mt-2 text-2xl font-semibold">
              {state.summary.pendingPreviewCount}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {state.summary.stalePreviewCount > 0
                ? `${state.summary.stalePreviewCount} 条已积压超过 12 小时`
                : "当前没有长时间积压的草稿"}
            </p>
          </div>
          <div className="rounded-xl border border-border/60 bg-background/40 p-4">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
              审批分布
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {state.featureBreakdown.length === 0 ? (
                <span className="text-sm text-muted-foreground">
                  当前没有待审批项
                </span>
              ) : (
                state.featureBreakdown.map(item => (
                  <Badge key={item.feature} variant="outline">
                    {item.label} {item.count}
                  </Badge>
                ))
              )}
            </div>
          </div>
        </div>

        {state.recentPendingPreviewRuns.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/60 bg-background/30 px-4 py-8 text-sm text-muted-foreground">
            当前没有待审批 AI
            草稿。自动化或文件工作流生成新草稿后，会在这里集中出现。
          </div>
        ) : (
          <div className="space-y-3">
            {state.recentPendingPreviewRuns.slice(0, 4).map(run => (
              <div
                key={run.id}
                className="rounded-xl border border-border/60 bg-background/40 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium">
                        {formatFeatureLabel(run.feature)}
                      </p>
                      <Badge variant="outline">
                        {run.operations.length} 条操作
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      最近更新于 {formatRunTime(run.updatedAt)}
                    </p>
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {run.summary || "草稿已就绪，等待确认。"}
                    </p>
                  </div>

                  <Button asChild size="sm">
                    <Link href={`/ai?runId=${encodeURIComponent(run.id)}`}>
                      <ExternalLink />
                      打开审批
                    </Link>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link
              href={
                primaryPendingRun
                  ? `/ai?runId=${encodeURIComponent(primaryPendingRun.id)}`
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
