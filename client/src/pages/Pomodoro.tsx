/**
 * Pomodoro Timer Page
 * Features: Visual timer, session tracking, category selection
 * Design: Spatial Interface, rose accent
 */
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useConsumeRouteQuery } from "@/hooks/useConsumeRouteQuery";
import { useDelayedHighlightScroll } from "@/hooks/useDelayedHighlightScroll";
import { useScrollTargetRegistry } from "@/hooks/useScrollTargetRegistry";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import {
  Timer,
  Play,
  Pause,
  RotateCcw,
  Coffee,
  Flame,
  CheckCircle2,
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useSearch } from "wouter";

type TimerState = "idle" | "work" | "break";

const CATEGORY_LABELS: Record<string, string> = {
  algorithm: "算法训练",
  dl: "深度学习",
  research: "科研",
  reading: "论文阅读",
  other: "其他",
};

const POMODORO_SETTINGS_KEY = "pomodoro-settings";
const DEFAULT_POMODORO_SETTINGS = {
  workMinutes: 25,
  breakMinutes: 5,
  dailyTarget: 8,
};
const VALID_POMODORO_CATEGORIES = new Set([
  "algorithm",
  "dl",
  "research",
  "reading",
  "other",
]);

function parsePomodoroSettings(value: string | null | undefined) {
  if (!value) return DEFAULT_POMODORO_SETTINGS;

  try {
    const parsed = JSON.parse(value) as Partial<
      typeof DEFAULT_POMODORO_SETTINGS
    >;
    return {
      workMinutes:
        typeof parsed.workMinutes === "number"
          ? parsed.workMinutes
          : DEFAULT_POMODORO_SETTINGS.workMinutes,
      breakMinutes:
        typeof parsed.breakMinutes === "number"
          ? parsed.breakMinutes
          : DEFAULT_POMODORO_SETTINGS.breakMinutes,
      dailyTarget:
        typeof parsed.dailyTarget === "number"
          ? parsed.dailyTarget
          : DEFAULT_POMODORO_SETTINGS.dailyTarget,
    };
  } catch {
    return DEFAULT_POMODORO_SETTINGS;
  }
}

export default function Pomodoro() {
  const routeSearch = useSearch();
  const { registerScrollTarget, scrollToTarget } =
    useScrollTargetRegistry<string>();
  const utils = trpc.useUtils();
  const pomodoroSessions =
    trpc.pomodoro.list.useQuery(undefined, {
      retry: false,
      refetchOnWindowFocus: false,
    }).data ?? [];
  const pomodoroSettingsQuery = trpc.settings.get.useQuery(
    { key: POMODORO_SETTINGS_KEY },
    {
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const pomodoroSettings = parsePomodoroSettings(pomodoroSettingsQuery.data);
  const addPomodoroSessionMutation = trpc.pomodoro.add.useMutation({
    onSuccess: async () => {
      await utils.pomodoro.list.invalidate();
    },
  });
  const savePomodoroSettingsMutation = trpc.settings.set.useMutation({
    onSuccess: async () => {
      await utils.settings.get.invalidate({ key: POMODORO_SETTINGS_KEY });
    },
  });

  const [timerState, setTimerState] = useState<TimerState>("idle");
  const [secondsLeft, setSecondsLeft] = useState(
    pomodoroSettings.workMinutes * 60
  );
  const [isRunning, setIsRunning] = useState(false);
  const [category, setCategory] = useState("algorithm");
  const [taskNote, setTaskNote] = useState("");
  const [highlightSessionId, setHighlightSessionId] = useState<number | null>(
    null
  );
  const [shouldAutoStart, setShouldAutoStart] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<string>("");

  const todayStr = new Date().toISOString().split("T")[0];
  const todayCompleted = pomodoroSessions.filter(
    s => s.date === todayStr && s.completed
  ).length;

  const totalMinutes =
    timerState === "break"
      ? pomodoroSettings.breakMinutes
      : pomodoroSettings.workMinutes;
  const totalSeconds = totalMinutes * 60;
  const progress = 1 - secondsLeft / totalSeconds;

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const updatePomodoroSettings = useCallback(
    async (updates: Partial<typeof DEFAULT_POMODORO_SETTINGS>) => {
      const nextSettings = {
        ...pomodoroSettings,
        ...updates,
      };

      const serialized = JSON.stringify(nextSettings);
      utils.settings.get.setData({ key: POMODORO_SETTINGS_KEY }, serialized);
      await savePomodoroSettingsMutation.mutateAsync({
        key: POMODORO_SETTINGS_KEY,
        value: serialized,
      });
    },
    [pomodoroSettings, savePomodoroSettingsMutation, utils.settings.get]
  );

  const revealCompletedSession = useCallback(
    (sessionId: number | null | undefined) => {
      if (typeof sessionId !== "number") {
        toast.success("番茄钟完成！休息一下吧 🍅");
        return;
      }

      setHighlightSessionId(sessionId);
      toast.success("番茄钟完成！已定位到最近记录，休息一下吧 🍅");
    },
    []
  );

  const handleComplete = useCallback(async () => {
    if (timerState === "work") {
      const createdSession = await addPomodoroSessionMutation.mutateAsync({
        date: todayStr,
        startTime: startTimeRef.current,
        duration: pomodoroSettings.workMinutes,
        category,
        taskNote,
        completed: true,
      });
      revealCompletedSession(createdSession?.id);
      setTimerState("break");
      setSecondsLeft(pomodoroSettings.breakMinutes * 60);
      setIsRunning(true);
    } else if (timerState === "break") {
      toast.info("休息结束，继续加油！");
      setTimerState("idle");
      setSecondsLeft(pomodoroSettings.workMinutes * 60);
      setIsRunning(false);
    }
  }, [
    timerState,
    todayStr,
    pomodoroSettings,
    category,
    taskNote,
    addPomodoroSessionMutation,
    revealCompletedSession,
  ]);

  useEffect(() => {
    if (isRunning && secondsLeft > 0) {
      intervalRef.current = setInterval(() => {
        setSecondsLeft(prev => {
          if (prev <= 1) {
            clearInterval(intervalRef.current!);
            void handleComplete();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning, handleComplete]);

  useEffect(() => {
    if (timerState !== "idle") return;
    setSecondsLeft(pomodoroSettings.workMinutes * 60);
  }, [pomodoroSettings.workMinutes, timerState]);

  useConsumeRouteQuery({
    search: routeSearch,
    onConsume: params => {
      const nextCategory = params.get("category");
      const nextTask = params.get("task");
      const nextSessionId = Number(params.get("sessionId"));
      const autoStart = params.get("autostart") === "1";
      let consumed = false;

      if (nextCategory && VALID_POMODORO_CATEGORIES.has(nextCategory)) {
        setCategory(nextCategory);
        consumed = true;
      }

      if (nextTask) {
        setTaskNote(nextTask);
        consumed = true;
      }

      if (Number.isInteger(nextSessionId) && nextSessionId > 0) {
        setHighlightSessionId(nextSessionId);
        consumed = true;
      }

      if (autoStart) {
        setShouldAutoStart(true);
        consumed = true;
      }

      return consumed ? "/pomodoro" : null;
    },
  });

  useEffect(() => {
    if (!shouldAutoStart) return;
    if (timerState !== "idle" || isRunning) return;

    startTimeRef.current = new Date().toTimeString().slice(0, 8);
    setTimerState("work");
    setSecondsLeft(pomodoroSettings.workMinutes * 60);
    setIsRunning(true);
    setShouldAutoStart(false);
  }, [isRunning, pomodoroSettings.workMinutes, shouldAutoStart, timerState]);

  const visibleRecentSessions = useMemo(() => {
    const sorted = [...pomodoroSessions].sort(
      (a, b) =>
        b.date.localeCompare(a.date) || b.startTime.localeCompare(a.startTime)
    );
    const topItems = sorted.slice(0, 5);
    if (highlightSessionId == null) return topItems;

    const target = sorted.find(session => session.id === highlightSessionId);
    if (!target || topItems.some(session => session.id === target.id)) {
      return topItems;
    }

    return [target, ...topItems].slice(0, 6);
  }, [highlightSessionId, pomodoroSessions]);
  const highlightedSessionVisible =
    highlightSessionId != null &&
    visibleRecentSessions.some(session => session.id === highlightSessionId);

  useDelayedHighlightScroll({
    highlightId: highlightSessionId,
    targetExists: highlightedSessionVisible,
    onScroll: sessionId => {
      scrollToTarget(`pomodoro-session-${sessionId}`, {
        behavior: "smooth",
        block: "center",
      });
    },
    onClear: sessionId => {
      setHighlightSessionId(current =>
        current === sessionId ? null : current
      );
    },
  });

  const startTimer = () => {
    if (timerState === "idle") {
      setTimerState("work");
      setSecondsLeft(pomodoroSettings.workMinutes * 60);
      startTimeRef.current = new Date().toTimeString().slice(0, 8);
    }
    setIsRunning(true);
  };

  const pauseTimer = () => {
    setIsRunning(false);
  };

  const resetTimer = () => {
    setIsRunning(false);
    setTimerState("idle");
    setSecondsLeft(pomodoroSettings.workMinutes * 60);
  };

  // Circle SVG params
  const radius = 120;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <div className="pb-24 lg:pb-8">
      {/* Header */}
      <div className="px-6 lg:px-8 pt-8 pb-4">
        <h1 className="text-2xl lg:text-3xl font-bold tracking-tight flex items-center gap-3">
          <Timer className="text-rose-500" size={28} />
          番茄钟
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          专注工作，科学休息，提升效率
        </p>
      </div>

      <div className="px-4 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Timer */}
          <div className="lg:col-span-2">
            <Card className="glass-card border-0">
              <CardContent className="p-8 flex flex-col items-center">
                {/* Timer Circle */}
                <div className="relative w-[280px] h-[280px] flex items-center justify-center">
                  <svg
                    className="absolute inset-0 -rotate-90"
                    width="280"
                    height="280"
                    viewBox="0 0 280 280"
                  >
                    {/* Background circle */}
                    <circle
                      cx="140"
                      cy="140"
                      r={radius}
                      fill="none"
                      stroke="var(--muted)"
                      strokeWidth="6"
                    />
                    {/* Progress circle */}
                    <motion.circle
                      cx="140"
                      cy="140"
                      r={radius}
                      fill="none"
                      stroke={timerState === "break" ? "#059669" : "#e11d48"}
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeDashoffset}
                      initial={false}
                      animate={{ strokeDashoffset }}
                      transition={{ duration: 0.5 }}
                    />
                  </svg>

                  <div className="text-center z-10">
                    <div className="text-5xl font-mono font-bold tracking-wider">
                      {formatTime(secondsLeft)}
                    </div>
                    <div className="mt-2 text-sm text-muted-foreground font-medium">
                      {timerState === "idle" && "准备开始"}
                      {timerState === "work" && (
                        <span className="flex items-center gap-1 justify-center text-rose-500">
                          <Flame size={14} /> 专注中
                        </span>
                      )}
                      {timerState === "break" && (
                        <span className="flex items-center gap-1 justify-center text-emerald-500">
                          <Coffee size={14} /> 休息中
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Controls */}
                <div className="flex items-center gap-4 mt-8">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-12 w-12 rounded-full"
                    onClick={resetTimer}
                    aria-label="重置番茄钟"
                  >
                    <RotateCcw size={18} />
                  </Button>
                  <Button
                    size="lg"
                    className={`h-14 w-14 rounded-full ${
                      timerState === "break"
                        ? "bg-emerald-500 hover:bg-emerald-600"
                        : "bg-rose-500 hover:bg-rose-600"
                    }`}
                    onClick={isRunning ? pauseTimer : startTimer}
                    aria-label={isRunning ? "暂停番茄钟" : "开始番茄钟"}
                  >
                    {isRunning ? (
                      <Pause size={22} />
                    ) : (
                      <Play size={22} className="ml-0.5" />
                    )}
                  </Button>
                  <div className="h-12 w-12" /> {/* Spacer for symmetry */}
                </div>

                {/* Category & Note */}
                <div className="mt-8 w-full max-w-sm space-y-3">
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger aria-label="专注任务类别">
                      <SelectValue placeholder="选择任务类别" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                        <SelectItem key={k} value={k}>
                          {v}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    aria-label="专注任务备注"
                    value={taskNote}
                    onChange={e => setTaskNote(e.target.value)}
                    placeholder="本次专注任务备注..."
                    className="text-sm"
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Stats & Settings */}
          <div className="space-y-4">
            {/* Today Stats */}
            <Card className="glass-card border-0">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <CheckCircle2 size={18} className="text-emerald-500" />
                  今日统计
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm text-muted-foreground">已完成</span>
                  <span className="text-2xl font-mono font-bold">
                    {todayCompleted}
                    <span className="text-sm text-muted-foreground font-normal">
                      {" "}
                      / {pomodoroSettings.dailyTarget}
                    </span>
                  </span>
                </div>
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <motion.div
                    className="h-full bg-gradient-to-r from-rose-500 to-orange-400 rounded-full"
                    initial={{ width: 0 }}
                    animate={{
                      width: `${Math.min(
                        (todayCompleted / pomodoroSettings.dailyTarget) * 100,
                        100
                      )}%`,
                    }}
                    transition={{ duration: 0.8 }}
                  />
                </div>
                {/* Visual tomatoes */}
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {Array.from(
                    { length: pomodoroSettings.dailyTarget },
                    (_, i) => (
                      <div
                        key={i}
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${
                          i < todayCompleted
                            ? "bg-rose-100 text-rose-500 dark:bg-rose-950/30"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        🍅
                      </div>
                    )
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Settings */}
            <Card className="glass-card border-0">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">设置</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    工作时长
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() =>
                        void updatePomodoroSettings({
                          workMinutes: Math.max(
                            5,
                            pomodoroSettings.workMinutes - 5
                          ),
                        })
                      }
                      aria-label="减少工作时长"
                    >
                      -
                    </Button>
                    <span className="text-sm font-mono w-10 text-center">
                      {pomodoroSettings.workMinutes}m
                    </span>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() =>
                        void updatePomodoroSettings({
                          workMinutes: Math.min(
                            60,
                            pomodoroSettings.workMinutes + 5
                          ),
                        })
                      }
                      aria-label="增加工作时长"
                    >
                      +
                    </Button>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    休息时长
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() =>
                        void updatePomodoroSettings({
                          breakMinutes: Math.max(
                            1,
                            pomodoroSettings.breakMinutes - 1
                          ),
                        })
                      }
                      aria-label="减少休息时长"
                    >
                      -
                    </Button>
                    <span className="text-sm font-mono w-10 text-center">
                      {pomodoroSettings.breakMinutes}m
                    </span>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() =>
                        void updatePomodoroSettings({
                          breakMinutes: Math.min(
                            30,
                            pomodoroSettings.breakMinutes + 1
                          ),
                        })
                      }
                      aria-label="增加休息时长"
                    >
                      +
                    </Button>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    每日目标
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() =>
                        void updatePomodoroSettings({
                          dailyTarget: Math.max(
                            1,
                            pomodoroSettings.dailyTarget - 1
                          ),
                        })
                      }
                      aria-label="减少每日目标"
                    >
                      -
                    </Button>
                    <span className="text-sm font-mono w-10 text-center">
                      {pomodoroSettings.dailyTarget}
                    </span>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() =>
                        void updatePomodoroSettings({
                          dailyTarget: Math.min(
                            20,
                            pomodoroSettings.dailyTarget + 1
                          ),
                        })
                      }
                      aria-label="增加每日目标"
                    >
                      +
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Recent Sessions */}
            <Card className="glass-card border-0">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">
                  最近记录
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {visibleRecentSessions.map(s => (
                    <div
                      key={s.id}
                      id={`pomodoro-session-${s.id}`}
                      ref={registerScrollTarget(`pomodoro-session-${s.id}`)}
                      data-testid={`pomodoro-session-${s.id}`}
                      data-highlighted={
                        highlightSessionId === s.id ? "true" : "false"
                      }
                      className={`flex items-center justify-between rounded-lg px-2 py-1.5 text-sm transition-colors ${
                        highlightSessionId === s.id
                          ? "bg-rose-50 dark:bg-rose-950/20"
                          : ""
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-rose-500">🍅</span>
                        <span className="text-muted-foreground">
                          {CATEGORY_LABELS[s.category] || s.category}
                        </span>
                      </div>
                      <span className="text-xs text-muted-foreground font-mono">
                        {s.duration}min
                      </span>
                    </div>
                  ))}
                  {pomodoroSessions.length === 0 && (
                    <p className="text-center text-muted-foreground py-4 text-xs">
                      还没有番茄钟记录
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
