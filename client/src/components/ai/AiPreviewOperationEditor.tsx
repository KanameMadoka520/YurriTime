import type { AiPreview } from "@shared/ai";
import { describeOperation } from "@/lib/aiDisplay";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const PROBLEM_STATUS_OPTIONS = ["AC", "WA", "TLE", "RE", "MLE"] as const;

const POMODORO_CATEGORY_OPTIONS = [
  "algorithm",
  "dl",
  "research",
  "reading",
  "other",
] as const;

const SCHEDULE_CATEGORY_OPTIONS = [
  "study",
  "algorithm",
  "dl",
  "exercise",
  "sleep",
  "meal",
  "break",
  "other",
] as const;

const WEEKDAY_OPTIONS = [
  { value: 0, label: "周日" },
  { value: 1, label: "周一" },
  { value: 2, label: "周二" },
  { value: 3, label: "周三" },
  { value: 4, label: "周四" },
  { value: 5, label: "周五" },
  { value: 6, label: "周六" },
] as const;

type PreviewOperation = AiPreview["operations"][number];

type AiPreviewOperationEditorProps = {
  index: number;
  operation: PreviewOperation;
  isSelected: boolean;
  isDraftChanged: boolean;
  isSaving: boolean;
  onToggleSelected: (checked: boolean) => void;
  onRemove: () => void;
  onUpdateDraft: (
    updater: (current: PreviewOperation) => PreviewOperation
  ) => void;
  onSaveFieldEdits: () => void;
};

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function formatTimeValue(hour: number, minute: number) {
  return `${pad2(hour)}:${pad2(minute)}`;
}

function formatTimeWithSecondsValue(
  hour: number,
  minute: number,
  second: number
) {
  return `${pad2(hour)}:${pad2(minute)}:${pad2(second)}`;
}

function parseTimeValue(value: string) {
  const match = value.match(/^(\d{2}):(\d{2})$/);
  if (!match) return null;

  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;

  return { hour, minute };
}

function parseTimeWithSecondsValue(value: string) {
  const match = value.match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;

  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const second = Number(match[3] ?? "0");
  if (
    !Number.isFinite(hour) ||
    !Number.isFinite(minute) ||
    !Number.isFinite(second)
  ) {
    return null;
  }

  if (
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59 ||
    second < 0 ||
    second > 59
  ) {
    return null;
  }

  return { hour, minute, second };
}

export function AiPreviewOperationEditor({
  index,
  operation,
  isSelected,
  isDraftChanged,
  isSaving,
  onToggleSelected,
  onRemove,
  onUpdateDraft,
  onSaveFieldEdits,
}: AiPreviewOperationEditorProps) {
  const renderSaveButton = () => (
    <div className="flex items-end">
      <Button
        size="sm"
        variant="outline"
        onClick={onSaveFieldEdits}
        disabled={isSaving || !isDraftChanged}
      >
        保存字段
      </Button>
    </div>
  );

  const renderFields = () => {
    switch (operation.kind) {
      case "addContest":
        return (
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <div className="space-y-2">
              <Label>日期</Label>
              <Input
                type="date"
                value={operation.data.date}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addContest"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            date: event.target.value,
                          },
                        }
                  )
                }
              />
            </div>
            <div className="space-y-2">
              <Label>平台</Label>
              <Input
                value={operation.data.platform}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addContest"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            platform: event.target.value,
                          },
                        }
                  )
                }
              />
            </div>
            <div className="space-y-2">
              <Label>类型</Label>
              <Input
                value={operation.data.type}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addContest"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            type: event.target.value,
                          },
                        }
                  )
                }
              />
            </div>
            <div className="space-y-2">
              <Label>解题数</Label>
              <Input
                type="number"
                min={0}
                max={100}
                value={operation.data.solved}
                onChange={event =>
                  onUpdateDraft(current => {
                    if (current.kind !== "addContest") return current;
                    return {
                      ...current,
                      data: {
                        ...current.data,
                        solved: Number(event.target.value || 0),
                      },
                    };
                  })
                }
              />
            </div>
            <div className="space-y-2">
              <Label>赛前分</Label>
              <Input
                type="number"
                min={0}
                max={10000}
                value={operation.data.ratingBefore}
                onChange={event =>
                  onUpdateDraft(current => {
                    if (current.kind !== "addContest") return current;
                    const ratingBefore = Number(event.target.value || 0);
                    return {
                      ...current,
                      data: {
                        ...current.data,
                        ratingBefore,
                        ratingChange: current.data.ratingAfter - ratingBefore,
                      },
                    };
                  })
                }
              />
            </div>
            <div className="space-y-2">
              <Label>赛后分</Label>
              <Input
                type="number"
                min={0}
                max={10000}
                value={operation.data.ratingAfter}
                onChange={event =>
                  onUpdateDraft(current => {
                    if (current.kind !== "addContest") return current;
                    const ratingAfter = Number(event.target.value || 0);
                    return {
                      ...current,
                      data: {
                        ...current.data,
                        ratingAfter,
                        ratingChange: ratingAfter - current.data.ratingBefore,
                      },
                    };
                  })
                }
              />
            </div>
            <div className="space-y-2 lg:col-span-2">
              <Label>备注</Label>
              <Textarea
                value={operation.data.notes ?? ""}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addContest"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            notes: event.target.value,
                          },
                        }
                  )
                }
                rows={3}
              />
            </div>
            {renderSaveButton()}
          </div>
        );
      case "addProblem":
        return (
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <div className="space-y-2">
              <Label>日期</Label>
              <Input
                type="date"
                value={operation.data.date}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addProblem"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            date: event.target.value,
                          },
                        }
                  )
                }
              />
            </div>
            <div className="space-y-2">
              <Label>状态</Label>
              <Select
                value={operation.data.status}
                onValueChange={value =>
                  onUpdateDraft(current =>
                    current.kind !== "addProblem"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            status: value,
                          },
                        }
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PROBLEM_STATUS_OPTIONS.map(status => (
                    <SelectItem key={status} value={status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 lg:col-span-2">
              <Label>标题</Label>
              <Input
                value={operation.data.title}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addProblem"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            title: event.target.value,
                          },
                        }
                  )
                }
              />
            </div>
            <div className="space-y-2 lg:col-span-2">
              <Label>链接</Label>
              <Input
                value={operation.data.link ?? ""}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addProblem"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            link: event.target.value,
                          },
                        }
                  )
                }
              />
            </div>
            <div className="space-y-2">
              <Label>难度</Label>
              <Input
                type="number"
                min={0}
                max={10000}
                value={operation.data.difficulty}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addProblem"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            difficulty: Number(event.target.value || 0),
                          },
                        }
                  )
                }
              />
            </div>
            <div className="space-y-2">
              <Label>标签</Label>
              <Input
                value={operation.data.tags.join(", ")}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addProblem"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            tags: event.target.value
                              .split(",")
                              .map(tag => tag.trim())
                              .filter(Boolean),
                          },
                        }
                  )
                }
                placeholder="用逗号分隔多个标签"
              />
            </div>
            <div className="space-y-2 lg:col-span-2">
              <Label>备注</Label>
              <Textarea
                value={operation.data.notes ?? ""}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addProblem"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            notes: event.target.value,
                          },
                        }
                  )
                }
                rows={3}
              />
            </div>
            {renderSaveButton()}
          </div>
        );
      case "setDailyGoal":
        return (
          <div className="mt-3 grid gap-3 lg:grid-cols-[180px_180px_auto]">
            <div className="space-y-2">
              <Label>日期</Label>
              <Input
                type="date"
                value={operation.data.date}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "setDailyGoal"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            date: event.target.value,
                          },
                        }
                  )
                }
              />
            </div>
            <div className="space-y-2">
              <Label>目标题数</Label>
              <Input
                type="number"
                min={0}
                max={100}
                value={operation.data.targetProblems}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "setDailyGoal"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            targetProblems: Number(event.target.value || 0),
                          },
                        }
                  )
                }
              />
            </div>
            {renderSaveButton()}
          </div>
        );
      case "addPomodoroSession":
        return (
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <div className="space-y-2">
              <Label>日期</Label>
              <Input
                type="date"
                value={operation.data.date}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addPomodoroSession"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            date: event.target.value,
                          },
                        }
                  )
                }
              />
            </div>
            <div className="space-y-2">
              <Label>开始时间</Label>
              <Input
                type="time"
                step={1}
                value={operation.data.startTime}
                onChange={event => {
                  const parsed = parseTimeWithSecondsValue(event.target.value);
                  if (!parsed) return;
                  onUpdateDraft(current =>
                    current.kind !== "addPomodoroSession"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            startTime: formatTimeWithSecondsValue(
                              parsed.hour,
                              parsed.minute,
                              parsed.second
                            ),
                          },
                        }
                  );
                }}
              />
            </div>
            <div className="space-y-2">
              <Label>时长（分钟）</Label>
              <Input
                type="number"
                min={1}
                max={480}
                value={operation.data.duration}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addPomodoroSession"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            duration: Number(event.target.value || 0),
                          },
                        }
                  )
                }
              />
            </div>
            <div className="space-y-2">
              <Label>分类</Label>
              <Select
                value={operation.data.category}
                onValueChange={value =>
                  onUpdateDraft(current =>
                    current.kind !== "addPomodoroSession"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            category: value,
                          },
                        }
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {POMODORO_CATEGORY_OPTIONS.map(category => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 lg:col-span-2">
              <Label>任务备注</Label>
              <Input
                value={operation.data.taskNote ?? ""}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addPomodoroSession"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            taskNote: event.target.value,
                          },
                        }
                  )
                }
              />
            </div>
            <div className="flex items-center gap-3">
              <Checkbox
                checked={operation.data.completed}
                onCheckedChange={checked =>
                  onUpdateDraft(current =>
                    current.kind !== "addPomodoroSession"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            completed: checked === true,
                          },
                        }
                  )
                }
              />
              <Label>已完成</Label>
            </div>
            {renderSaveButton()}
          </div>
        );
      case "addSleepRecord":
        return (
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <div className="space-y-2">
              <Label>日期</Label>
              <Input
                type="date"
                value={operation.data.date}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addSleepRecord"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            date: event.target.value,
                          },
                        }
                  )
                }
              />
            </div>
            <div className="space-y-2">
              <Label>睡眠质量</Label>
              <Input
                type="number"
                min={1}
                max={5}
                value={operation.data.quality}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addSleepRecord"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            quality: Number(event.target.value || 0),
                          },
                        }
                  )
                }
              />
            </div>
            <div className="space-y-2">
              <Label>入睡时间</Label>
              <Input
                type="time"
                step={60}
                value={operation.data.bedTime}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addSleepRecord"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            bedTime: event.target.value,
                          },
                        }
                  )
                }
              />
            </div>
            <div className="space-y-2">
              <Label>起床时间</Label>
              <Input
                type="time"
                step={60}
                value={operation.data.wakeTime}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addSleepRecord"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            wakeTime: event.target.value,
                          },
                        }
                  )
                }
              />
            </div>
            <div className="space-y-2">
              <Label>午睡（分钟）</Label>
              <Input
                type="number"
                min={0}
                max={600}
                value={operation.data.napMinutes}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addSleepRecord"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            napMinutes: Number(event.target.value || 0),
                          },
                        }
                  )
                }
              />
            </div>
            {renderSaveButton()}
          </div>
        );
      case "addCustomRecord":
        return (
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <div className="space-y-2">
              <Label>日期</Label>
              <Input
                type="date"
                value={operation.data.date}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addCustomRecord"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            date: event.target.value,
                          },
                        }
                  )
                }
              />
            </div>
            <div className="space-y-2">
              <Label>记录类型</Label>
              <Input
                value={operation.data.recordType}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addCustomRecord"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            recordType: event.target.value,
                          },
                        }
                  )
                }
              />
            </div>
            <div className="space-y-2 lg:col-span-2">
              <Label>标题</Label>
              <Input
                value={operation.data.title}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addCustomRecord"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            title: event.target.value,
                          },
                        }
                  )
                }
              />
            </div>
            <div className="space-y-2">
              <Label>数值</Label>
              <Input
                type="number"
                value={operation.data.value ?? ""}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addCustomRecord"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            value:
                              event.target.value.trim() === ""
                                ? null
                                : Number(event.target.value),
                          },
                        }
                  )
                }
              />
            </div>
            <div className="space-y-2">
              <Label>单位</Label>
              <Input
                value={operation.data.unit ?? ""}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addCustomRecord"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            unit: event.target.value,
                          },
                        }
                  )
                }
              />
            </div>
            <div className="space-y-2 lg:col-span-2">
              <Label>标签</Label>
              <Input
                value={operation.data.tags.join(", ")}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addCustomRecord"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            tags: event.target.value
                              .split(",")
                              .map(tag => tag.trim())
                              .filter(Boolean),
                          },
                        }
                  )
                }
                placeholder="用逗号分隔多个标签"
              />
            </div>
            <div className="space-y-2 lg:col-span-2">
              <Label>备注</Label>
              <Textarea
                value={operation.data.notes ?? ""}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addCustomRecord"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            notes: event.target.value,
                          },
                        }
                  )
                }
                rows={3}
              />
            </div>
            {renderSaveButton()}
          </div>
        );
      case "addScheduleBlock":
        return (
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <div className="space-y-2">
              <Label>标题</Label>
              <Input
                value={operation.data.title}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addScheduleBlock"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            title: event.target.value,
                          },
                        }
                  )
                }
              />
            </div>
            <div className="space-y-2">
              <Label>分类</Label>
              <Select
                value={operation.data.category}
                onValueChange={value =>
                  onUpdateDraft(current =>
                    current.kind !== "addScheduleBlock"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            category: value,
                          },
                        }
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SCHEDULE_CATEGORY_OPTIONS.map(category => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>星期</Label>
              <Select
                value={String(operation.data.dayOfWeek)}
                onValueChange={value =>
                  onUpdateDraft(current =>
                    current.kind !== "addScheduleBlock"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            dayOfWeek: Number(value),
                          },
                        }
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WEEKDAY_OPTIONS.map(day => (
                    <SelectItem key={day.value} value={String(day.value)}>
                      {day.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>颜色</Label>
              <Input
                type="color"
                value={operation.data.color ?? "#4f46e5"}
                onChange={event =>
                  onUpdateDraft(current =>
                    current.kind !== "addScheduleBlock"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            color: event.target.value,
                          },
                        }
                  )
                }
              />
            </div>
            <div className="space-y-2">
              <Label>开始时间</Label>
              <Input
                type="time"
                step={60}
                value={formatTimeValue(
                  operation.data.startHour,
                  operation.data.startMinute
                )}
                onChange={event => {
                  const parsed = parseTimeValue(event.target.value);
                  if (!parsed) return;
                  onUpdateDraft(current =>
                    current.kind !== "addScheduleBlock"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            startHour: parsed.hour,
                            startMinute: parsed.minute,
                          },
                        }
                  );
                }}
              />
            </div>
            <div className="space-y-2">
              <Label>结束时间</Label>
              <Input
                type="time"
                step={60}
                value={formatTimeValue(
                  operation.data.endHour,
                  operation.data.endMinute
                )}
                onChange={event => {
                  const parsed = parseTimeValue(event.target.value);
                  if (!parsed) return;
                  onUpdateDraft(current =>
                    current.kind !== "addScheduleBlock"
                      ? current
                      : {
                          ...current,
                          data: {
                            ...current.data,
                            endHour: parsed.hour,
                            endMinute: parsed.minute,
                          },
                        }
                  );
                }}
              />
            </div>
            {renderSaveButton()}
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="rounded-xl border border-border/60 bg-background/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <Checkbox
            checked={isSelected}
            onCheckedChange={checked => onToggleSelected(checked === true)}
          />
          <p className="text-sm font-medium">{describeOperation(operation)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{operation.kind}</Badge>
          <Badge variant="outline">#{index + 1}</Badge>
          <Button
            size="sm"
            variant="ghost"
            onClick={onRemove}
            disabled={isSaving}
          >
            移除
          </Button>
        </div>
      </div>
      {renderFields()}
      <pre className="mt-3 overflow-x-auto whitespace-pre-wrap text-xs text-muted-foreground">
        {JSON.stringify(operation.data, null, 2)}
      </pre>
    </div>
  );
}
