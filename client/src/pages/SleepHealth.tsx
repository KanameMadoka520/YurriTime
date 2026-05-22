/**
 * Sleep & Health Page
 * Features: Sleep recording, quality tracking, visualization
 * Design: Spatial Interface, emerald accent
 */
import { lazy, Suspense, useEffect, useState } from "react";
import { useConsumeRouteQuery } from "@/hooks/useConsumeRouteQuery";
import { useDelayedHighlightScroll } from "@/hooks/useDelayedHighlightScroll";
import { useScrollTargetRegistry } from "@/hooks/useScrollTargetRegistry";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import DeferredSection from "@/components/DeferredSection";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  BedDouble,
  Plus,
  Star,
  Pencil,
  Trash2,
  Moon,
  Sun,
  Droplets,
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useSearch } from "wouter";

const SleepDurationChart = lazy(
  () => import("@/components/charts/SleepDurationChart")
);

const HEALTH_IMG =
  "https://d2xsxph8kpxj0f.cloudfront.net/310519663471996312/JCBf89xh76HxXgHG5NFhiz/health-wellness-8Ufeq9tejs9Qoua83xfVis.webp";

function calcSleepHours(bedTime: string, wakeTime: string): number {
  const [bh, bm] = bedTime.split(":").map(Number);
  const [wh, wm] = wakeTime.split(":").map(Number);
  let hours = wh - bh + (wm - bm) / 60;
  if (hours < 0) hours += 24;
  return Math.round(hours * 10) / 10;
}

function createDefaultSleepForm() {
  return {
    date: new Date().toISOString().split("T")[0],
    bedTime: "23:00",
    wakeTime: "07:00",
    napMinutes: 0,
    quality: 3,
  };
}

export default function SleepHealth() {
  const routeSearch = useSearch();
  const utils = trpc.useUtils();
  const { registerScrollTarget, scrollToTarget } =
    useScrollTargetRegistry<string>();
  const sleepRecords =
    trpc.sleep.list.useQuery(undefined, {
      retry: false,
      refetchOnWindowFocus: false,
    }).data ?? [];
  const addSleepRecordMutation = trpc.sleep.add.useMutation({
    onSuccess: async () => {
      await utils.sleep.list.invalidate();
    },
  });
  const updateSleepRecordMutation = trpc.sleep.update.useMutation({
    onSuccess: async () => {
      await utils.sleep.list.invalidate();
    },
  });
  const deleteSleepRecordMutation = trpc.sleep.delete.useMutation({
    onSuccess: async () => {
      await utils.sleep.list.invalidate();
    },
  });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [highlightSleepId, setHighlightSleepId] = useState<number | null>(null);
  const [form, setForm] = useState(createDefaultSleepForm);
  const highlightedSleepRecordExists =
    highlightSleepId != null &&
    sleepRecords.some(record => record.id === highlightSleepId);

  const openCreate = () => {
    setEditingId(null);
    setForm(createDefaultSleepForm());
    setDialogOpen(true);
  };

  const openEdit = (record: (typeof sleepRecords)[number]) => {
    setEditingId(record.id);
    setForm({
      date: record.date,
      bedTime: record.bedTime,
      wakeTime: record.wakeTime,
      napMinutes: record.napMinutes,
      quality: record.quality,
    });
    setDialogOpen(true);
  };

  const revealCreatedSleepRecord = (
    sleepId: number | null | undefined,
    successMessage: string
  ) => {
    if (typeof sleepId !== "number") {
      toast.success(successMessage);
      return;
    }

    setHighlightSleepId(sleepId);
    toast.success(`${successMessage}，已定位到新记录`);
  };

  const revealUpdatedSleepRecord = (
    sleepId: number | null | undefined,
    successMessage: string
  ) => {
    if (typeof sleepId !== "number") {
      toast.success(successMessage);
      return;
    }

    setHighlightSleepId(sleepId);
    toast.success(`${successMessage}，已定位到记录`);
  };

  const handleSubmit = async () => {
    if (editingId == null) {
      const createdRecord = await addSleepRecordMutation.mutateAsync(form);
      revealCreatedSleepRecord(createdRecord?.id, "睡眠记录已添加");
    } else {
      await updateSleepRecordMutation.mutateAsync({
        id: editingId,
        ...form,
      });
      revealUpdatedSleepRecord(editingId, "睡眠记录已更新");
    }

    setDialogOpen(false);
    setEditingId(null);
    setForm(createDefaultSleepForm());
  };

  const handleDelete = async (id: number) => {
    await deleteSleepRecordMutation.mutateAsync({ id });
    toast.success("已删除");
  };

  useConsumeRouteQuery({
    search: routeSearch,
    onConsume: params => {
      const sleepId = Number(params.get("sleepId"));
      let consumed = false;

      if (params.get("new") === "1") {
        openCreate();
        consumed = true;
      }

      if (Number.isInteger(sleepId) && sleepId > 0) {
        setHighlightSleepId(sleepId);
        consumed = true;
      }

      return consumed ? "/sleep" : null;
    },
  });

  useDelayedHighlightScroll({
    highlightId: highlightSleepId,
    targetExists: highlightedSleepRecordExists,
    onScroll: sleepId => {
      scrollToTarget(`sleep-record-${sleepId}`, {
        behavior: "smooth",
        block: "center",
      });
    },
    onClear: sleepId => {
      setHighlightSleepId(current => (current === sleepId ? null : current));
    },
  });

  // Chart data
  const chartData = [...sleepRecords]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-14) // Last 14 days
    .map(r => ({
      date: r.date.slice(5),
      hours: calcSleepHours(r.bedTime, r.wakeTime),
      quality: r.quality,
      nap: r.napMinutes / 60,
    }));

  // Weekly average
  const now = new Date();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - now.getDay());
  weekStart.setHours(0, 0, 0, 0);
  const weekRecords = sleepRecords.filter(r => new Date(r.date) >= weekStart);
  const avgHours =
    weekRecords.length > 0
      ? weekRecords.reduce(
          (s, r) => s + calcSleepHours(r.bedTime, r.wakeTime),
          0
        ) / weekRecords.length
      : 0;
  const avgQuality =
    weekRecords.length > 0
      ? weekRecords.reduce((s, r) => s + r.quality, 0) / weekRecords.length
      : 0;

  return (
    <div className="pb-24 lg:pb-8">
      {/* Header */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0">
          <img
            src={HEALTH_IMG}
            alt=""
            className="w-full h-full object-cover opacity-15 dark:opacity-10"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/80 to-background" />
        </div>
        <div className="relative px-6 lg:px-8 pt-8 pb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl lg:text-3xl font-bold tracking-tight flex items-center gap-3">
                <BedDouble className="text-emerald-500" size={28} />
                睡眠健康
              </h1>
              <p className="text-muted-foreground mt-1 text-sm">
                记录睡眠质量，保持科学作息
              </p>
            </div>
            <Dialog
              open={dialogOpen}
              onOpenChange={open => {
                setDialogOpen(open);
                if (!open) {
                  setEditingId(null);
                  setForm(createDefaultSleepForm());
                }
              }}
            >
              <DialogTrigger asChild>
                <Button size="sm" className="gap-1.5" onClick={openCreate}>
                  <Plus size={14} /> 记录睡眠
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>
                    {editingId == null ? "添加睡眠记录" : "编辑睡眠记录"}
                  </DialogTitle>
                  <DialogDescription>
                    记录当天的入睡、起床、午睡和主观睡眠质量，便于后续复盘作息稳定性。
                  </DialogDescription>
                </DialogHeader>
                <form
                  className="space-y-4 pt-2"
                  data-testid="sleep-record-form"
                  onSubmit={event => {
                    event.preventDefault();
                    void handleSubmit();
                  }}
                >
                  <div>
                    <Label htmlFor="sleep-date-input">日期</Label>
                    <Input
                      id="sleep-date-input"
                      type="date"
                      value={form.date}
                      onChange={e => setForm({ ...form, date: e.target.value })}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label
                        htmlFor="sleep-bedtime-input"
                        className="flex items-center gap-1.5"
                      >
                        <Moon size={14} className="text-indigo-400" /> 入睡时间
                      </Label>
                      <Input
                        id="sleep-bedtime-input"
                        type="time"
                        value={form.bedTime}
                        onChange={e =>
                          setForm({ ...form, bedTime: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <Label
                        htmlFor="sleep-waketime-input"
                        className="flex items-center gap-1.5"
                      >
                        <Sun size={14} className="text-amber-400" /> 起床时间
                      </Label>
                      <Input
                        id="sleep-waketime-input"
                        type="time"
                        value={form.wakeTime}
                        onChange={e =>
                          setForm({ ...form, wakeTime: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="sleep-nap-input">午睡时长（分钟）</Label>
                    <Input
                      id="sleep-nap-input"
                      type="number"
                      min={0}
                      max={120}
                      value={form.napMinutes}
                      onChange={e =>
                        setForm({ ...form, napMinutes: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div>
                    <Label id="sleep-quality-label">睡眠质量</Label>
                    <div
                      className="flex items-center gap-2 mt-2"
                      role="radiogroup"
                      aria-labelledby="sleep-quality-label"
                    >
                      {[1, 2, 3, 4, 5].map(star => (
                        <button
                          key={star}
                          type="button"
                          role="radio"
                          aria-checked={form.quality === star}
                          aria-label={`睡眠质量 ${star} 星`}
                          onClick={() => setForm({ ...form, quality: star })}
                          className={`p-1 transition-colors ${
                            star <= form.quality
                              ? "text-amber-400"
                              : "text-muted-foreground/30"
                          }`}
                        >
                          <Star
                            size={24}
                            fill={
                              star <= form.quality ? "currentColor" : "none"
                            }
                          />
                        </button>
                      ))}
                      <span className="text-sm text-muted-foreground ml-2">
                        {form.quality}/5
                      </span>
                    </div>
                  </div>
                  <Button type="submit" className="w-full">
                    {editingId == null ? "添加记录" : "保存修改"}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>

      <div className="px-4 lg:px-8 space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              title: "周均睡眠",
              value: `${avgHours.toFixed(1)}h`,
              icon: <BedDouble size={18} />,
              color: "text-emerald-500",
              bg: "bg-emerald-50 dark:bg-emerald-950/30",
              good: avgHours >= 7,
            },
            {
              title: "周均质量",
              value: `${avgQuality.toFixed(1)}/5`,
              icon: <Star size={18} />,
              color: "text-amber-500",
              bg: "bg-amber-50 dark:bg-amber-950/30",
              good: avgQuality >= 3.5,
            },
            {
              title: "记录天数",
              value: `${weekRecords.length}天`,
              icon: <Moon size={18} />,
              color: "text-indigo-500",
              bg: "bg-indigo-50 dark:bg-indigo-950/30",
              good: weekRecords.length >= 5,
            },
            {
              title: "目标达标",
              value: `${weekRecords.filter(r => calcSleepHours(r.bedTime, r.wakeTime) >= 7).length}/${weekRecords.length}`,
              icon: <Droplets size={18} />,
              color: "text-blue-500",
              bg: "bg-blue-50 dark:bg-blue-950/30",
              good: true,
            },
          ].map((card, i) => (
            <motion.div
              key={card.title}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08, duration: 0.4 }}
            >
              <Card className="glass-card border-0">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`p-1.5 rounded-lg ${card.bg}`}>
                      <span className={card.color}>{card.icon}</span>
                    </span>
                  </div>
                  <div className="text-xl font-bold font-mono">
                    {card.value}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {card.title}
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        <DeferredSection
          fallback={
            <Card className="glass-card border-0">
              <CardContent className="h-[324px] flex items-center justify-center text-sm text-muted-foreground">
                图表加载中...
              </CardContent>
            </Card>
          }
        >
          <Suspense
            fallback={
              <Card className="glass-card border-0">
                <CardContent className="h-[324px] flex items-center justify-center text-sm text-muted-foreground">
                  图表加载中...
                </CardContent>
              </Card>
            }
          >
            <SleepDurationChart chartData={chartData} />
          </Suspense>
        </DeferredSection>

        {/* Records List */}
        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">睡眠记录</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {[...sleepRecords]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map(r => {
                  const hours = calcSleepHours(r.bedTime, r.wakeTime);
                  return (
                    <div
                      key={r.id}
                      id={`sleep-record-${r.id}`}
                      ref={registerScrollTarget(`sleep-record-${r.id}`)}
                      data-testid={`sleep-record-${r.id}`}
                      data-highlighted={
                        highlightSleepId === r.id ? "true" : "false"
                      }
                      className={`flex items-center justify-between rounded-lg p-3 transition-colors ${
                        highlightSleepId === r.id
                          ? "bg-emerald-50/80 dark:bg-emerald-950/20"
                          : "bg-muted/30 hover:bg-muted/50"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                            hours >= 7
                              ? "bg-emerald-50 dark:bg-emerald-950/30"
                              : "bg-amber-50 dark:bg-amber-950/30"
                          }`}
                        >
                          <BedDouble
                            size={16}
                            className={
                              hours >= 7 ? "text-emerald-500" : "text-amber-500"
                            }
                          />
                        </div>
                        <div>
                          <p className="text-sm font-medium">
                            {r.bedTime} → {r.wakeTime}
                            <span className="ml-2 font-mono text-muted-foreground">
                              {hours}h
                            </span>
                          </p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-xs text-muted-foreground">
                              {r.date}
                            </span>
                            <div className="flex">
                              {Array.from({ length: 5 }, (_, i) => (
                                <Star
                                  key={i}
                                  size={10}
                                  className={
                                    i < r.quality
                                      ? "text-amber-400"
                                      : "text-muted-foreground/20"
                                  }
                                  fill={i < r.quality ? "currentColor" : "none"}
                                />
                              ))}
                            </div>
                            {r.napMinutes > 0 && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                                午睡 {r.napMinutes}min
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-foreground"
                          onClick={() => openEdit(r)}
                        >
                          <Pencil size={14} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => void handleDelete(r.id)}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              {sleepRecords.length === 0 && (
                <p className="text-center text-muted-foreground py-8 text-sm">
                  暂无睡眠记录
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
