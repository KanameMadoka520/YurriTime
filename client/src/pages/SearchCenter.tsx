import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { useNotificationCenter } from "@/hooks/useNotificationCenter";
import { buildFileManagerHref } from "@/lib/filesRoute";
import { trpc } from "@/lib/trpc";
import {
  buildAiPlaybookActions,
  pickLatestAiActionFile,
  pickNextPendingAiActionRun,
} from "@/lib/aiActionRegistry";
import { buildGlobalSearchSections } from "@/lib/globalSearch";
import {
  AI_PLAYBOOK_ROUTINES_KEY,
  listEnabledAiPlaybookRoutines,
  parseAiPlaybookRoutines,
} from "@/lib/aiPlaybookRoutines";
import { buildCustomRecordsHref } from "@/lib/recordsRoute";
import { parseSearchCenterRoute } from "@/lib/searchRoute";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import { useLocation, useSearch } from "wouter";

export default function SearchCenter() {
  const { loading } = useAuth({ redirectOnUnauthenticated: true });
  const [, setLocation] = useLocation();
  const routeSearch = useSearch();
  const routeIntent = useMemo(
    () => parseSearchCenterRoute(routeSearch),
    [routeSearch]
  );
  const queryOptions = {
    retry: false,
    refetchOnWindowFocus: false,
  } as const;

  const [query, setQuery] = useState(routeIntent.query);
  const deferredQuery = useDeferredValue(query);
  const { items: notificationItems } = useNotificationCenter({
    enabled: !loading,
  });

  const runs = trpc.ai.listRuns.useQuery(undefined, queryOptions).data ?? [];
  const customRecords =
    trpc.customRecord.list.useQuery(undefined, queryOptions).data ?? [];
  const files = trpc.file.list.useQuery(undefined, queryOptions).data ?? [];
  const problems =
    trpc.problem.list.useQuery(undefined, queryOptions).data ?? [];
  const contests =
    trpc.contest.list.useQuery(undefined, queryOptions).data ?? [];
  const pomodoros =
    trpc.pomodoro.list.useQuery(undefined, queryOptions).data ?? [];
  const sleepRecords =
    trpc.sleep.list.useQuery(undefined, queryOptions).data ?? [];
  const scheduleBlocks =
    trpc.schedule.list.useQuery(undefined, queryOptions).data ?? [];
  const aiPlaybookRoutinesRaw =
    trpc.settings.get.useQuery({ key: AI_PLAYBOOK_ROUTINES_KEY }, queryOptions)
      .data ?? null;
  const latestAiActionFile = useMemo(
    () => pickLatestAiActionFile(files),
    [files]
  );
  const firstPendingRun = useMemo(
    () => pickNextPendingAiActionRun(runs),
    [runs]
  );
  const aiPlaybookActions = useMemo(
    () =>
      buildAiPlaybookActions({
        latestFile: latestAiActionFile,
        firstPendingRun,
      }),
    [firstPendingRun, latestAiActionFile]
  );
  const aiRoutines = useMemo(
    () =>
      listEnabledAiPlaybookRoutines(
        parseAiPlaybookRoutines(aiPlaybookRoutinesRaw),
        aiPlaybookActions
      ),
    [aiPlaybookActions, aiPlaybookRoutinesRaw]
  );

  useEffect(() => {
    setQuery(routeIntent.query);
  }, [routeIntent.query]);

  const sections = useMemo(
    () =>
      buildGlobalSearchSections({
        query: deferredQuery,
        runs,
        customRecords,
        files,
        problems,
        contests,
        pomodoros,
        sleepRecords,
        scheduleBlocks,
        notifications: notificationItems,
        aiActions: aiPlaybookActions.filter(
          action => action.showInCommandPalette
        ),
        aiRoutines,
      }),
    [
      aiPlaybookActions,
      aiRoutines,
      contests,
      customRecords,
      deferredQuery,
      files,
      notificationItems,
      pomodoros,
      problems,
      runs,
      scheduleBlocks,
      sleepRecords,
    ]
  );

  const totalCount = sections.reduce(
    (sum, section) => sum + section.items.length,
    0
  );

  if (loading) {
    return (
      <div className="px-6 py-10 text-sm text-muted-foreground">
        页面加载中...
      </div>
    );
  }

  return (
    <div className="pb-24 lg:pb-8">
      <div className="relative overflow-hidden glow-indigo">
        <div className="relative px-6 lg:px-8 pt-8 pb-6">
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight flex items-center gap-2">
            <Search className="text-sky-500" size={24} />
            搜索中心
          </h1>
          <p className="text-muted-foreground mt-1 text-sm lg:text-base max-w-2xl">
            统一搜索页面、自定义记录、文件、AI runs 和算法记录。也可以搜索
            “缺验证”“缺产物”快速找到需要补强的 AI 计划证据。支持 `Ctrl/Cmd + K`
            快速打开。
          </p>
        </div>
      </div>

      <div className="px-4 lg:px-8 space-y-6">
        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">检索输入</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pb-5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="搜索页面、记录标题、文件名、AI 总结、题目标签、缺验证、缺产物..."
                className="pl-10"
                autoFocus
              />
            </div>
            <p className="text-xs text-muted-foreground">
              当前共 {totalCount} 条结果
              {deferredQuery.trim()
                ? `，关键词：${deferredQuery.trim()}`
                : "，未输入时展示最近内容"}
            </p>
          </CardContent>
        </Card>

        {sections.length === 0 ? (
          <Card className="glass-card border-0">
            <CardContent className="py-10 text-sm text-muted-foreground">
              没有匹配结果。可以换个关键词，或者先去创建新记录/上传文件。
            </CardContent>
          </Card>
        ) : (
          sections.map(section => (
            <Card key={section.key} className="glass-card border-0">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">
                  {section.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 pb-5">
                {section.items.map(item => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-border/60 bg-background/40 p-4 transition-colors hover:bg-accent/40"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setLocation(item.href)}
                        className="min-w-0 flex-1 space-y-1 text-left"
                      >
                        <p className="text-sm font-medium">{item.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.subtitle}
                        </p>
                      </button>
                      <div className="flex flex-wrap items-center gap-2">
                        {item.actions?.map(action => (
                          <Button
                            key={`${item.id}:${action.label}`}
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => setLocation(action.href)}
                          >
                            {action.label}
                          </Button>
                        ))}
                        <span className="rounded-full bg-muted px-2 py-1 text-[11px] text-muted-foreground">
                          {item.badge}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))
        )}

        <Card className="glass-card border-0">
          <CardContent className="flex flex-wrap gap-2 py-4">
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setLocation(
                  buildCustomRecordsHref({
                    createNew: true,
                  })
                )
              }
            >
              新建记录
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setLocation(buildFileManagerHref())}
            >
              管理文件
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setLocation("/ai")}
            >
              打开 AI Agent
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
