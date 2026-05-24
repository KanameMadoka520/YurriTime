/**
 * Time cluster shell — Pomodoro / Schedule / Sleep
 *
 * Source: .planning/phases/01-frontend-experience-rebuild-docker-runtime/01-UI-SPEC.md §6.6
 *
 * Existing standalone routes (/pomodoro, /schedule, /sleep) all mount this shell
 * so navigation between the three reads as one cohesive surface. The active tab is
 * derived from the URL; clicking a tab pushes the matching legacy URL to keep
 * existing deep links and tests untouched.
 */
import { useLocation, Link } from "wouter";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { lazy, Suspense, type ReactNode } from "react";

const Pomodoro = lazy(() => import("./Pomodoro"));
const Schedule = lazy(() => import("./Schedule"));
const SleepHealth = lazy(() => import("./SleepHealth"));

type TimeTab = "pomodoro" | "schedule" | "sleep";

const TAB_PATH: Record<TimeTab, string> = {
  pomodoro: "/pomodoro",
  schedule: "/schedule",
  sleep: "/sleep",
};

const TAB_LABEL: Record<TimeTab, string> = {
  pomodoro: "番茄钟",
  schedule: "日程",
  sleep: "睡眠",
};

function resolveTab(pathname: string): TimeTab {
  if (pathname.startsWith("/schedule")) return "schedule";
  if (pathname.startsWith("/sleep")) return "sleep";
  return "pomodoro";
}

function TabLoadingFallback() {
  return (
    <div className="px-6 py-10 text-sm text-muted-foreground">页面加载中...</div>
  );
}

interface TimeShellProps {
  /** Optional override; primarily for tests. Defaults to URL-derived tab. */
  defaultTab?: TimeTab;
}

export default function TimeShell({ defaultTab }: TimeShellProps) {
  const [location] = useLocation();
  const activeTab = defaultTab ?? resolveTab(location.split("?")[0] ?? "/");

  let child: ReactNode;
  if (activeTab === "schedule") child = <Schedule />;
  else if (activeTab === "sleep") child = <SleepHealth />;
  else child = <Pomodoro />;

  return (
    <div className="min-h-full">
      <div className="border-b border-border bg-background sticky top-0 z-10">
        <div className="mx-auto max-w-[1280px] px-4 lg:px-6 pt-4">
          <Tabs value={activeTab}>
            <TabsList className="bg-transparent p-0 h-auto gap-1">
              {(Object.keys(TAB_PATH) as TimeTab[]).map(tab => (
                <Link key={tab} href={TAB_PATH[tab]}>
                  <TabsTrigger
                    value={tab}
                    asChild
                    className="data-[state=active]:bg-accent data-[state=active]:text-foreground rounded-md px-4 py-1.5 text-sm font-medium"
                  >
                    <span>{TAB_LABEL[tab]}</span>
                  </TabsTrigger>
                </Link>
              ))}
            </TabsList>
          </Tabs>
        </div>
      </div>

      <Suspense fallback={<TabLoadingFallback />}>{child}</Suspense>
    </div>
  );
}
