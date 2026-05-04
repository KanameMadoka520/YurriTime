import {
  BellRing,
  Bot,
  Brain,
  Files,
  GitBranchPlus,
  ListChecks,
  Star,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import type {
  AiPlaybookAction,
  AiPlaybookIconKey,
} from "@/lib/aiActionRegistry";
import {
  getAiPlaybookActionButtonLabel,
  getAiPlaybookActionLaunchHint,
  getAiPlaybookActionModeBadgeLabel,
} from "@/lib/aiActionRegistry";
import {
  buildDashboardAiFavoritesAiHref,
  formatDashboardAiFavoritesCsv,
  formatDashboardAiFavoritesMarkdown,
} from "@/lib/dashboardAiExports";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "wouter";

type DashboardAiFavoritesCardProps = {
  actions: AiPlaybookAction[];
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

function downloadTextFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

async function copyTextToClipboard(value: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }
  throw new Error("Clipboard API unavailable");
}

export function DashboardAiFavoritesCard({
  actions,
}: DashboardAiFavoritesCardProps) {
  const favoritesMarkdown = formatDashboardAiFavoritesMarkdown({ actions });
  const favoritesCsv = formatDashboardAiFavoritesCsv({ actions });
  const favoritesAiHref = buildDashboardAiFavoritesAiHref({ actions });

  const handleCopyFavorites = async () => {
    try {
      await copyTextToClipboard(favoritesMarkdown);
      toast.success("已复制 Dashboard AI 常用动作摘要");
    } catch {
      toast.error("复制 Dashboard AI 常用动作摘要失败");
    }
  };

  const handleDownloadFavoritesMarkdown = () => {
    try {
      downloadTextFile(
        "yurritime-dashboard-ai-favorites.md",
        favoritesMarkdown,
        "text/markdown;charset=utf-8"
      );
      toast.success("已导出 Dashboard AI 常用动作 Markdown");
    } catch {
      toast.error("导出 Dashboard AI 常用动作 Markdown 失败");
    }
  };

  const handleDownloadFavoritesCsv = () => {
    try {
      downloadTextFile(
        "yurritime-dashboard-ai-favorites.csv",
        favoritesCsv,
        "text/csv;charset=utf-8"
      );
      toast.success("已导出 Dashboard AI 常用动作 CSV");
    } catch {
      toast.error("导出 Dashboard AI 常用动作 CSV 失败");
    }
  };

  return (
    <Card className="glass-card border-0" data-testid="dashboard-ai-favorites">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Star size={18} className="fill-amber-400 text-amber-500" />
              AI 常用动作
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              首页直接启动你收藏的 AI 复盘、规划、文件智能和审批入口。
            </p>
          </div>
          {actions.length > 0 ? (
            <Badge variant="outline">{actions.length} 个收藏</Badge>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-4 pb-5">
        {actions.length > 0 ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {actions.map(action => {
              const Icon = ICONS[action.iconKey];
              const buttonLabel = getAiPlaybookActionButtonLabel(action);
              const launchHint = getAiPlaybookActionLaunchHint(action);

              return (
                <article
                  key={action.id}
                  className="rounded-xl border border-border/60 bg-background/40 p-4"
                  data-testid={`dashboard-ai-favorite-${action.id}`}
                >
                  <div className="flex h-full flex-col gap-3">
                    <div className="flex items-start gap-3">
                      <div className="rounded-lg border border-border/60 bg-background/60 p-2">
                        <Icon size={17} className="text-sky-500" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="text-sm font-semibold">
                          {action.label}
                        </h3>
                        <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">
                          {action.description}
                        </p>
                        {launchHint ? (
                          <p className="text-xs leading-5 text-muted-foreground">
                            {launchHint}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Badge variant={action.autoRun ? "secondary" : "outline"}>
                        {getAiPlaybookActionModeBadgeLabel(action, {
                          manualLabel: "手动打开",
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
                    </div>

                    <Button
                      asChild
                      size="sm"
                      variant={action.fallback ? "outline" : "default"}
                      className="mt-auto"
                    >
                      <Link href={action.href}>
                        {buttonLabel} {action.label}
                      </Link>
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border/70 bg-background/35 p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-medium">还没有收藏 AI 动作</p>
                <p className="text-sm text-muted-foreground">
                  到智能行动中心给常用动作点星标后，它们会出现在首页。
                </p>
              </div>
              <Button asChild size="sm" variant="outline">
                <Link href="/ai">
                  去收藏动作
                  <Bot size={14} />
                </Link>
              </Button>
            </div>
          </div>
        )}

        {actions.length > 0 ? (
          <div
            className="rounded-xl border border-border/60 bg-background/35 p-4"
            data-testid="dashboard-ai-favorites-export"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-sm font-medium">常用动作导出</p>
                <p className="text-xs leading-5 text-muted-foreground">
                  把首页收藏的 AI 入口导出成 Markdown/CSV，或交给 AI
                  判断哪些入口应该继续置顶、取消收藏或改成例程。
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleCopyFavorites}
                >
                  复制收藏摘要
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleDownloadFavoritesMarkdown}
                >
                  下载收藏 Markdown
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleDownloadFavoritesCsv}
                >
                  导出收藏 CSV
                </Button>
                <Button asChild size="sm">
                  <Link href={favoritesAiHref}>AI 优化收藏</Link>
                </Button>
              </div>
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline">
            <Link href="/ai">打开智能行动中心</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
