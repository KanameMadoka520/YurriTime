/**
 * AppLayout — calm, archival app shell.
 *
 * Source: .planning/phases/01-frontend-experience-rebuild-docker-runtime/01-UI-SPEC.md §3, §4.
 *
 * - Persistent left sidebar at ≥lg, collapsed state persisted to localStorage.
 * - Below lg, drawer-style mobile menu (no bottom tab bar).
 * - 6 primary entries + 1 "更多 · ADVANCED" disclosure folding 6 demoted routes.
 * - No per-item accent colors. Single ink-blue accent only on active state.
 * - Page transition is opacity-only (180ms).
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
  Bot,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  Clock3,
  Code2,
  Download,
  FileText,
  Files,
  GitBranchPlus,
  LayoutDashboard,
  Menu,
  Moon,
  BellRing,
  Search,
  ShieldCheck,
  Sun,
  TrendingUp,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface NavItem {
  path: string;
  label: string;
  icon: ReactNode;
  /** Additional paths that should mark this item active (e.g. cluster pages). */
  match?: string[];
}

const PRIMARY_NAV: NavItem[] = [
  { path: "/", label: "仪表盘", icon: <LayoutDashboard size={18} /> },
  { path: "/records", label: "记录", icon: <FileText size={18} /> },
  {
    path: "/pomodoro",
    label: "时间",
    icon: <Clock3 size={18} />,
    match: ["/pomodoro", "/schedule", "/sleep"],
  },
  { path: "/files", label: "文件", icon: <Files size={18} /> },
  { path: "/ai", label: "AI 工作台", icon: <Bot size={18} /> },
  { path: "/data", label: "数据安全", icon: <ShieldCheck size={18} /> },
];

const ADVANCED_NAV: NavItem[] = [
  { path: "/notifications", label: "通知中心", icon: <BellRing size={16} /> },
  { path: "/operations", label: "运行健康", icon: <Activity size={16} /> },
  { path: "/review", label: "统计复盘", icon: <TrendingUp size={16} /> },
  { path: "/projects", label: "项目目标", icon: <GitBranchPlus size={16} /> },
  { path: "/algorithm", label: "算法训练", icon: <Code2 size={16} /> },
  { path: "/search", label: "搜索中心", icon: <Search size={16} /> },
];

const ALL_NAV: NavItem[] = [...PRIMARY_NAV, ...ADVANCED_NAV];

const SIDEBAR_COLLAPSED_KEY = "yurri.sidebar.collapsed";
const ADVANCED_OPEN_KEY = "yurri.sidebar.advancedOpen";

function isItemActive(item: NavItem, path: string) {
  if (item.path === path) return true;
  return Boolean(item.match?.includes(path));
}

function loadBoolean(key: string, fallback: boolean): boolean {
  if (typeof window === "undefined") return fallback;
  try {
    const value = window.localStorage.getItem(key);
    if (value === "true") return true;
    if (value === "false") return false;
    return fallback;
  } catch {
    return fallback;
  }
}

function saveBoolean(key: string, value: boolean) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value ? "true" : "false");
  } catch {
    /* swallow quota / privacy-mode failures */
  }
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const locationPath = location.split("?")[0] || "/";
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() =>
    loadBoolean(SIDEBAR_COLLAPSED_KEY, false)
  );
  const isPathInAdvanced = useMemo(
    () => ADVANCED_NAV.some(item => isItemActive(item, locationPath)),
    [locationPath]
  );
  const [advancedOpen, setAdvancedOpen] = useState(() =>
    loadBoolean(ADVANCED_OPEN_KEY, false)
  );
  useEffect(() => {
    if (isPathInAdvanced) setAdvancedOpen(true);
  }, [isPathInAdvanced]);
  useEffect(() => {
    saveBoolean(SIDEBAR_COLLAPSED_KEY, sidebarCollapsed);
  }, [sidebarCollapsed]);
  useEffect(() => {
    saveBoolean(ADVANCED_OPEN_KEY, advancedOpen);
  }, [advancedOpen]);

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
      : ALL_NAV.find(n => isItemActive(n, locationPath)) || PRIMARY_NAV[0];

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

  const renderBadge = (item: NavItem, compact: boolean) => {
    if (item.path === "/ai" && aiPendingCount > 0) {
      return (
        <span
          className={`ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary ${
            compact ? "ml-0" : ""
          }`}
        >
          {aiPendingCount > 99 ? "99+" : aiPendingCount}
        </span>
      );
    }
    if (item.path === "/notifications" && notificationUnreadCount > 0) {
      return (
        <span
          className={`ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-warning/15 px-2 py-0.5 text-[10px] font-semibold text-warning ${
            compact ? "ml-0" : ""
          }`}
        >
          {notificationUnreadCount > 99 ? "99+" : notificationUnreadCount}
        </span>
      );
    }
    return null;
  };

  const sidebarWidth = sidebarCollapsed ? "w-16" : "w-60";

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-background text-foreground">
      <GlobalCommandPalette
        open={commandPaletteOpen}
        onOpenChange={setCommandPaletteOpen}
      />

      {/* Desktop Sidebar */}
      <aside
        data-collapsed={sidebarCollapsed}
        className={`hidden lg:flex flex-col ${sidebarWidth} shrink-0 border-r border-sidebar-border bg-sidebar text-sidebar-foreground h-screen sticky top-0 transition-[width] duration-150`}
      >
        <div
          className={`flex items-center gap-3 px-4 py-5 ${
            sidebarCollapsed ? "justify-center px-3" : ""
          }`}
        >
          <div className="w-8 h-8 rounded-md bg-primary flex items-center justify-center shrink-0">
            <Clock3 size={18} className="text-primary-foreground" />
          </div>
          {!sidebarCollapsed && (
            <div className="min-w-0 flex items-center gap-2">
              <span className="font-semibold text-base tracking-tight text-foreground truncate">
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
          )}
        </div>

        <nav className="flex-1 px-2 space-y-0.5 overflow-y-auto scrollbar-thin">
          {PRIMARY_NAV.map(item => {
            const active = isItemActive(item, locationPath);
            return (
              <Link key={item.path} href={item.path}>
                <div
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors duration-120 ${
                    active
                      ? "bg-sidebar-accent text-foreground"
                      : "text-sidebar-foreground/80 hover:text-foreground hover:bg-sidebar-accent/60"
                  } ${sidebarCollapsed ? "justify-center" : ""}`}
                >
                  <span className={active ? "text-primary" : "text-current"}>
                    {item.icon}
                  </span>
                  {!sidebarCollapsed && (
                    <>
                      <span className="truncate">{item.label}</span>
                      {renderBadge(item, false)}
                    </>
                  )}
                </div>
              </Link>
            );
          })}

          {/* Advanced disclosure */}
          <div className="pt-2 mt-2 border-t border-sidebar-border">
            {sidebarCollapsed ? (
              <button
                type="button"
                onClick={() => setSidebarCollapsed(false)}
                title="更多"
                className="w-full flex justify-center px-3 py-2 rounded-md text-sidebar-foreground/60 hover:text-foreground hover:bg-sidebar-accent/60"
                aria-label="展开侧边栏并查看高级"
              >
                <ChevronDown size={16} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAdvancedOpen(open => !open)}
                aria-expanded={advancedOpen}
                className="w-full flex items-center gap-2 px-3 py-1.5 rounded-md text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/40 transition-colors"
              >
                <ChevronDown
                  size={12}
                  className={`transition-transform duration-150 ${
                    advancedOpen ? "rotate-0" : "-rotate-90"
                  }`}
                />
                <span>更多 · ADVANCED</span>
              </button>
            )}
            {!sidebarCollapsed && advancedOpen && (
              <div className="mt-1 space-y-0.5">
                {ADVANCED_NAV.map(item => {
                  const active = isItemActive(item, locationPath);
                  return (
                    <Link key={item.path} href={item.path}>
                      <div
                        className={`flex items-center gap-3 px-3 py-1.5 rounded-md text-sm transition-colors duration-120 ${
                          active
                            ? "bg-sidebar-accent text-foreground"
                            : "text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/60"
                        }`}
                      >
                        <span className={active ? "text-primary" : "text-current"}>
                          {item.icon}
                        </span>
                        <span className="truncate">{item.label}</span>
                        {renderBadge(item, false)}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        <div className="px-2 py-3 border-t border-sidebar-border space-y-0.5">
          {pwaInstall.canInstall ? (
            <button
              type="button"
              onClick={() => void pwaInstall.install()}
              className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground ${
                sidebarCollapsed ? "justify-center" : ""
              }`}
              title={sidebarCollapsed ? "安装本地应用" : undefined}
            >
              <Download size={16} />
              {!sidebarCollapsed && <span>安装本地应用</span>}
            </button>
          ) : null}
          <button
            type="button"
            onClick={toggleTheme}
            className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground ${
              sidebarCollapsed ? "justify-center" : ""
            }`}
            title={sidebarCollapsed ? (theme === "dark" ? "浅色模式" : "深色模式") : undefined}
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            {!sidebarCollapsed && (
              <span>{theme === "dark" ? "浅色模式" : "深色模式"}</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSidebarCollapsed(c => !c)}
            className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground ${
              sidebarCollapsed ? "justify-center" : ""
            }`}
            title={sidebarCollapsed ? "展开侧边栏" : "收起侧边栏"}
            aria-label={sidebarCollapsed ? "展开侧边栏" : "收起侧边栏"}
          >
            {sidebarCollapsed ? (
              <ChevronsRight size={16} />
            ) : (
              <ChevronsLeft size={16} />
            )}
            {!sidebarCollapsed && <span>收起侧边栏</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-50 flex items-center justify-between px-4 py-3 border-b border-border bg-background">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 -ml-2 rounded-md hover:bg-accent transition-colors"
            aria-label="打开导航"
          >
            <Menu size={18} />
          </button>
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
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            className="p-2 rounded-md hover:bg-accent transition-colors"
            aria-label="打开命令面板"
          >
            <Search size={18} />
          </button>
          {notificationUnreadCount > 0 ? (
            <Link href="/notifications">
              <div className="relative p-2 rounded-md hover:bg-accent transition-colors">
                <BellRing size={18} />
                <span className="absolute -right-0.5 -top-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-warning px-1 text-[10px] font-semibold text-warning-foreground">
                  {notificationUnreadCount > 9 ? "9+" : notificationUnreadCount}
                </span>
              </div>
            </Link>
          ) : null}
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-md hover:bg-accent transition-colors"
            aria-label="切换主题"
          >
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden fixed inset-0 z-50 bg-foreground/30"
              aria-hidden
            />
            <motion.nav
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.26, ease: [0.2, 0.8, 0.2, 1] }}
              className="lg:hidden fixed left-0 top-0 bottom-0 z-50 w-72 bg-sidebar border-r border-sidebar-border flex flex-col"
              aria-label="主导航"
            >
              <div className="flex items-center justify-between px-4 py-4 border-b border-sidebar-border">
                <span className="font-semibold text-base">YurriTime</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 -mr-2 rounded-md hover:bg-accent"
                  aria-label="关闭导航"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="flex-1 px-2 py-2 overflow-y-auto scrollbar-thin">
                {PRIMARY_NAV.map(item => {
                  const active = isItemActive(item, locationPath);
                  return (
                    <Link key={item.path} href={item.path}>
                      <div
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center gap-3 px-3 py-3 rounded-md text-sm font-medium ${
                          active
                            ? "bg-sidebar-accent text-foreground"
                            : "text-sidebar-foreground/80"
                        }`}
                      >
                        <span className={active ? "text-primary" : ""}>
                          {item.icon}
                        </span>
                        <span>{item.label}</span>
                        {renderBadge(item, false)}
                      </div>
                    </Link>
                  );
                })}
                <div className="mt-3 pt-3 border-t border-sidebar-border">
                  <div className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    更多 · ADVANCED
                  </div>
                  {ADVANCED_NAV.map(item => {
                    const active = isItemActive(item, locationPath);
                    return (
                      <Link key={item.path} href={item.path}>
                        <div
                          onClick={() => setMobileMenuOpen(false)}
                          className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm ${
                            active
                              ? "bg-sidebar-accent text-foreground"
                              : "text-muted-foreground"
                          }`}
                        >
                          <span className={active ? "text-primary" : ""}>
                            {item.icon}
                          </span>
                          <span>{item.label}</span>
                          {renderBadge(item, false)}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
              {pwaInstall.canInstall ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void pwaInstall.install();
                  }}
                  className="flex items-center gap-3 px-4 py-3 border-t border-sidebar-border text-sm text-muted-foreground hover:text-foreground"
                >
                  <Download size={16} />
                  <span>安装本地应用</span>
                </button>
              ) : null}
            </motion.nav>
          </>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 min-w-0 min-h-screen lg:min-h-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={location}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
            className="h-full"
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
