/**
 * AppLayout: Spatial Interface layout
 * Desktop: Left sidebar nav + main content area
 * Mobile: Bottom tab nav + top header
 */
import { useLocation, Link } from "wouter";
import { useTheme } from "@/contexts/ThemeContext";
import { useAuth } from "@/_core/hooks/useAuth";
import { AutomationHealthBadge } from "@/components/ai/AutomationHealthBadge";
import { trpc } from "@/lib/trpc";
import { buildAiApprovalState } from "@/lib/aiApprovals";
import { useNotificationCenterBrowserNotifications } from "@/hooks/useNotificationCenterBrowserNotifications";
import { useNotificationCenter } from "@/hooks/useNotificationCenter";
import { usePwaInstallPrompt } from "@/hooks/usePwaInstallPrompt";
import GlobalCommandPalette from "@/components/GlobalCommandPalette";
import {
  Activity,
  LayoutDashboard,
  Search,
  Code2,
  Calendar,
  Timer,
  Bot,
  TrendingUp,
  Moon,
  Sun,
  BedDouble,
  ShieldCheck,
  FileText,
  Files,
  BellRing,
  Download,
  GitBranchPlus,
  Menu,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface NavItem {
  path: string;
  label: string;
  icon: ReactNode;
  color: string;
}

const navItems: NavItem[] = [
  {
    path: "/",
    label: "仪表盘",
    icon: <LayoutDashboard size={20} />,
    color: "text-indigo-500",
  },
  {
    path: "/search",
    label: "搜索中心",
    icon: <Search size={20} />,
    color: "text-sky-500",
  },
  {
    path: "/algorithm",
    label: "算法训练",
    icon: <Code2 size={20} />,
    color: "text-blue-500",
  },
  {
    path: "/schedule",
    label: "日程管理",
    icon: <Calendar size={20} />,
    color: "text-amber-500",
  },
  {
    path: "/pomodoro",
    label: "番茄钟",
    icon: <Timer size={20} />,
    color: "text-rose-500",
  },
  {
    path: "/sleep",
    label: "睡眠健康",
    icon: <BedDouble size={20} />,
    color: "text-emerald-500",
  },
  {
    path: "/records",
    label: "自定义记录",
    icon: <FileText size={20} />,
    color: "text-cyan-500",
  },
  {
    path: "/projects",
    label: "项目目标",
    icon: <GitBranchPlus size={20} />,
    color: "text-emerald-500",
  },
  {
    path: "/ai",
    label: "AI Agent",
    icon: <Bot size={20} />,
    color: "text-sky-500",
  },
  {
    path: "/operations",
    label: "运行健康",
    icon: <Activity size={20} />,
    color: "text-amber-500",
  },
  {
    path: "/notifications",
    label: "通知中心",
    icon: <BellRing size={20} />,
    color: "text-amber-500",
  },
  {
    path: "/review",
    label: "统计复盘",
    icon: <TrendingUp size={20} />,
    color: "text-indigo-500",
  },
  {
    path: "/data",
    label: "数据安全",
    icon: <ShieldCheck size={20} />,
    color: "text-amber-600",
  },
  {
    path: "/files",
    label: "文件管理",
    icon: <Files size={20} />,
    color: "text-violet-500",
  },
];

export default function AppLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const locationPath = location.split("?")[0] || "/";
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const {
    items: notificationItems,
    unreadCount: notificationUnreadCount,
    isReady: notificationCenterReady,
  } = useNotificationCenter({
    enabled: Boolean(user) && locationPath !== "/login",
  });
  const aiRuns =
    trpc.ai.listRuns.useQuery(undefined, {
      enabled: Boolean(user) && locationPath !== "/login",
      retry: false,
      refetchOnWindowFocus: true,
      refetchInterval: 60_000,
  }).data ?? [];
  const systemHealthQuery = trpc.system.health.useQuery(undefined, {
    enabled: Boolean(user) && locationPath !== "/login",
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: 60_000,
  });
  const automationSystemHealth = systemHealthQuery.data?.automation ?? null;
  const aiApprovalState = useMemo(() => buildAiApprovalState(aiRuns), [aiRuns]);
  const aiPendingCount = aiApprovalState.summary.pendingPreviewCount;
  useNotificationCenterBrowserNotifications({
    items: notificationItems,
    unreadCount: notificationUnreadCount,
    enabled: Boolean(user) && locationPath !== "/login",
    ready: notificationCenterReady,
  });
  const pwaInstall = usePwaInstallPrompt();

  const currentNav =
    locationPath === "/login"
      ? { label: "登录" }
      : navItems.find(n => n.path === locationPath) || navItems[0];

  const mobileTabItems = navItems.filter(
    item =>
      ![
        "/files",
        "/data",
        "/review",
        "/projects",
        "/ai",
        "/operations",
        "/notifications",
        "/search",
      ].includes(item.path)
  );

  useEffect(() => {
    if (locationPath === "/login") return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      if (event.key.toLocaleLowerCase() !== "k") return;
      event.preventDefault();
      setMobileMenuOpen(false);
      setCommandPaletteOpen(true);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [locationPath]);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-background">
      <GlobalCommandPalette
        open={commandPaletteOpen}
        onOpenChange={setCommandPaletteOpen}
      />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-[240px] shrink-0 border-r border-border bg-sidebar h-screen sticky top-0">
        {/* Logo */}
        <div className="px-5 py-6 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
            <Timer size={18} className="text-primary-foreground" />
          </div>
          <div className="min-w-0 flex items-center gap-2">
            <span className="font-semibold text-lg tracking-tight text-foreground truncate">
              YurriTime
            </span>
            {user ? (
              <AutomationHealthBadge
                compact
                health={automationSystemHealth}
                isLoading={systemHealthQuery.isPending}
                href="/operations"
              />
            ) : null}
          </div>
        </div>

        {/* Nav Items */}
        <nav className="flex-1 px-3 py-2 space-y-1">
          {navItems.map(item => {
            const isActive = locationPath === item.path;
            return (
              <Link key={item.path} href={item.path}>
                <div
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/50"
                  }`}
                >
                  <span className={isActive ? item.color : ""}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                  {item.path === "/ai" && aiPendingCount > 0 ? (
                    <span className="ml-auto inline-flex min-w-6 items-center justify-center rounded-full bg-sky-500/15 px-2 py-0.5 text-xs font-semibold text-sky-600 dark:text-sky-300">
                      {aiPendingCount > 99 ? "99+" : aiPendingCount}
                    </span>
                  ) : null}
                  {item.path === "/notifications" &&
                  notificationUnreadCount > 0 ? (
                    <span className="ml-auto inline-flex min-w-6 items-center justify-center rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                      {notificationUnreadCount > 99
                        ? "99+"
                        : notificationUnreadCount}
                    </span>
                  ) : null}
                  {isActive && (
                    <motion.div
                      layoutId="sidebar-indicator"
                      className={
                        item.path === "/ai" && aiPendingCount > 0
                          ? "w-1.5 h-1.5 rounded-full bg-primary"
                          : "ml-auto w-1.5 h-1.5 rounded-full bg-primary"
                      }
                    />
                  )}
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Theme Toggle */}
        <div className="space-y-1 px-3 py-4 border-t border-border">
          {pwaInstall.canInstall ? (
            <button
              type="button"
              onClick={() => void pwaInstall.install()}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/50 hover:text-foreground"
            >
              <Download size={18} className="text-teal-600" />
              <span>安装本地应用</span>
            </button>
          ) : pwaInstall.isInstalled ? (
            <div className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted-foreground">
              <Download size={18} className="text-teal-600" />
              <span>已安装应用模式</span>
            </div>
          ) : null}
          <button
            onClick={toggleTheme}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/50 transition-colors w-full"
          >
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            <span>{theme === "dark" ? "浅色模式" : "深色模式"}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-50 flex items-center justify-between px-4 py-3 border-b border-border bg-background/80 backdrop-blur-xl">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-md bg-primary flex items-center justify-center">
            <Timer size={14} className="text-primary-foreground" />
          </div>
          <div className="min-w-0 flex items-center gap-2">
            <span className="font-semibold text-base truncate">
              {currentNav.label}
            </span>
            {user ? (
              <AutomationHealthBadge
                compact
                health={automationSystemHealth}
                isLoading={systemHealthQuery.isPending}
                href="/operations"
              />
            ) : null}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {pwaInstall.canInstall ? (
            <button
              type="button"
              aria-label="安装本地应用"
              title="安装本地应用"
              onClick={() => void pwaInstall.install()}
              className="p-2 rounded-lg hover:bg-accent transition-colors"
            >
              <Download size={18} className="text-teal-600" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            className="p-2 rounded-lg hover:bg-accent transition-colors"
          >
            <Search size={18} className="text-sky-500" />
          </button>
          {notificationUnreadCount > 0 ? (
            <Link href="/notifications">
              <div className="relative p-2 rounded-lg hover:bg-accent transition-colors">
                <BellRing size={18} className="text-sky-500" />
                <span className="absolute -right-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-sky-500 px-1 text-[10px] font-semibold text-white">
                  {notificationUnreadCount > 9 ? "9+" : notificationUnreadCount}
                </span>
              </div>
            </Link>
          ) : null}
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg hover:bg-accent transition-colors"
          >
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-lg hover:bg-accent transition-colors"
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="lg:hidden fixed inset-x-0 top-[53px] z-40 bg-background/95 backdrop-blur-xl border-b border-border shadow-lg"
          >
            <nav className="p-3 space-y-1">
              {pwaInstall.canInstall ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void pwaInstall.install();
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-sm font-medium text-muted-foreground"
                >
                  <Download size={20} className="text-teal-600" />
                  <span>安装本地应用</span>
                </button>
              ) : null}
              {navItems.map(item => {
                const isActive = locationPath === item.path;
                return (
                  <Link key={item.path} href={item.path}>
                    <div
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium ${
                        isActive
                          ? "bg-accent text-accent-foreground"
                          : "text-muted-foreground"
                      }`}
                    >
                      <span className={isActive ? item.color : ""}>
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                      {item.path === "/ai" && aiPendingCount > 0 ? (
                        <span className="ml-auto inline-flex min-w-6 items-center justify-center rounded-full bg-sky-500/15 px-2 py-0.5 text-xs font-semibold text-sky-600 dark:text-sky-300">
                          {aiPendingCount > 99 ? "99+" : aiPendingCount}
                        </span>
                      ) : null}
                      {item.path === "/notifications" &&
                      notificationUnreadCount > 0 ? (
                        <span className="ml-auto inline-flex min-w-6 items-center justify-center rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                          {notificationUnreadCount > 99
                            ? "99+"
                            : notificationUnreadCount}
                        </span>
                      ) : null}
                    </div>
                  </Link>
                );
              })}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 min-h-screen lg:min-h-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={location}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{
              duration: 0.25,
              ease: [0, 0, 0.2, 1] as [number, number, number, number],
            }}
            className="h-full"
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-50 bg-background/90 backdrop-blur-xl border-t border-border">
        <div className="flex items-center justify-around py-2 px-1">
          {mobileTabItems.map(item => {
            const isActive = location === item.path;
            return (
              <Link key={item.path} href={item.path}>
                <div className="flex flex-col items-center gap-0.5 px-3 py-1">
                  <span
                    className={`transition-colors ${
                      isActive ? item.color : "text-muted-foreground"
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span
                    className={`text-[10px] font-medium ${
                      isActive ? "text-foreground" : "text-muted-foreground"
                    }`}
                  >
                    {item.label}
                  </span>
                  {item.path === "/ai" && aiPendingCount > 0 ? (
                    <span className="absolute right-1 top-0 inline-flex min-w-5 items-center justify-center rounded-full bg-sky-500 px-1 text-[10px] font-semibold text-white">
                      {aiPendingCount > 9 ? "9+" : aiPendingCount}
                    </span>
                  ) : null}
                </div>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
