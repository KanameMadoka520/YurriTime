/**
 * Schedule Page — Weekly calendar view with time blocks
 * Design: Spatial Interface, amber accent for time management
 */
import { useEffect, useState } from "react";
import { useConsumeRouteQuery } from "@/hooks/useConsumeRouteQuery";
import { useDelayedHighlightScroll } from "@/hooks/useDelayedHighlightScroll";
import { useScrollTargetRegistry } from "@/hooks/useScrollTargetRegistry";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Calendar, Plus, Pencil, Trash2, Clock } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useSearch } from "wouter";

type ScheduleCategory =
  | "study"
  | "algorithm"
  | "dl"
  | "exercise"
  | "sleep"
  | "meal"
  | "break"
  | "other";

const SCHEDULE_IMG =
  "https://d2xsxph8kpxj0f.cloudfront.net/310519663471996312/JCBf89xh76HxXgHG5NFhiz/schedule-time-gXUdShpJ62yhBLwdXksKzf.webp";

const DAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const HOURS = Array.from({ length: 18 }, (_, i) => i + 6); // 6:00 - 23:00

const CATEGORY_COLORS: Record<string, string> = {
  study: "#3b82f6",
  algorithm: "#4f46e5",
  dl: "#7c3aed",
  exercise: "#059669",
  sleep: "#6366f1",
  meal: "#f59e0b",
  break: "#8b5cf6",
  other: "#6b7280",
};

const CATEGORY_LABELS: Record<string, string> = {
  study: "学习",
  algorithm: "算法训练",
  dl: "深度学习",
  exercise: "运动",
  sleep: "睡眠",
  meal: "用餐",
  break: "休息",
  other: "其他",
};

function createDefaultScheduleForm() {
  return {
    title: "",
    category: "algorithm" as ScheduleCategory,
    dayOfWeek: new Date().getDay(),
    startHour: 9,
    startMinute: 0,
    endHour: 10,
    endMinute: 0,
  };
}

export default function Schedule() {
  const routeSearch = useSearch();
  const utils = trpc.useUtils();
  const { registerScrollTarget, scrollToTarget } =
    useScrollTargetRegistry<string>();
  const scheduleBlocks =
    trpc.schedule.list.useQuery(undefined, {
      retry: false,
      refetchOnWindowFocus: false,
    }).data ?? [];
  const addScheduleBlockMutation = trpc.schedule.add.useMutation({
    onSuccess: async () => {
      await utils.schedule.list.invalidate();
    },
  });
  const updateScheduleBlockMutation = trpc.schedule.update.useMutation({
    onSuccess: async () => {
      await utils.schedule.list.invalidate();
    },
  });
  const deleteScheduleBlockMutation = trpc.schedule.delete.useMutation({
    onSuccess: async () => {
      await utils.schedule.list.invalidate();
    },
  });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState(new Date().getDay());
  const [highlightBlockId, setHighlightBlockId] = useState<number | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(createDefaultScheduleForm);

  const openCreate = () => {
    setEditingId(null);
    setForm(createDefaultScheduleForm());
    setDialogOpen(true);
  };

  const openEdit = (block: (typeof scheduleBlocks)[number]) => {
    setEditingId(block.id);
    setForm({
      title: block.title,
      category: block.category as ScheduleCategory,
      dayOfWeek: block.dayOfWeek,
      startHour: block.startHour,
      startMinute: block.startMinute,
      endHour: block.endHour,
      endMinute: block.endMinute,
    });
    setDialogOpen(true);
  };

  const revealCreatedBlock = (
    blockId: number | null | undefined,
    dayOfWeek: number,
    successMessage: string
  ) => {
    if (typeof blockId !== "number") {
      toast.success(successMessage);
      return;
    }

    const switchedDay = selectedDay !== dayOfWeek;
    setSelectedDay(dayOfWeek);
    setHighlightBlockId(blockId);
    toast.success(
      switchedDay
        ? `${successMessage}，已切换到${DAYS[dayOfWeek]}并定位到新日程`
        : `${successMessage}，已定位到新日程`
    );
  };

  const revealUpdatedBlock = (
    blockId: number | null | undefined,
    dayOfWeek: number,
    successMessage: string
  ) => {
    if (typeof blockId !== "number") {
      toast.success(successMessage);
      return;
    }

    const switchedDay = selectedDay !== dayOfWeek;
    setSelectedDay(dayOfWeek);
    setHighlightBlockId(blockId);
    toast.success(
      switchedDay
        ? `${successMessage}，已切换到${DAYS[dayOfWeek]}并定位到日程`
        : `${successMessage}，已定位到日程`
    );
  };

  const handleSubmit = async () => {
    if (!form.title) {
      toast.error("请输入活动名称");
      return;
    }

    const payload = {
      ...form,
      color: CATEGORY_COLORS[form.category] || "#6b7280",
    };

    if (editingId == null) {
      const createdBlock = await addScheduleBlockMutation.mutateAsync(payload);
      revealCreatedBlock(createdBlock?.id, payload.dayOfWeek, "日程已添加");
    } else {
      await updateScheduleBlockMutation.mutateAsync({
        id: editingId,
        ...payload,
      });
      revealUpdatedBlock(editingId, payload.dayOfWeek, "日程已更新");
    }

    setDialogOpen(false);
    setEditingId(null);
    setForm(createDefaultScheduleForm());
  };

  const handleDelete = async (id: number) => {
    await deleteScheduleBlockMutation.mutateAsync({ id });
    toast.success("已删除");
  };

  useConsumeRouteQuery({
    search: routeSearch,
    onConsume: params => {
      const blockId = Number(params.get("blockId"));
      let consumed = false;

      if (params.get("new") === "1") {
        const nextCategory = params.get("category");
        const nextDay = Number(params.get("dayOfWeek"));
        setEditingId(null);
        setForm({
          ...createDefaultScheduleForm(),
          title: params.get("title") ?? "",
          category:
            nextCategory && nextCategory in CATEGORY_LABELS
              ? (nextCategory as ScheduleCategory)
              : "algorithm",
          dayOfWeek:
            Number.isInteger(nextDay) && nextDay >= 0 && nextDay <= 6
              ? nextDay
              : new Date().getDay(),
        });
        setDialogOpen(true);
        consumed = true;
      }

      if (Number.isInteger(blockId) && blockId > 0) {
        const target = scheduleBlocks.find(block => block.id === blockId);
        if (target) {
          setSelectedDay(target.dayOfWeek);
        }
        setHighlightBlockId(blockId);
        consumed = true;
      }

      return consumed ? "/schedule" : null;
    },
  });
  const highlightedBlockTarget =
    highlightBlockId == null
      ? null
      : (scheduleBlocks.find(block => block.id === highlightBlockId) ?? null);
  const highlightedBlockReady =
    highlightedBlockTarget != null &&
    highlightedBlockTarget.dayOfWeek === selectedDay;

  useEffect(() => {
    if (highlightBlockId == null) return;

    const target = scheduleBlocks.find(block => block.id === highlightBlockId);
    if (target && target.dayOfWeek !== selectedDay) {
      setSelectedDay(target.dayOfWeek);
    }
  }, [highlightBlockId, scheduleBlocks, selectedDay]);

  useDelayedHighlightScroll({
    highlightId: highlightBlockId,
    targetExists: highlightedBlockReady,
    onScroll: blockId => {
      scrollToTarget(
        [
          `schedule-block-mobile-${blockId}`,
          `schedule-block-desktop-${blockId}`,
        ],
        {
          behavior: "smooth",
          block: "center",
        }
      );
    },
    onClear: blockId => {
      setHighlightBlockId(current => (current === blockId ? null : current));
    },
  });

  // Get blocks for a specific day
  const getBlocksForDay = (day: number) =>
    scheduleBlocks.filter(b => b.dayOfWeek === day);

  // Calculate block position and height
  const getBlockStyle = (block: (typeof scheduleBlocks)[number]) => {
    const startMinutes = (block.startHour - 6) * 60 + block.startMinute;
    const endMinutes = (block.endHour - 6) * 60 + block.endMinute;
    const top = (startMinutes / (18 * 60)) * 100;
    const height = ((endMinutes - startMinutes) / (18 * 60)) * 100;
    return { top: `${top}%`, height: `${Math.max(height, 2)}%` };
  };

  const todayDay = new Date().getDay();

  return (
    <div className="pb-24 lg:pb-8">
      {/* Header */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0">
          <img
            src={SCHEDULE_IMG}
            alt=""
            className="w-full h-full object-cover opacity-15 dark:opacity-10"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/80 to-background" />
        </div>
        <div className="relative px-6 lg:px-8 pt-8 pb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl lg:text-3xl font-bold tracking-tight flex items-center gap-3">
                <Calendar className="text-amber-500" size={28} />
                日程管理
              </h1>
              <p className="text-muted-foreground mt-1 text-sm">
                规划每周时间块，科学安排学习与生活
              </p>
            </div>
            <Dialog
              open={dialogOpen}
              onOpenChange={open => {
                setDialogOpen(open);
                if (!open) {
                  setEditingId(null);
                  setForm(createDefaultScheduleForm());
                }
              }}
            >
              <DialogTrigger asChild>
                <Button size="sm" className="gap-1.5" onClick={openCreate}>
                  <Plus size={14} /> 添加日程
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>
                    {editingId == null ? "添加日程块" : "编辑日程块"}
                  </DialogTitle>
                  <DialogDescription>
                    配置活动名称、类别、星期和时间段，把学习、休息与生活安排成可回顾的时间块。
                  </DialogDescription>
                </DialogHeader>
                <form
                  className="space-y-4 pt-2"
                  data-testid="schedule-form"
                  onSubmit={event => {
                    event.preventDefault();
                    void handleSubmit();
                  }}
                >
                  <div>
                    <Label htmlFor="schedule-title-input">活动名称</Label>
                    <Input
                      id="schedule-title-input"
                      value={form.title}
                      onChange={e =>
                        setForm({ ...form, title: e.target.value })
                      }
                      placeholder="如: 算法训练"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label htmlFor="schedule-category-select">类别</Label>
                      <Select
                        value={form.category}
                        onValueChange={v =>
                          setForm({ ...form, category: v as ScheduleCategory })
                        }
                      >
                        <SelectTrigger id="schedule-category-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                            <SelectItem key={k} value={k}>
                              {v}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="schedule-day-select">星期</Label>
                      <Select
                        value={String(form.dayOfWeek)}
                        onValueChange={v =>
                          setForm({ ...form, dayOfWeek: Number(v) })
                        }
                      >
                        <SelectTrigger id="schedule-day-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {DAYS.map((d, i) => (
                            <SelectItem key={i} value={String(i)}>
                              {d}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label htmlFor="schedule-start-hour-select">
                        开始时间
                      </Label>
                      <div className="flex gap-1">
                        <Select
                          value={String(form.startHour)}
                          onValueChange={v =>
                            setForm({ ...form, startHour: Number(v) })
                          }
                        >
                          <SelectTrigger
                            id="schedule-start-hour-select"
                            className="flex-1"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Array.from({ length: 24 }, (_, i) => (
                              <SelectItem key={i} value={String(i)}>
                                {String(i).padStart(2, "0")}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <span className="flex items-center text-muted-foreground">
                          :
                        </span>
                        <Select
                          value={String(form.startMinute)}
                          onValueChange={v =>
                            setForm({ ...form, startMinute: Number(v) })
                          }
                        >
                          <SelectTrigger
                            id="schedule-start-minute-select"
                            className="flex-1"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {[0, 15, 30, 45].map(m => (
                              <SelectItem key={m} value={String(m)}>
                                {String(m).padStart(2, "0")}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="schedule-end-hour-select">结束时间</Label>
                      <div className="flex gap-1">
                        <Select
                          value={String(form.endHour)}
                          onValueChange={v =>
                            setForm({ ...form, endHour: Number(v) })
                          }
                        >
                          <SelectTrigger
                            id="schedule-end-hour-select"
                            className="flex-1"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Array.from({ length: 24 }, (_, i) => (
                              <SelectItem key={i} value={String(i)}>
                                {String(i).padStart(2, "0")}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <span className="flex items-center text-muted-foreground">
                          :
                        </span>
                        <Select
                          value={String(form.endMinute)}
                          onValueChange={v =>
                            setForm({ ...form, endMinute: Number(v) })
                          }
                        >
                          <SelectTrigger
                            id="schedule-end-minute-select"
                            className="flex-1"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {[0, 15, 30, 45].map(m => (
                              <SelectItem key={m} value={String(m)}>
                                {String(m).padStart(2, "0")}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                  <Button type="submit" className="w-full">
                    {editingId == null ? "添加日程" : "保存修改"}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>

      <div className="px-4 lg:px-8 space-y-4">
        {/* Day selector for mobile */}
        <div className="flex lg:hidden gap-1 overflow-x-auto pb-2">
          {DAYS.map((d, i) => (
            <button
              key={i}
              onClick={() => setSelectedDay(i)}
              className={`shrink-0 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                selectedDay === i
                  ? "bg-primary text-primary-foreground"
                  : i === todayDay
                    ? "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300"
                    : "bg-muted/50 text-muted-foreground hover:bg-muted"
              }`}
            >
              {d}
            </button>
          ))}
        </div>

        {/* Category Legend */}
        <div className="flex flex-wrap gap-3">
          {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
            <div
              key={k}
              className="flex items-center gap-1.5 text-xs text-muted-foreground"
            >
              <div
                className="w-2.5 h-2.5 rounded-sm"
                style={{ backgroundColor: CATEGORY_COLORS[k] }}
              />
              {v}
            </div>
          ))}
        </div>

        {/* Weekly Calendar - Desktop */}
        <Card className="glass-card border-0 hidden lg:block">
          <CardContent className="p-4">
            <div className="flex">
              {/* Time labels */}
              <div className="w-14 shrink-0 pr-2">
                {HOURS.map(h => (
                  <div
                    key={h}
                    className="h-16 flex items-start justify-end text-[11px] text-muted-foreground font-mono -mt-2 first:mt-0"
                  >
                    {String(h).padStart(2, "0")}:00
                  </div>
                ))}
              </div>

              {/* Day columns */}
              <div className="flex-1 grid grid-cols-7 gap-1">
                {DAYS.map((day, dayIdx) => (
                  <div key={dayIdx}>
                    {/* Day header */}
                    <div
                      className={`text-center text-xs font-medium py-2 mb-1 rounded-md ${
                        dayIdx === todayDay
                          ? "bg-primary/10 text-primary"
                          : "text-muted-foreground"
                      }`}
                    >
                      {day}
                    </div>
                    {/* Time grid */}
                    <div
                      className="relative"
                      style={{ height: `${HOURS.length * 64}px` }}
                    >
                      {/* Hour lines */}
                      {HOURS.map(h => (
                        <div
                          key={h}
                          className="absolute w-full border-t border-border/30"
                          style={{ top: `${((h - 6) / 18) * 100}%` }}
                        />
                      ))}
                      {/* Blocks */}
                      {getBlocksForDay(dayIdx).map(block => {
                        const style = getBlockStyle(block);
                        return (
                          <motion.div
                            key={block.id}
                            ref={registerScrollTarget(
                              `schedule-block-desktop-${block.id}`
                            )}
                            data-testid={`schedule-block-desktop-${block.id}`}
                            data-highlighted={
                              highlightBlockId === block.id ? "true" : "false"
                            }
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="absolute inset-x-0.5 rounded-md px-1.5 py-1 text-white text-[10px] font-medium overflow-hidden cursor-pointer group"
                            id={`schedule-block-desktop-${block.id}`}
                            style={{
                              ...style,
                              backgroundColor: block.color,
                              minHeight: "20px",
                              boxShadow:
                                highlightBlockId === block.id
                                  ? "0 0 0 2px rgba(251, 191, 36, 0.95)"
                                  : undefined,
                            }}
                          >
                            <div className="truncate">{block.title}</div>
                            <div className="text-white/70 text-[9px]">
                              {String(block.startHour).padStart(2, "0")}:
                              {String(block.startMinute).padStart(2, "0")}
                            </div>
                            <button
                              onClick={e => {
                                e.stopPropagation();
                                openEdit(block);
                              }}
                              className="absolute top-0.5 right-6 opacity-0 group-hover:opacity-100 transition-opacity p-0.5 rounded bg-black/20"
                            >
                              <Pencil size={10} />
                            </button>
                            <button
                              onClick={e => {
                                e.stopPropagation();
                                void handleDelete(block.id);
                              }}
                              className="absolute top-0.5 right-0.5 opacity-0 group-hover:opacity-100 transition-opacity p-0.5 rounded bg-black/20"
                            >
                              <Trash2 size={10} />
                            </button>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Mobile Day View */}
        <Card className="glass-card border-0 lg:hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Clock size={18} className="text-amber-500" />
              {DAYS[selectedDay]} 日程
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {getBlocksForDay(selectedDay)
                .sort(
                  (a, b) =>
                    a.startHour * 60 +
                    a.startMinute -
                    (b.startHour * 60 + b.startMinute)
                )
                .map(block => (
                  <div
                    key={block.id}
                    id={`schedule-block-mobile-${block.id}`}
                    ref={registerScrollTarget(
                      `schedule-block-mobile-${block.id}`
                    )}
                    data-testid={`schedule-block-mobile-${block.id}`}
                    data-highlighted={
                      highlightBlockId === block.id ? "true" : "false"
                    }
                    className={`flex items-center gap-3 rounded-lg p-3 ${
                      highlightBlockId === block.id
                        ? "bg-amber-50/80 dark:bg-amber-950/20"
                        : "bg-muted/30"
                    }`}
                  >
                    <div
                      className="w-1 h-10 rounded-full shrink-0"
                      style={{ backgroundColor: block.color }}
                    />
                    <div className="flex-1">
                      <p className="text-sm font-medium">{block.title}</p>
                      <p className="text-xs text-muted-foreground font-mono">
                        {String(block.startHour).padStart(2, "0")}:
                        {String(block.startMinute).padStart(2, "0")} -{" "}
                        {String(block.endHour).padStart(2, "0")}:
                        {String(block.endMinute).padStart(2, "0")}
                      </p>
                    </div>
                    <span
                      className="text-[10px] px-2 py-0.5 rounded-full text-white font-medium"
                      style={{ backgroundColor: block.color }}
                    >
                      {CATEGORY_LABELS[block.category]}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-foreground"
                      onClick={() => openEdit(block)}
                    >
                      <Pencil size={12} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => void handleDelete(block.id)}
                    >
                      <Trash2 size={12} />
                    </Button>
                  </div>
                ))}
              {getBlocksForDay(selectedDay).length === 0 && (
                <p className="text-center text-muted-foreground py-8 text-sm">
                  今天没有安排日程
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
