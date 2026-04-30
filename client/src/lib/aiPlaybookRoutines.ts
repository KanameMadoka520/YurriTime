import type { AiPlaybookAction } from "./aiActionRegistry";

export const AI_PLAYBOOK_ROUTINES_KEY = "ai-playbook-routines-v1";
export const AI_PLAYBOOK_ROUTINE_PROGRESS_KEY =
  "ai-playbook-routine-progress-v1";

export type AiPlaybookRoutine = {
  id: string;
  label: string;
  description: string;
  actionIds: string[];
  enabled: boolean;
  category?: AiPlaybookRoutineCategory;
  cadence?: AiPlaybookRoutineCadence;
  priority?: AiPlaybookRoutinePriority;
  archived?: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AiPlaybookRoutineCategory =
  | "daily"
  | "weekly"
  | "file"
  | "project"
  | "custom";

export type AiPlaybookRoutineCadence =
  | "daily"
  | "weekdays"
  | "weekly"
  | "manual";

export type AiPlaybookRoutinePriority = "low" | "normal" | "high";

export type AiPlaybookRoutineInput = {
  id?: string;
  label?: string | null;
  description?: string | null;
  actionIds?: readonly string[] | null;
  enabled?: boolean;
  category?: AiPlaybookRoutineCategory | "" | null;
  cadence?: AiPlaybookRoutineCadence | "" | null;
  priority?: AiPlaybookRoutinePriority | "" | null;
  archived?: boolean;
};

export type AiPlaybookRoutineWithActions = AiPlaybookRoutine & {
  actions: AiPlaybookAction[];
};

export type AiPlaybookRoutineProgressEntry = {
  routineId: string;
  actionId: string;
  localDate: string;
  completedAt: string;
};

export type AiPlaybookRoutineProgressSummary = {
  routine: AiPlaybookRoutineWithActions;
  localDate: string;
  completedActionIds: string[];
  completedCount: number;
  totalCount: number;
  isComplete: boolean;
  nextAction: AiPlaybookAction | null;
};

export type AiPlaybookRoutineMomentumDay = {
  localDate: string;
  completedCount: number;
  totalCount: number;
  isComplete: boolean;
};

export type AiPlaybookRoutineMomentum = {
  routine: AiPlaybookRoutineWithActions;
  days: AiPlaybookRoutineMomentumDay[];
  completionRate: number;
  completedDays: number;
  currentStreakDays: number;
  bestStreakDays: number;
};

export type AiPlaybookRoutineDueState =
  | "due"
  | "upcoming"
  | "manual"
  | "not_due"
  | "complete";

export type AiPlaybookRoutineScheduleItem = {
  routine: AiPlaybookRoutineWithActions;
  localDate: string;
  dueState: AiPlaybookRoutineDueState;
  dueLabel: string;
  dueReason: string;
  completedCount: number;
  totalCount: number;
  nextAction: AiPlaybookAction | null;
};

export type AiPlaybookRoutineMaintenanceSignal = {
  routineId: string;
  routineLabel: string;
  level: "success" | "info" | "warning";
  label: string;
  message: string;
};

export type AiPlaybookRoutineHealthLevel =
  | "excellent"
  | "healthy"
  | "attention"
  | "stale";

export type AiPlaybookRoutineHealthItem = {
  routine: AiPlaybookRoutineWithActions;
  score: number;
  level: AiPlaybookRoutineHealthLevel;
  levelLabel: string;
  summary: string;
  reasons: string[];
  suggestions: string[];
};

export type AiPlaybookRoutineMaintenancePlanSeverity =
  | "critical"
  | "attention"
  | "stable";

export type AiPlaybookRoutineMaintenancePlanAction =
  | "trim"
  | "recover"
  | "observe"
  | "keep";

export type AiPlaybookRoutineMaintenancePlan = {
  routineId: string;
  routineLabel: string;
  healthScore: number;
  healthLevel: AiPlaybookRoutineHealthLevel;
  healthLevelLabel: string;
  severity: AiPlaybookRoutineMaintenancePlanSeverity;
  severityLabel: string;
  action: AiPlaybookRoutineMaintenancePlanAction;
  actionLabel: string;
  summary: string;
  reasons: string[];
  checklist: string[];
};

export type AiPlaybookRoutineDiagnostic = {
  routineId: string;
  routineLabel: string;
  status: "ok" | "warning";
  missingActionIds: string[];
  availableActionCount: number;
  totalActionCount: number;
  message: string;
};

export type AiPlaybookRoutineImportPreview = {
  status: "empty" | "valid" | "invalid";
  routines: AiPlaybookRoutine[];
  message: string;
};

function hasOwnInputField(
  input: AiPlaybookRoutineInput,
  field: keyof AiPlaybookRoutineInput
) {
  return Object.prototype.hasOwnProperty.call(input, field);
}

export const AI_PLAYBOOK_ROUTINE_CATEGORIES: ReadonlyArray<{
  id: AiPlaybookRoutineCategory;
  label: string;
}> = [
  { id: "daily", label: "日常" },
  { id: "weekly", label: "周例" },
  { id: "file", label: "文件" },
  { id: "project", label: "项目" },
  { id: "custom", label: "自定义" },
];

export const AI_PLAYBOOK_ROUTINE_CADENCES: ReadonlyArray<{
  id: AiPlaybookRoutineCadence;
  label: string;
}> = [
  { id: "daily", label: "每天" },
  { id: "weekdays", label: "工作日" },
  { id: "weekly", label: "每周" },
  { id: "manual", label: "手动" },
];

export const AI_PLAYBOOK_ROUTINE_PRIORITIES: ReadonlyArray<{
  id: AiPlaybookRoutinePriority;
  label: string;
}> = [
  { id: "high", label: "高优先级" },
  { id: "normal", label: "普通" },
  { id: "low", label: "低优先级" },
];

const MAX_AI_PLAYBOOK_ROUTINES = 10;
const MAX_AI_PLAYBOOK_ROUTINE_ACTIONS = 6;
const MAX_AI_PLAYBOOK_ROUTINE_LABEL_LENGTH = 48;
const MAX_AI_PLAYBOOK_ROUTINE_DESCRIPTION_LENGTH = 140;
const MAX_AI_PLAYBOOK_ROUTINE_PROGRESS_ENTRIES = 120;
const MAX_AI_PLAYBOOK_ROUTINE_PROGRESS_DAYS = 35;

const ROUTINE_CATEGORY_SET = new Set(
  AI_PLAYBOOK_ROUTINE_CATEGORIES.map(item => item.id)
);
const ROUTINE_CADENCE_SET = new Set(
  AI_PLAYBOOK_ROUTINE_CADENCES.map(item => item.id)
);
const ROUTINE_PRIORITY_SET = new Set(
  AI_PLAYBOOK_ROUTINE_PRIORITIES.map(item => item.id)
);

export const AI_PLAYBOOK_ROUTINE_TEMPLATES: ReadonlyArray<{
  id: string;
  label: string;
  description: string;
  input: AiPlaybookRoutineInput;
}> = [
  {
    id: "morning-start",
    label: "晨间启动",
    description: "先查趋势，再生成当天/本周规划。",
    input: {
      label: "晨间启动",
      description: "先查趋势，再生成当天/本周规划。",
      actionIds: ["quick-ai-memory", "quick-project-plan"],
      category: "daily",
      cadence: "daily",
      priority: "high",
    },
  },
  {
    id: "weekly-close",
    label: "周复盘收束",
    description: "先生成复盘，再检查提醒和恢复型工作流。",
    input: {
      label: "周复盘收束",
      description: "先生成复盘，再检查提醒和恢复型工作流。",
      actionIds: ["quick-ai-review", "quick-ai-alerts-now", "quick-ai-workflow"],
      category: "weekly",
      cadence: "weekly",
      priority: "normal",
    },
  },
  {
    id: "file-triage",
    label: "文件处理",
    description: "围绕最近文件做摘要、追问和项目草稿。",
    input: {
      label: "文件处理",
      description: "围绕最近文件做摘要、追问和项目草稿。",
      actionIds: [
        "quick-ai-file",
        "quick-file-question",
        "quick-file-project-draft",
      ],
      category: "file",
      cadence: "manual",
      priority: "normal",
    },
  },
];

function toDate(value: Date | string | null | undefined) {
  if (!value) return new Date();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function toIsoString(value: unknown) {
  if (typeof value !== "string" && !(value instanceof Date)) return "";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

function toLocalDateString(value: Date | string | null | undefined = new Date()) {
  const date = toDate(value);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function addLocalDays(localDate: string, deltaDays: number) {
  const [year, month, day] = localDate.split("-").map(Number);
  const date = new Date(year, month - 1, day + deltaDays);
  return toLocalDateString(date);
}

function getLocalWeekday(value: Date | string | null | undefined = new Date()) {
  return toDate(value).getDay();
}

function isLocalDateString(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function createRoutineId(now: Date | string | null | undefined = new Date()) {
  const timestamp = toDate(now).getTime().toString(36);
  const randomSuffix =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `ai-routine-${timestamp}-${randomSuffix}`;
}

function normalizeRoutineLabel(value: unknown) {
  const label = typeof value === "string" ? value.trim() : "";
  return (label || "AI 例程").slice(0, MAX_AI_PLAYBOOK_ROUTINE_LABEL_LENGTH);
}

function normalizeRoutineDescription(value: unknown) {
  return (typeof value === "string" ? value.trim() : "").slice(
    0,
    MAX_AI_PLAYBOOK_ROUTINE_DESCRIPTION_LENGTH
  );
}

function normalizeRoutineCategory(
  value: unknown
): AiPlaybookRoutineCategory | undefined {
  return typeof value === "string" &&
    ROUTINE_CATEGORY_SET.has(value as AiPlaybookRoutineCategory)
    ? (value as AiPlaybookRoutineCategory)
    : undefined;
}

function normalizeRoutineCadence(
  value: unknown
): AiPlaybookRoutineCadence | undefined {
  return typeof value === "string" &&
    ROUTINE_CADENCE_SET.has(value as AiPlaybookRoutineCadence)
    ? (value as AiPlaybookRoutineCadence)
    : undefined;
}

function normalizeRoutinePriority(
  value: unknown
): AiPlaybookRoutinePriority | undefined {
  return typeof value === "string" &&
    ROUTINE_PRIORITY_SET.has(value as AiPlaybookRoutinePriority)
    ? (value as AiPlaybookRoutinePriority)
    : undefined;
}

function withOptionalRoutineMetadata(
  routine: AiPlaybookRoutine
): AiPlaybookRoutine {
  const {
    category: _category,
    cadence: _cadence,
    priority: _priority,
    archived: _archived,
    ...baseRoutine
  } = routine;

  return {
    ...baseRoutine,
    ...(routine.category ? { category: routine.category } : {}),
    ...(routine.cadence ? { cadence: routine.cadence } : {}),
    ...(routine.priority ? { priority: routine.priority } : {}),
    ...(routine.archived ? { archived: true } : {}),
  };
}

function normalizeRoutineActionIds(
  value: unknown,
  options: {
    validIds?: readonly string[];
  } = {}
) {
  if (!Array.isArray(value)) return [];
  const validSet = options.validIds ? new Set(options.validIds) : null;
  const seen = new Set<string>();
  const actionIds: string[] = [];

  for (const item of value) {
    if (typeof item !== "string") continue;
    const actionId = item.trim();
    if (!actionId || seen.has(actionId)) continue;
    if (validSet && !validSet.has(actionId)) continue;
    seen.add(actionId);
    actionIds.push(actionId);
    if (actionIds.length >= MAX_AI_PLAYBOOK_ROUTINE_ACTIONS) break;
  }

  return actionIds;
}

function normalizeAiPlaybookRoutines(
  routines: unknown,
  options: {
    validIds?: readonly string[];
  } = {}
): AiPlaybookRoutine[] {
  if (!Array.isArray(routines)) return [];

  const normalized: AiPlaybookRoutine[] = [];
  const seen = new Set<string>();

  for (const item of routines) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Record<string, unknown>;
    const id = typeof candidate.id === "string" ? candidate.id.trim() : "";
    const createdAt = toIsoString(candidate.createdAt);
    const updatedAt = toIsoString(candidate.updatedAt);
    const actionIds = normalizeRoutineActionIds(candidate.actionIds, options);

    if (!id || seen.has(id)) continue;
    if (!createdAt || !updatedAt || actionIds.length === 0) continue;

    seen.add(id);
    normalized.push(
      withOptionalRoutineMetadata({
        id,
        label: normalizeRoutineLabel(candidate.label),
        description: normalizeRoutineDescription(candidate.description),
        actionIds,
        enabled: candidate.enabled !== false,
        category: normalizeRoutineCategory(candidate.category),
        cadence: normalizeRoutineCadence(candidate.cadence),
        priority: normalizeRoutinePriority(candidate.priority),
        archived: candidate.archived === true,
        createdAt,
        updatedAt,
      })
    );

    if (normalized.length >= MAX_AI_PLAYBOOK_ROUTINES) break;
  }

  return normalized;
}

function getRoutineActionPairSet(routines: readonly AiPlaybookRoutine[] = []) {
  if (routines.length === 0) return null;

  const pairs = new Set<string>();
  for (const routine of routines) {
    for (const actionId of routine.actionIds) {
      pairs.add(`${routine.id}:${actionId}`);
    }
  }
  return pairs;
}

function normalizeAiPlaybookRoutineProgress(
  progress: unknown,
  options: {
    validIds?: readonly string[];
    routines?: readonly AiPlaybookRoutine[];
    now?: Date | string | null;
  } = {}
): AiPlaybookRoutineProgressEntry[] {
  const entries = Array.isArray(progress)
    ? progress
    : progress &&
        typeof progress === "object" &&
        Array.isArray((progress as { entries?: unknown }).entries)
      ? (progress as { entries: unknown[] }).entries
      : [];
  const validSet = options.validIds ? new Set(options.validIds) : null;
  const routineActionPairSet = getRoutineActionPairSet(options.routines);
  const nowTime = toDate(options.now).getTime();
  const oldestAllowedTime =
    nowTime - MAX_AI_PLAYBOOK_ROUTINE_PROGRESS_DAYS * 24 * 60 * 60 * 1000;
  const deduped = new Map<string, AiPlaybookRoutineProgressEntry>();

  for (const item of entries) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Record<string, unknown>;
    const routineId =
      typeof candidate.routineId === "string" ? candidate.routineId.trim() : "";
    const actionId =
      typeof candidate.actionId === "string" ? candidate.actionId.trim() : "";
    const completedAt = toIsoString(candidate.completedAt);
    const completedAtTime = completedAt ? new Date(completedAt).getTime() : 0;
    const localDate = isLocalDateString(candidate.localDate)
      ? candidate.localDate
      : completedAt
        ? toLocalDateString(completedAt)
        : "";

    if (!routineId || !actionId || !completedAt || !localDate) continue;
    if (validSet && !validSet.has(actionId)) continue;
    if (
      routineActionPairSet &&
      !routineActionPairSet.has(`${routineId}:${actionId}`)
    ) {
      continue;
    }
    if (completedAtTime > 0 && completedAtTime < oldestAllowedTime) continue;

    const key = `${localDate}:${routineId}:${actionId}`;
    const current = deduped.get(key);
    if (
      !current ||
      new Date(current.completedAt).getTime() <= completedAtTime
    ) {
      deduped.set(key, {
        routineId,
        actionId,
        localDate,
        completedAt,
      });
    }
  }

  return Array.from(deduped.values())
    .sort((left, right) => right.completedAt.localeCompare(left.completedAt))
    .slice(0, MAX_AI_PLAYBOOK_ROUTINE_PROGRESS_ENTRIES);
}

export function parseAiPlaybookRoutines(
  raw: string | null | undefined,
  options: {
    validIds?: readonly string[];
  } = {}
) {
  if (!raw) return [];

  try {
    return normalizeAiPlaybookRoutines(JSON.parse(raw), options);
  } catch {
    return [];
  }
}

export function serializeAiPlaybookRoutines(
  routines: readonly AiPlaybookRoutine[],
  options: {
    validIds?: readonly string[];
  } = {}
) {
  return JSON.stringify(normalizeAiPlaybookRoutines([...routines], options));
}

export function parseAiPlaybookRoutineProgress(
  raw: string | null | undefined,
  options: {
    validIds?: readonly string[];
    routines?: readonly AiPlaybookRoutine[];
    now?: Date | string | null;
  } = {}
) {
  if (!raw) return [];

  try {
    return normalizeAiPlaybookRoutineProgress(JSON.parse(raw), options);
  } catch {
    return [];
  }
}

export function serializeAiPlaybookRoutineProgress(
  progress: readonly AiPlaybookRoutineProgressEntry[],
  options: {
    validIds?: readonly string[];
    routines?: readonly AiPlaybookRoutine[];
    now?: Date | string | null;
  } = {}
) {
  return JSON.stringify(
    normalizeAiPlaybookRoutineProgress([...progress], options)
  );
}

export function upsertAiPlaybookRoutine(
  current: readonly AiPlaybookRoutine[],
  input: AiPlaybookRoutineInput,
  options: {
    validIds?: readonly string[];
    now?: Date | string | null;
  } = {}
) {
  const actionIds = normalizeRoutineActionIds(input.actionIds, options);
  if (actionIds.length === 0) {
    return normalizeAiPlaybookRoutines([...current], options);
  }

  const nowIso = toDate(options.now).toISOString();
  const currentRoutines = normalizeAiPlaybookRoutines([...current], options);
  const inputId = input.id?.trim();
  const existing = inputId
    ? currentRoutines.find(routine => routine.id === inputId)
    : null;
  const hasCategoryInput = hasOwnInputField(input, "category");
  const hasCadenceInput = hasOwnInputField(input, "cadence");
  const hasPriorityInput = hasOwnInputField(input, "priority");
  const nextRoutine: AiPlaybookRoutine = {
    id: existing?.id ?? createRoutineId(options.now),
    label: normalizeRoutineLabel(input.label),
    description: normalizeRoutineDescription(input.description),
    actionIds,
    enabled: input.enabled ?? existing?.enabled ?? true,
    category: hasCategoryInput
      ? normalizeRoutineCategory(input.category)
      : existing?.category,
    cadence: hasCadenceInput
      ? normalizeRoutineCadence(input.cadence)
      : existing?.cadence,
    priority: hasPriorityInput
      ? normalizeRoutinePriority(input.priority)
      : existing?.priority,
    archived: input.archived ?? existing?.archived,
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };

  return normalizeAiPlaybookRoutines(
    [
      withOptionalRoutineMetadata(nextRoutine),
      ...currentRoutines.filter(routine => routine.id !== nextRoutine.id),
    ],
    options
  );
}

export function toggleAiPlaybookRoutine(
  current: readonly AiPlaybookRoutine[],
  routineId: string,
  options: {
    validIds?: readonly string[];
    now?: Date | string | null;
  } = {}
) {
  const normalizedRoutineId = routineId.trim();
  const nowIso = toDate(options.now).toISOString();

  return normalizeAiPlaybookRoutines(
    current.map(routine =>
      routine.id === normalizedRoutineId
        ? { ...routine, enabled: !routine.enabled, updatedAt: nowIso }
        : routine
    ),
    options
  );
}

export function deleteAiPlaybookRoutine(
  current: readonly AiPlaybookRoutine[],
  routineId: string,
  options: {
    validIds?: readonly string[];
  } = {}
) {
  const normalizedRoutineId = routineId.trim();
  return normalizeAiPlaybookRoutines(
    current.filter(routine => routine.id !== normalizedRoutineId),
    options
  );
}

export function mergeAiPlaybookRoutines(
  current: readonly AiPlaybookRoutine[],
  incoming: readonly AiPlaybookRoutine[],
  options: {
    validIds?: readonly string[];
  } = {}
) {
  const incomingIds = new Set(incoming.map(routine => routine.id));
  return normalizeAiPlaybookRoutines(
    [
      ...incoming,
      ...current.filter(routine => !incomingIds.has(routine.id)),
    ],
    options
  );
}

export function moveAiPlaybookRoutine(
  current: readonly AiPlaybookRoutine[],
  routineId: string,
  direction: "up" | "down",
  options: {
    validIds?: readonly string[];
    now?: Date | string | null;
  } = {}
) {
  const normalizedRoutineId = routineId.trim();
  const currentRoutines = normalizeAiPlaybookRoutines([...current], options);
  const index = currentRoutines.findIndex(
    routine => routine.id === normalizedRoutineId
  );
  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || targetIndex < 0 || targetIndex >= currentRoutines.length) {
    return currentRoutines;
  }

  const nextRoutines = [...currentRoutines];
  const [routine] = nextRoutines.splice(index, 1);
  nextRoutines.splice(targetIndex, 0, {
    ...routine,
    updatedAt: toDate(options.now).toISOString(),
  });
  return normalizeAiPlaybookRoutines(nextRoutines, options);
}

export function duplicateAiPlaybookRoutine(
  current: readonly AiPlaybookRoutine[],
  routineId: string,
  options: {
    validIds?: readonly string[];
    now?: Date | string | null;
  } = {}
) {
  const normalizedRoutineId = routineId.trim();
  const currentRoutines = normalizeAiPlaybookRoutines([...current], options);
  const source = currentRoutines.find(
    routine => routine.id === normalizedRoutineId
  );
  if (!source) return currentRoutines;

  const nowIso = toDate(options.now).toISOString();
  return normalizeAiPlaybookRoutines(
    [
      withOptionalRoutineMetadata({
        ...source,
        id: createRoutineId(options.now),
        label: `${source.label} 副本`.slice(
          0,
          MAX_AI_PLAYBOOK_ROUTINE_LABEL_LENGTH
        ),
        archived: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      }),
      ...currentRoutines,
    ],
    options
  );
}

export function toggleAiPlaybookRoutineArchived(
  current: readonly AiPlaybookRoutine[],
  routineId: string,
  options: {
    validIds?: readonly string[];
    now?: Date | string | null;
  } = {}
) {
  const normalizedRoutineId = routineId.trim();
  const nowIso = toDate(options.now).toISOString();

  return normalizeAiPlaybookRoutines(
    current.map(routine =>
      routine.id === normalizedRoutineId
        ? withOptionalRoutineMetadata({
            ...routine,
            archived: !routine.archived,
            updatedAt: nowIso,
          })
        : routine
    ),
    options
  );
}

export function previewAiPlaybookRoutinesImport(
  raw: string,
  options: {
    validIds?: readonly string[];
  } = {}
): AiPlaybookRoutineImportPreview {
  if (!raw.trim()) {
    return {
      status: "empty",
      routines: [],
      message: "粘贴导出的 AI 例程 JSON 后可以先预览。",
    };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return {
        status: "invalid",
        routines: [],
        message: "导入内容必须是 AI 例程数组 JSON。",
      };
    }

    const routines = normalizeAiPlaybookRoutines(parsed, options);
    if (routines.length === 0) {
      return {
        status: "invalid",
        routines: [],
        message: "没有可导入的有效 AI 例程，请检查动作、时间戳和字段格式。",
      };
    }

    return {
      status: "valid",
      routines,
      message: `可导入 ${routines.length} 个 AI 例程。导入只会更新快捷入口，不会批量执行动作。`,
    };
  } catch {
    return {
      status: "invalid",
      routines: [],
      message: "导入内容不是合法 JSON。",
    };
  }
}

export function listAiPlaybookRoutineActions(
  routine: AiPlaybookRoutine,
  actions: readonly AiPlaybookAction[]
) {
  const actionById = new Map(actions.map(action => [action.id, action]));
  return routine.actionIds
    .map(actionId => actionById.get(actionId))
    .filter((action): action is AiPlaybookAction => Boolean(action));
}

export function listEnabledAiPlaybookRoutines(
  routines: readonly AiPlaybookRoutine[],
  actions: readonly AiPlaybookAction[]
): AiPlaybookRoutineWithActions[] {
  return routines
    .filter(routine => routine.enabled && !routine.archived)
    .map(routine => ({
      ...routine,
      actions: listAiPlaybookRoutineActions(routine, actions),
    }))
    .filter(routine => routine.actions.length > 0);
}

export function getAiPlaybookRoutineCategoryLabel(
  value: AiPlaybookRoutineCategory | null | undefined
) {
  return (
    AI_PLAYBOOK_ROUTINE_CATEGORIES.find(item => item.id === value)?.label ??
    "未分类"
  );
}

export function getAiPlaybookRoutineCadenceLabel(
  value: AiPlaybookRoutineCadence | null | undefined
) {
  return (
    AI_PLAYBOOK_ROUTINE_CADENCES.find(item => item.id === value)?.label ??
    "未设置节奏"
  );
}

export function getAiPlaybookRoutinePriorityLabel(
  value: AiPlaybookRoutinePriority | null | undefined
) {
  return (
    AI_PLAYBOOK_ROUTINE_PRIORITIES.find(item => item.id === value)?.label ??
    "普通"
  );
}

export function completeAiPlaybookRoutineStep(
  current: readonly AiPlaybookRoutineProgressEntry[],
  routineId: string,
  actionId: string,
  options: {
    validIds?: readonly string[];
    routines?: readonly AiPlaybookRoutine[];
    now?: Date | string | null;
  } = {}
) {
  const normalizedRoutineId = routineId.trim();
  const normalizedActionId = actionId.trim();
  if (!normalizedRoutineId || !normalizedActionId) {
    return normalizeAiPlaybookRoutineProgress([...current], options);
  }

  const completedAt = toDate(options.now).toISOString();
  const localDate = toLocalDateString(options.now);
  return normalizeAiPlaybookRoutineProgress(
    [
      {
        routineId: normalizedRoutineId,
        actionId: normalizedActionId,
        localDate,
        completedAt,
      },
      ...current.filter(
        item =>
          item.localDate !== localDate ||
          item.routineId !== normalizedRoutineId ||
          item.actionId !== normalizedActionId
      ),
    ],
    options
  );
}

export function resetAiPlaybookRoutineProgressForDate(
  current: readonly AiPlaybookRoutineProgressEntry[],
  options: {
    routineId?: string | null;
    localDate?: string | null;
    now?: Date | string | null;
    validIds?: readonly string[];
    routines?: readonly AiPlaybookRoutine[];
  } = {}
) {
  const localDate = options.localDate?.trim() || toLocalDateString(options.now);
  const routineId = options.routineId?.trim() || null;
  return normalizeAiPlaybookRoutineProgress(
    current.filter(item => {
      if (item.localDate !== localDate) return true;
      if (routineId && item.routineId !== routineId) return true;
      return false;
    }),
    options
  );
}

export function getAiPlaybookRoutineProgressSummaries(
  routines: readonly AiPlaybookRoutineWithActions[],
  progress: readonly AiPlaybookRoutineProgressEntry[],
  options: {
    now?: Date | string | null;
  } = {}
): AiPlaybookRoutineProgressSummary[] {
  const localDate = toLocalDateString(options.now);
  return routines.map(routine => {
    const completedActionIds = routine.actions
      .filter(action =>
        progress.some(
          item =>
            item.localDate === localDate &&
            item.routineId === routine.id &&
            item.actionId === action.id
        )
      )
      .map(action => action.id);
    const completedSet = new Set(completedActionIds);
    const nextAction =
      routine.actions.find(action => !completedSet.has(action.id)) ?? null;

    return {
      routine,
      localDate,
      completedActionIds,
      completedCount: completedActionIds.length,
      totalCount: routine.actions.length,
      isComplete:
        routine.actions.length > 0 &&
        completedActionIds.length >= routine.actions.length,
      nextAction,
    };
  });
}

export function getAiPlaybookRoutineMomentum(
  routines: readonly AiPlaybookRoutineWithActions[],
  progress: readonly AiPlaybookRoutineProgressEntry[],
  options: {
    now?: Date | string | null;
    days?: number;
  } = {}
): AiPlaybookRoutineMomentum[] {
  const dayCount = Math.max(1, Math.min(Math.floor(options.days ?? 7), 31));
  const endDate = toLocalDateString(options.now);
  const localDates = Array.from({ length: dayCount }, (_item, index) =>
    addLocalDays(endDate, index - dayCount + 1)
  );

  return routines.map(routine => {
    const days = localDates.map(localDate => {
      const completedCount = routine.actions.filter(action =>
        progress.some(
          item =>
            item.localDate === localDate &&
            item.routineId === routine.id &&
            item.actionId === action.id
        )
      ).length;
      const totalCount = routine.actions.length;
      return {
        localDate,
        completedCount,
        totalCount,
        isComplete: totalCount > 0 && completedCount >= totalCount,
      };
    });
    let bestStreakDays = 0;
    let runningStreakDays = 0;

    for (const day of days) {
      if (day.isComplete) {
        runningStreakDays += 1;
        bestStreakDays = Math.max(bestStreakDays, runningStreakDays);
      } else {
        runningStreakDays = 0;
      }
    }

    const currentStreakBreakIndex = [...days]
      .reverse()
      .findIndex(day => !day.isComplete);
    const currentStreakDays =
      currentStreakBreakIndex === -1 ? days.length : currentStreakBreakIndex;
    const completedDays = days.filter(day => day.isComplete).length;

    return {
      routine,
      days,
      completionRate: completedDays / days.length,
      completedDays,
      currentStreakDays:
        currentStreakDays === -1 ? days.length : currentStreakDays,
      bestStreakDays,
    };
  });
}

function getRoutinePriorityRank(
  priority: AiPlaybookRoutinePriority | null | undefined
) {
  if (priority === "high") return 3;
  if (priority === "low") return 1;
  return 2;
}

function getRoutineDueRank(state: AiPlaybookRoutineDueState) {
  if (state === "due") return 0;
  if (state === "upcoming") return 1;
  if (state === "manual") return 2;
  if (state === "not_due") return 3;
  return 4;
}

function getRoutineDueStatus(
  summary: AiPlaybookRoutineProgressSummary,
  now: Date | string | null | undefined
): Pick<
  AiPlaybookRoutineScheduleItem,
  "dueState" | "dueLabel" | "dueReason"
> {
  if (summary.isComplete) {
    return {
      dueState: "complete",
      dueLabel: "今日已完成",
      dueReason: "今日清单已完成。",
    };
  }

  const weekday = getLocalWeekday(now);
  const cadence = summary.routine.cadence ?? "manual";
  if (cadence === "daily") {
    return {
      dueState: "due",
      dueLabel: "今日应处理",
      dueReason: "每天节奏，今天还有未完成步骤。",
    };
  }
  if (cadence === "weekdays") {
    return weekday >= 1 && weekday <= 5
      ? {
          dueState: "due",
          dueLabel: "今日应处理",
          dueReason: "工作日节奏，今天还有未完成步骤。",
        }
      : {
          dueState: "not_due",
          dueLabel: "今天不强制",
          dueReason: "工作日节奏，周末不强制。",
        };
  }
  if (cadence === "weekly") {
    return weekday === 0 || weekday >= 5
      ? {
          dueState: "due",
          dueLabel: "今日应处理",
          dueReason: "周例节奏，周五到周日适合收束。",
        }
      : {
          dueState: "upcoming",
          dueLabel: "本周稍后",
          dueReason: "周例节奏，本周稍后再处理也可以。",
        };
  }
  return {
    dueState: "manual",
    dueLabel: "手动按需",
    dueReason: "手动节奏，按上下文需要再打开。",
  };
}

export function getAiPlaybookRoutineScheduleItems(
  summaries: readonly AiPlaybookRoutineProgressSummary[],
  options: {
    now?: Date | string | null;
  } = {}
): AiPlaybookRoutineScheduleItem[] {
  const localDate = toLocalDateString(options.now);
  return summaries
    .map(summary => {
      const dueStatus = getRoutineDueStatus(summary, options.now);
      return {
        routine: summary.routine,
        localDate,
        ...dueStatus,
        completedCount: summary.completedCount,
        totalCount: summary.totalCount,
        nextAction: summary.nextAction,
      };
    })
    .sort((left, right) => {
      const dueDelta =
        getRoutineDueRank(left.dueState) - getRoutineDueRank(right.dueState);
      if (dueDelta !== 0) return dueDelta;
      const priorityDelta =
        getRoutinePriorityRank(right.routine.priority) -
        getRoutinePriorityRank(left.routine.priority);
      if (priorityDelta !== 0) return priorityDelta;
      return summaries.findIndex(item => item.routine.id === left.routine.id) -
        summaries.findIndex(item => item.routine.id === right.routine.id);
    });
}

export function getAiPlaybookRoutineMaintenanceSignals(
  scheduleItems: readonly AiPlaybookRoutineScheduleItem[],
  momentum: readonly AiPlaybookRoutineMomentum[] = []
): AiPlaybookRoutineMaintenanceSignal[] {
  const momentumByRoutineId = new Map(
    momentum.map(item => [item.routine.id, item])
  );
  const signals: AiPlaybookRoutineMaintenanceSignal[] = [];

  for (const item of scheduleItems) {
    const routineMomentum = momentumByRoutineId.get(item.routine.id);
    if (item.dueState === "due" && item.completedCount === 0) {
      signals.push({
        routineId: item.routine.id,
        routineLabel: item.routine.label,
        level: item.routine.priority === "high" ? "warning" : "info",
        label:
          item.routine.priority === "high"
            ? "高优先级未开始"
            : "今日未开始",
        message: `${item.routine.label} 今天还没有点击任何步骤。`,
      });
    }

    if (routineMomentum) {
      if (routineMomentum.days.length >= 3 && routineMomentum.completedDays === 0) {
        signals.push({
          routineId: item.routine.id,
          routineLabel: item.routine.label,
          level: "warning",
          label: "近期未完成",
          message: `${item.routine.label} 近 ${routineMomentum.days.length} 天没有完整完成。`,
        });
      } else if (
        routineMomentum.days.length >= 5 &&
        routineMomentum.completionRate > 0 &&
        routineMomentum.completionRate < 0.4
      ) {
        signals.push({
          routineId: item.routine.id,
          routineLabel: item.routine.label,
          level: "info",
          label: "完成率偏低",
          message: `${item.routine.label} 近 ${routineMomentum.days.length} 天完成率 ${Math.round(
            routineMomentum.completionRate * 100
          )}%，可以考虑缩短步骤或改成手动节奏。`,
        });
      }

      if (routineMomentum.currentStreakDays >= 3) {
        signals.push({
          routineId: item.routine.id,
          routineLabel: item.routine.label,
          level: "success",
          label: "连续稳定",
          message: `${item.routine.label} 已连续完整完成 ${routineMomentum.currentStreakDays} 天。`,
        });
      }
    }
  }

  return signals;
}

function clampRoutineHealthScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function getRoutineHealthLevel(score: number): {
  level: AiPlaybookRoutineHealthLevel;
  levelLabel: string;
} {
  if (score >= 85) return { level: "excellent", levelLabel: "稳定运行" };
  if (score >= 65) return { level: "healthy", levelLabel: "正常" };
  if (score >= 40) return { level: "attention", levelLabel: "需要关注" };
  return { level: "stale", levelLabel: "建议精简" };
}

export function getAiPlaybookRoutineHealthItems(
  scheduleItems: readonly AiPlaybookRoutineScheduleItem[],
  momentum: readonly AiPlaybookRoutineMomentum[] = [],
  maintenanceSignals: readonly AiPlaybookRoutineMaintenanceSignal[] = []
): AiPlaybookRoutineHealthItem[] {
  const momentumByRoutineId = new Map(
    momentum.map(item => [item.routine.id, item])
  );
  const signalsByRoutineId = new Map<
    string,
    AiPlaybookRoutineMaintenanceSignal[]
  >();
  for (const signal of maintenanceSignals) {
    signalsByRoutineId.set(signal.routineId, [
      ...(signalsByRoutineId.get(signal.routineId) ?? []),
      signal,
    ]);
  }

  return scheduleItems
    .map(item => {
      const routineMomentum = momentumByRoutineId.get(item.routine.id);
      const signals = signalsByRoutineId.get(item.routine.id) ?? [];
      const warningCount = signals.filter(signal => signal.level === "warning")
        .length;
      const infoCount = signals.filter(signal => signal.level === "info")
        .length;
      const successCount = signals.filter(signal => signal.level === "success")
        .length;
      let score = 55;
      const reasons: string[] = [item.dueLabel];
      const suggestions: string[] = [];

      if (routineMomentum) {
        score =
          45 +
          routineMomentum.completionRate * 35 +
          Math.min(routineMomentum.currentStreakDays, 5) * 4;
        reasons.push(
          `近 ${routineMomentum.days.length} 天完成率 ${Math.round(
            routineMomentum.completionRate * 100
          )}%`
        );
        if (routineMomentum.currentStreakDays > 0) {
          reasons.push(`当前连续 ${routineMomentum.currentStreakDays} 天`);
        }
      }

      if (item.dueState === "complete") score += 12;
      if (item.dueState === "due" && item.completedCount === 0) {
        score -= item.routine.priority === "high" ? 20 : 12;
        suggestions.push("先完成今日下一步，再判断是否需要调整例程。");
      }
      if (item.dueState === "manual") {
        score += 2;
        suggestions.push("手动例程适合按上下文保留，不需要每天强制完成。");
      }

      score += successCount * 6;
      score -= warningCount * 18;
      score -= infoCount * 6;

      for (const signal of signals) {
        reasons.push(signal.label);
      }

      if (
        routineMomentum &&
        routineMomentum.days.length >= 5 &&
        routineMomentum.completionRate < 0.4
      ) {
        suggestions.push("可以考虑减少步骤、降低优先级，或改成手动节奏。");
      }
      if (
        item.totalCount >= 5 &&
        routineMomentum &&
        routineMomentum.completionRate < 0.6
      ) {
        suggestions.push("步骤偏多且完成率一般，可以复制后拆成更短例程。");
      }
      if (suggestions.length === 0) {
        suggestions.push(
          successCount > 0
            ? "当前运行稳定，可以继续保留这个流程。"
            : "继续观察近 7 天完成率，再决定是否调整。"
        );
      }

      const finalScore = clampRoutineHealthScore(score);
      const level = getRoutineHealthLevel(finalScore);
      return {
        routine: item.routine,
        score: finalScore,
        ...level,
        summary: `${level.levelLabel} · ${finalScore}/100`,
        reasons: Array.from(new Set(reasons)).slice(0, 4),
        suggestions: Array.from(new Set(suggestions)).slice(0, 3),
      };
    })
    .sort((left, right) => {
      const levelDelta = left.score - right.score;
      if (levelDelta !== 0) return levelDelta;
      return (
        scheduleItems.findIndex(item => item.routine.id === left.routine.id) -
        scheduleItems.findIndex(item => item.routine.id === right.routine.id)
      );
    });
}

function getMaintenancePlanSeverity(
  healthItem: AiPlaybookRoutineHealthItem
): {
  severity: AiPlaybookRoutineMaintenancePlanSeverity;
  severityLabel: string;
  action: AiPlaybookRoutineMaintenancePlanAction;
  actionLabel: string;
} {
  if (healthItem.level === "stale") {
    return {
      severity: "critical",
      severityLabel: "高优先维护",
      action: "trim",
      actionLabel: "拆短或改手动",
    };
  }
  if (healthItem.level === "attention") {
    return {
      severity: "attention",
      severityLabel: "需要恢复",
      action: "recover",
      actionLabel: "先恢复节奏",
    };
  }
  if (healthItem.level === "healthy") {
    return {
      severity: "stable",
      severityLabel: "稳定观察",
      action: "observe",
      actionLabel: "继续观察",
    };
  }
  return {
    severity: "stable",
    severityLabel: "稳定保留",
    action: "keep",
    actionLabel: "继续保留",
  };
}

function getMaintenancePlanChecklist(
  healthItem: AiPlaybookRoutineHealthItem,
  action: AiPlaybookRoutineMaintenancePlanAction
) {
  const primarySuggestion =
    healthItem.suggestions[0] ?? "先观察例程的近期完成情况。";
  if (action === "trim") {
    return [
      primarySuggestion,
      "保留 1-2 个最常用步骤，其他步骤拆成单独例程。",
      "调整后观察 7 天健康分是否回升。",
    ];
  }
  if (action === "recover") {
    return [
      primarySuggestion,
      "确认节奏和优先级是否仍符合当前工作。",
      "连续 3 天恢复后再决定是否保留原结构。",
    ];
  }
  if (action === "observe") {
    return [
      primarySuggestion,
      "保持当前入口顺序，下次复盘时再看健康分变化。",
      "如果连续下降，再考虑降低优先级或拆短步骤。",
    ];
  }
  return [
    primarySuggestion,
    "保持当前节奏，不需要立即调整。",
    "只在流程明显变重时再复制或拆分例程。",
  ];
}

function getMaintenancePlanSeverityRank(
  severity: AiPlaybookRoutineMaintenancePlanSeverity
) {
  if (severity === "critical") return 0;
  if (severity === "attention") return 1;
  return 2;
}

export function getAiPlaybookRoutineMaintenancePlans(
  healthItems: readonly AiPlaybookRoutineHealthItem[],
  options: {
    includeStable?: boolean;
    limit?: number;
  } = {}
): AiPlaybookRoutineMaintenancePlan[] {
  const includeStable = options.includeStable ?? false;
  const limit = Math.max(1, Math.min(Math.floor(options.limit ?? 6), 12));

  return healthItems
    .map(healthItem => {
      const severity = getMaintenancePlanSeverity(healthItem);
      return {
        routineId: healthItem.routine.id,
        routineLabel: healthItem.routine.label,
        healthScore: healthItem.score,
        healthLevel: healthItem.level,
        healthLevelLabel: healthItem.levelLabel,
        ...severity,
        summary: `${healthItem.levelLabel} · ${healthItem.score}/100 · ${
          healthItem.reasons[0] ?? "待观察"
        }`,
        reasons: healthItem.reasons,
        checklist: getMaintenancePlanChecklist(healthItem, severity.action),
      };
    })
    .filter(plan => includeStable || plan.severity !== "stable")
    .sort((left, right) => {
      const severityDelta =
        getMaintenancePlanSeverityRank(left.severity) -
        getMaintenancePlanSeverityRank(right.severity);
      if (severityDelta !== 0) return severityDelta;
      if (left.healthScore !== right.healthScore) {
        return left.healthScore - right.healthScore;
      }
      return left.routineLabel.localeCompare(right.routineLabel);
    })
    .slice(0, limit);
}

export function findAiPlaybookRoutineLabelsForAction(
  actionId: string,
  routines: readonly AiPlaybookRoutineWithActions[]
) {
  const normalizedActionId = actionId.trim();
  if (!normalizedActionId) return [];

  return routines
    .filter(routine =>
      routine.actions.some(action => action.id === normalizedActionId)
    )
    .map(routine => routine.label);
}

export function listAiPlaybookRoutineDiagnostics(
  routines: readonly AiPlaybookRoutine[],
  actions: readonly AiPlaybookAction[]
): AiPlaybookRoutineDiagnostic[] {
  const validActionIds = new Set(actions.map(action => action.id));

  return routines.map(routine => {
    const missingActionIds = routine.actionIds.filter(
      actionId => !validActionIds.has(actionId)
    );
    const availableActionCount =
      routine.actionIds.length - missingActionIds.length;
    const status = missingActionIds.length > 0 ? "warning" : "ok";
    const message =
      missingActionIds.length > 0
        ? `有 ${missingActionIds.length} 个动作当前不可用，已在入口渲染时跳过。`
        : routine.enabled
          ? "动作入口完整，仍会逐步点击执行。"
          : "例程已停用，不会出现在 Dashboard 今日入口。";

    return {
      routineId: routine.id,
      routineLabel: routine.label,
      status,
      missingActionIds,
      availableActionCount,
      totalActionCount: routine.actionIds.length,
      message,
    };
  });
}
