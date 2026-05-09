import type { AiRunRecord } from "@shared/ai";
import {
  formatAiRunLogPresetSourceLabel,
  type AiRunLogPreset,
} from "./aiRunLogPresets";
import { buildAlgorithmTrainingHref } from "./algorithmRoute";
import { buildAiAssistantHref } from "./aiAssistantRoute";
import { buildAiRunLogHref } from "./aiRunLogRoute";
import { formatFeatureLabel, formatRunStatus } from "./aiDisplay";
import {
  getAiPlaybookActionLaunchHint,
  getAiPlaybookActionModeBadgeLabel,
  type AiPlaybookActionLaunchDisplayInput,
} from "./aiActionRegistry";
import {
  extractAiPlanEvidenceSupportFromNotes,
  getAiPlanEvidenceSupportBadges,
  getAiPlanEvidenceSupportGaps,
} from "./aiPlanEvidenceSupport";
import { buildAiPlanEvidenceGapFillHref } from "./aiPlanEvidenceGaps";
import {
  buildCustomRecordTemplateSearchText,
  formatCustomRecordTemplateCategoryLabel,
  inferCustomRecordTemplateCategory,
  parseStructuredCustomRecordNotes,
  type CustomRecordTemplate,
} from "./customRecordTemplates";
import { buildCustomRecordsAiReviewHref } from "./customRecordActions";
import {
  buildCustomRecordTemplateAiDraftHref,
  buildCustomRecordTemplateEntryHref,
} from "./customRecordTemplateActions";
import { buildCustomRecordTemplateOptimizationHref } from "./customRecordTemplateOptimization";
import { buildFileManagerHref } from "./filesRoute";
import { buildNotificationsHref } from "./notificationsRoute";
import { buildProjectsHubHref } from "./projectsRoute";
import { buildCustomRecordsHref } from "./recordsRoute";

type SearchPageEntry = {
  path: string;
  title: string;
  description: string;
  keywords: string[];
};

type SearchContest = {
  id: number | string;
  date: string;
  platform: string;
  type: string;
  notes: string;
  solved: number;
  ratingChange: number;
};

type SearchProblem = {
  id: number | string;
  date: string;
  title: string;
  difficulty: number;
  tags: string[];
  status: string;
  notes: string;
};

type SearchCustomRecord = {
  id: number;
  date: string;
  createdAt?: string | Date;
  title: string;
  recordType: string;
  value: number | null;
  unit: string;
  tags: string[];
  notes: string;
};

type SearchCustomRecordTemplate = CustomRecordTemplate;

type SearchFile = {
  id: number;
  filename: string;
  mimeType: string | null;
  category: string | null;
  notes: string | null;
  createdAt?: string | Date | null;
};

type SearchPomodoroSession = {
  id: number;
  date: string;
  startTime: string;
  duration: number;
  category: string;
  taskNote: string;
  completed: boolean;
};

type SearchSleepRecord = {
  id: number;
  date: string;
  bedTime: string;
  wakeTime: string;
  napMinutes: number;
  quality: number;
};

type SearchScheduleBlock = {
  id: number;
  title: string;
  category: string;
  dayOfWeek: number;
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
};

type SearchNotificationItem = {
  id: string;
  title: string;
  body: string;
  sourceLabel: string;
  createdAt: string;
  kind: string;
  sourceRecordId?: number | null;
};

type SearchAiRoutine = {
  id: string;
  label: string;
  description?: string | null;
  actions: Array<{
    id: string;
    label: string;
    description: string;
    href: string;
    keywords?: readonly string[];
    autoRun?: boolean;
    fallback?: boolean;
    launchKind?: AiPlaybookActionLaunchDisplayInput["launchKind"];
  }>;
};

type SearchAiAction = AiPlaybookActionLaunchDisplayInput & {
  id: string;
  label: string;
  description: string;
  href: string;
  keywords?: readonly string[];
};

export type GlobalSearchItem = {
  id: string;
  kind:
    | "page"
    | "template"
    | "record"
    | "file"
    | "ai-action"
    | "ai-run"
    | "ai-run-preset"
    | "ai-routine"
    | "problem"
    | "contest"
    | "pomodoro"
    | "sleep"
    | "schedule"
    | "notification";
  title: string;
  subtitle: string;
  href: string;
  runLogPresetId?: string;
  badge: string;
  actions?: Array<{
    label: string;
    href: string;
  }>;
};

export type GlobalSearchSection = {
  key: string;
  title: string;
  items: GlobalSearchItem[];
};

const PAGE_ENTRIES: SearchPageEntry[] = [
  {
    path: "/",
    title: "仪表盘",
    description: "总览今日状态、待办和关键模块摘要",
    keywords: ["dashboard", "home", "总览"],
  },
  {
    path: "/search",
    title: "搜索中心",
    description: "统一搜索记录、文件、AI runs 和页面入口",
    keywords: ["search", "find", "全局搜索"],
  },
  {
    path: "/ai",
    title: "AI Agent",
    description: "生成复盘、规划、文件工作流和审批草稿",
    keywords: [
      "agent",
      "review",
      "planning",
      "workflow",
      "provider",
      "openai",
      "anthropic",
      "ollama",
      "completions",
      "responses",
    ],
  },
  {
    path: "/records",
    title: "自定义记录",
    description: "记录任意主题，支持模板和字段分析",
    keywords: ["records", "template", "日志", "自定义", "custom", "复盘"],
  },
  {
    path: "/files",
    title: "文件管理",
    description: "管理附件、截图、笔记和文件工作流",
    keywords: ["files", "attachments", "upload"],
  },
  {
    path: "/review",
    title: "统计复盘",
    description: "查看周/月趋势和跨模块节奏",
    keywords: ["review", "trend", "analytics", "统计", "周趋势", "月趋势"],
  },
  {
    path: "/notifications",
    title: "通知中心",
    description: "集中处理审批、失败任务和结果提醒",
    keywords: ["notifications", "approval", "提醒"],
  },
  {
    path: "/algorithm",
    title: "算法训练",
    description: "查看刷题和比赛记录",
    keywords: ["problem", "contest", "codeforces", "刷题"],
  },
  {
    path: "/schedule",
    title: "日程管理",
    description: "管理周计划、时间块和每日节奏",
    keywords: ["schedule", "calendar", "time block", "日程", "时间块"],
  },
  {
    path: "/pomodoro",
    title: "番茄钟",
    description: "记录专注会话、任务类别和完成情况",
    keywords: ["pomodoro", "focus", "timer", "专注", "番茄"],
  },
  {
    path: "/sleep",
    title: "睡眠健康",
    description: "记录睡眠时间、质量、午睡和作息趋势",
    keywords: ["sleep", "health", "nap", "睡眠", "作息"],
  },
  {
    path: "/projects",
    title: "项目目标",
    description: "查看项目节点、下一步动作、风险和 AI 计划归档",
    keywords: ["projects", "project", "goal", "milestone", "项目", "目标"],
  },
  {
    path: "/operations",
    title: "运行健康",
    description: "查看服务健康、自动化任务、失败事件和运行时间线",
    keywords: ["operations", "health", "automation", "ops", "运行", "健康"],
  },
  {
    path: "/data",
    title: "数据安全",
    description: "管理导出、导入、本地备份、恢复预览和本地访问准备度",
    keywords: [
      "data",
      "safety",
      "backup",
      "restore",
      "export",
      "数据",
      "备份",
      "local",
      "localhost",
      "local server",
      "本地 server",
      "附件恢复",
      "恢复演练",
      "frp",
      "https",
      "外部访问",
      "穿透",
    ],
  },
];

function normalizeSearchText(parts: Array<string | number | null | undefined>) {
  return parts
    .map(part =>
      String(part ?? "")
        .trim()
        .toLocaleLowerCase()
    )
    .filter(Boolean)
    .join(" ");
}

function sortByDateDesc<
  T extends { date?: string; createdAt?: string | Date | null },
>(items: T[]) {
  return [...items].sort((left, right) => {
    const leftTime = new Date(left.createdAt ?? left.date ?? 0).getTime();
    const rightTime = new Date(right.createdAt ?? right.date ?? 0).getTime();
    return rightTime - leftTime;
  });
}

function matchesQuery(searchText: string, query: string) {
  if (!query) return true;
  const tokens = query.split(/\s+/).filter(Boolean);
  return tokens.every(token => searchText.includes(token));
}

function limitSectionItems(items: GlobalSearchItem[], limit = 8) {
  return items.slice(0, limit);
}

function listStructuredFieldSearchValues(
  values: Record<string, unknown> | null | undefined
) {
  return Object.entries(values ?? {}).flatMap(([key, value]) => {
    if (Array.isArray(value)) {
      return [
        key,
        ...value.map(item => String(item ?? "").trim()).filter(Boolean),
      ];
    }
    if (value == null) return [key];
    const normalizedValue = String(value).trim();
    return normalizedValue ? [key, normalizedValue] : [key];
  });
}

function listAiPlanEvidenceSupportSearchValues(record: SearchCustomRecord) {
  if (record.recordType !== "ai-plan-evidence") return [];

  const support = extractAiPlanEvidenceSupportFromNotes(record.notes);
  const supportGaps = getAiPlanEvidenceSupportGaps(support);
  return [
    ...getAiPlanEvidenceSupportBadges(support),
    supportGaps.length > 0 ? "证据缺口" : "证据完整",
    supportGaps.length > 0 ? "支撑缺口" : "支撑完整",
  ];
}

function buildAiPlanEvidenceSupportAction(record: SearchCustomRecord) {
  const href = buildAiPlanEvidenceGapFillHref(record);
  if (!href) return null;

  return {
    label: "补齐证据",
    href,
  };
}

function buildProjectCenterSearchAction(record: SearchCustomRecord) {
  if (record.recordType !== "project") return null;

  return {
    label: "打开项目中心",
    href: buildProjectsHubHref({
      projectId: record.id,
    }),
  };
}

function buildTemplateSearchItem(template: SearchCustomRecordTemplate) {
  const category = inferCustomRecordTemplateCategory(template);
  const href = buildCustomRecordTemplateEntryHref(template);

  return {
    id: `template:${template.id}`,
    kind: "template" as const,
    title: template.name,
    subtitle: [
      formatCustomRecordTemplateCategoryLabel(category),
      template.recordType,
      `${template.fields.length} 个字段`,
      template.description,
    ]
      .filter(Boolean)
      .join(" · "),
    href,
    badge: "模板",
    actions: [
      {
        label: "按模板录入",
        href,
      },
      {
        label: "AI 生成草稿",
        href: buildCustomRecordTemplateAiDraftHref(template),
      },
      {
        label: "AI 优化模板",
        href: buildCustomRecordTemplateOptimizationHref(template),
      },
    ],
    category,
  };
}

function formatCustomRecordSearchSubtitle(record: SearchCustomRecord) {
  const supportBadges = listAiPlanEvidenceSupportSearchValues(record);
  return [
    record.date,
    record.recordType,
    record.value != null
      ? `${record.value}${record.unit ? ` ${record.unit}` : ""}`
      : null,
    supportBadges.length > 0 ? supportBadges.join(" / ") : null,
  ]
    .filter((item): item is string => Boolean(item))
    .join(" · ");
}

function getNotificationSearchScope(kind: string) {
  switch (kind) {
    case "approval":
      return "approvals" as const;
    case "automation-failed":
      return "failed" as const;
    case "automation-completed":
      return "completed" as const;
    case "automation-skipped":
      return "skipped" as const;
    default:
      return null;
  }
}

export function buildGlobalSearchSections(input: {
  query: string;
  runs: AiRunRecord[];
  aiRunLogPresets?: AiRunLogPreset[];
  customRecords: SearchCustomRecord[];
  templates?: SearchCustomRecordTemplate[];
  files: SearchFile[];
  problems: SearchProblem[];
  contests: SearchContest[];
  pomodoros?: SearchPomodoroSession[];
  sleepRecords?: SearchSleepRecord[];
  scheduleBlocks?: SearchScheduleBlock[];
  notifications?: SearchNotificationItem[];
  aiActions?: SearchAiAction[];
  aiRoutines?: SearchAiRoutine[];
}) {
  const normalizedQuery = input.query.trim().toLocaleLowerCase();

  const pageItems = limitSectionItems(
    PAGE_ENTRIES.filter(entry =>
      matchesQuery(
        normalizeSearchText([
          entry.title,
          entry.description,
          entry.path,
          ...entry.keywords,
        ]),
        normalizedQuery
      )
    ).map(entry => ({
      id: `page:${entry.path}`,
      kind: "page" as const,
      title: entry.title,
      subtitle: entry.description,
      href: entry.path,
      badge: "页面",
    }))
  );

  const runItems = limitSectionItems(
    sortByDateDesc(input.runs)
      .filter(run =>
        matchesQuery(
          normalizeSearchText([
            formatFeatureLabel(run.feature),
            formatRunStatus(run.status),
            run.summary,
            run.responseText,
            run.inputText,
            run.id,
            run.error,
            ...(run.warnings ?? []),
            ...(run.followUpQuestions ?? []),
            ...(run.artifacts ?? []).flatMap(artifact => [
              artifact.title,
              artifact.content,
            ]),
            ...(run.operations ?? []).map(operation =>
              JSON.stringify(operation)
            ),
            ...(run.appliedOperations ?? []).map(operation =>
              JSON.stringify(operation)
            ),
            run.provider.providerLabel,
            run.provider.model,
          ]),
          normalizedQuery
        )
      )
      .map(run => ({
        id: `run:${run.id}`,
        kind: "ai-run" as const,
        title: run.summary || formatFeatureLabel(run.feature),
        subtitle: `${formatFeatureLabel(run.feature)} · ${formatRunStatus(
          run.status
        )} · ${run.provider.model}`,
        href: buildAiRunLogHref({
          runId: run.id,
        }),
        badge: "AI",
      }))
  );
  const runLogPresetItems = limitSectionItems(
    (input.aiRunLogPresets ?? [])
      .filter(preset =>
        matchesQuery(
          normalizeSearchText([
            "运行日志预设",
            "ai run log preset",
            preset.label,
            preset.sourceType,
            preset.sourceLabel,
            formatAiRunLogPresetSourceLabel(
              preset.sourceType,
              preset.sourceLabel
            ),
            preset.searchText,
            preset.feature,
            preset.status,
            preset.providerType,
            preset.routeScope,
            preset.scope,
          ]),
          normalizedQuery
        )
      )
      .map(preset => ({
        id: `ai-run-preset:${preset.id}`,
        kind: "ai-run-preset" as const,
        title: preset.label,
        subtitle: `${formatAiRunLogPresetSourceLabel(
          preset.sourceType,
          preset.sourceLabel
        )} · 已保存的 AI 运行日志筛选视图`,
        runLogPresetId: preset.id,
        href: buildAiRunLogHref({
          searchText: preset.searchText,
          feature: preset.feature,
          status: preset.status,
          providerType: preset.providerType,
          routeScope: preset.routeScope,
          scope: preset.scope,
        }),
        badge: "日志预设",
      }))
  );

  const templateItems = limitSectionItems(
    (input.templates ?? [])
      .filter(template =>
        matchesQuery(
          buildCustomRecordTemplateSearchText(template),
          normalizedQuery
        )
      )
      .map(buildTemplateSearchItem)
      .sort((left, right) => {
        if (left.category !== right.category) {
          return left.category.localeCompare(right.category);
        }
        return left.title.localeCompare(right.title);
      })
      .map(({ category: _category, ...item }) => item),
    10
  );

  const customRecordItems = limitSectionItems(
    sortByDateDesc(input.customRecords)
      .filter(record => {
        const parsedNotes = parseStructuredCustomRecordNotes(record.notes);
        return matchesQuery(
          normalizeSearchText([
            record.title,
            record.recordType,
            record.value,
            record.unit,
            ...record.tags,
            parsedNotes.plainNotes,
            parsedNotes.meta?.templateName,
            ...listStructuredFieldSearchValues(parsedNotes.meta?.fieldValues),
            ...listAiPlanEvidenceSupportSearchValues(record),
          ]),
          normalizedQuery
        );
      })
      .map(record => ({
        id: `record:${record.id}`,
        kind: "record" as const,
        title: record.title,
        subtitle: formatCustomRecordSearchSubtitle(record),
        href: buildCustomRecordsHref({
          recordId: record.id,
        }),
        badge: "记录",
        actions: [
          {
            label: "AI 复盘",
            href: buildCustomRecordsAiReviewHref([
              {
                id: record.id,
                date: record.date,
                createdAt: record.createdAt,
                title: record.title,
                recordType: record.recordType,
                value: record.value,
                unit: record.unit,
                tags: record.tags,
                notes: record.notes,
              },
            ]),
          },
          buildAiPlanEvidenceSupportAction(record),
          buildProjectCenterSearchAction(record),
        ].filter((action): action is { label: string; href: string } =>
          Boolean(action)
        ),
      }))
  );

  const fileItems = limitSectionItems(
    sortByDateDesc(input.files)
      .filter(file =>
        matchesQuery(
          normalizeSearchText([
            file.filename,
            file.mimeType,
            file.category,
            file.notes,
          ]),
          normalizedQuery
        )
      )
      .map(file => ({
        id: `file:${file.id}`,
        kind: "file" as const,
        title: file.filename,
        subtitle: `${file.category ?? "未分类"} · ${
          file.mimeType ?? "application/octet-stream"
        }`,
        href: buildFileManagerHref({
          fileId: file.id,
        }),
        badge: "文件",
        actions: [
          {
            label: "打开文件分析",
            href: buildAiAssistantHref({
              action: "file-analysis",
              autoRun: true,
              fileId: file.id,
              filePrompt: `请分析文件「${file.filename}」并总结关键内容、风险和下一步。`,
            }),
          },
          {
            label: "提炼记录草稿",
            href: buildAiAssistantHref({
              action: "file-record-preview",
              autoRun: true,
              fileId: file.id,
              filePrompt: `请从文件「${file.filename}」中提炼适合写入 YurriTime 的记录草稿。`,
            }),
          },
          {
            label: "生成文件工作流",
            href: buildAiAssistantHref({
              action: "file-workflow",
              autoRun: true,
              fileId: file.id,
              filePrompt: `请基于文件「${file.filename}」生成可执行的工作流。`,
            }),
          },
        ],
      }))
  );

  const algorithmItems = limitSectionItems(
    [
      ...input.problems
        .filter(problem =>
          matchesQuery(
            normalizeSearchText([
              problem.title,
              problem.status,
              problem.difficulty,
              ...problem.tags,
              problem.notes,
            ]),
            normalizedQuery
          )
        )
        .map(problem => ({
          id: `problem:${problem.id}`,
          kind: "problem" as const,
          title: problem.title,
          subtitle: `${problem.date} · ${problem.status} · ${problem.difficulty}`,
          href: buildAlgorithmTrainingHref({
            problemId: Number(problem.id),
          }),
          badge: "题目",
          date: problem.date,
        })),
      ...input.contests
        .filter(contest =>
          matchesQuery(
            normalizeSearchText([
              contest.platform,
              contest.type,
              contest.notes,
              contest.solved,
              contest.ratingChange,
            ]),
            normalizedQuery
          )
        )
        .map(contest => ({
          id: `contest:${contest.id}`,
          kind: "contest" as const,
          title: `${contest.platform} ${contest.type}`.trim(),
          subtitle: `${contest.date} · 解出 ${contest.solved} 题 · Rating ${contest.ratingChange}`,
          href: buildAlgorithmTrainingHref({
            contestId: Number(contest.id),
          }),
          badge: "比赛",
          date: contest.date,
        })),
    ]
      .sort((left, right) => right.date.localeCompare(left.date))
      .map(({ date: _date, ...item }) => item)
  );

  const pomodoroItems = limitSectionItems(
    sortByDateDesc(input.pomodoros ?? [])
      .filter(session =>
        matchesQuery(
          normalizeSearchText([
            "番茄钟",
            "专注",
            session.date,
            session.category,
            session.taskNote,
            session.duration,
            session.startTime,
            session.completed ? "completed" : "incomplete",
          ]),
          normalizedQuery
        )
      )
      .map(session => ({
        id: `pomodoro:${session.id}`,
        kind: "pomodoro" as const,
        title: session.taskNote || `番茄钟 · ${session.category}`,
        subtitle: `${session.date} · ${session.duration} min · ${session.category}`,
        href: `/pomodoro?sessionId=${session.id}`,
        badge: "番茄钟",
      }))
  );

  const sleepItems = limitSectionItems(
    sortByDateDesc(input.sleepRecords ?? [])
      .filter(record =>
        matchesQuery(
          normalizeSearchText([
            "睡眠",
            "sleep",
            record.date,
            record.bedTime,
            record.wakeTime,
            record.quality,
            record.napMinutes,
          ]),
          normalizedQuery
        )
      )
      .map(record => ({
        id: `sleep:${record.id}`,
        kind: "sleep" as const,
        title: `${record.bedTime} → ${record.wakeTime}`,
        subtitle: `${record.date} · 质量 ${record.quality}/5 · 午睡 ${record.napMinutes} min`,
        href: `/sleep?sleepId=${record.id}`,
        badge: "睡眠",
      }))
  );

  const scheduleItems = limitSectionItems(
    (input.scheduleBlocks ?? [])
      .filter(block =>
        matchesQuery(
          normalizeSearchText([
            "日程",
            "schedule",
            block.title,
            block.category,
            block.dayOfWeek,
            block.startHour,
            block.startMinute,
            block.endHour,
            block.endMinute,
          ]),
          normalizedQuery
        )
      )
      .map(block => ({
        id: `schedule:${block.id}`,
        kind: "schedule" as const,
        title: block.title,
        subtitle: `周${block.dayOfWeek} · ${String(block.startHour).padStart(
          2,
          "0"
        )}:${String(block.startMinute).padStart(2, "0")} - ${String(
          block.endHour
        ).padStart(2, "0")}:${String(block.endMinute).padStart(2, "0")}`,
        href: `/schedule?blockId=${block.id}`,
        badge: "日程",
      }))
  );

  const notificationItems = limitSectionItems(
    sortByDateDesc(input.notifications ?? [])
      .filter(item =>
        matchesQuery(
          normalizeSearchText([
            "通知",
            item.title,
            item.body,
            item.sourceLabel,
            item.kind,
          ]),
          normalizedQuery
        )
      )
      .map(item => ({
        id: `notification:${item.id}`,
        kind: "notification" as const,
        title: item.title,
        subtitle: `${item.sourceLabel} · ${item.body}`,
        href: buildNotificationsHref({
          scope: getNotificationSearchScope(item.kind),
          projectId: item.sourceRecordId ?? null,
          notificationId: item.id,
        }),
        badge: "通知",
      }))
  );

  const aiActionItems = limitSectionItems(
    (input.aiActions ?? [])
      .filter(action =>
        matchesQuery(
          normalizeSearchText([
            "AI 动作",
            "AI Playbook",
            "智能行动",
            action.label,
            action.description,
            getAiPlaybookActionModeBadgeLabel(action),
            getAiPlaybookActionLaunchHint(action),
            ...(action.keywords ?? []),
          ]),
          normalizedQuery
        )
      )
      .map(action => {
        const modeLabel = getAiPlaybookActionModeBadgeLabel(action);
        const launchHint = getAiPlaybookActionLaunchHint(action);

        return {
          id: `ai-action:${action.id}`,
          kind: "ai-action" as const,
          title: action.label,
          subtitle: [action.description, modeLabel, launchHint]
            .filter(Boolean)
            .join(" · "),
          href: action.href,
          badge: modeLabel,
        };
      })
  );

  const aiRoutineItems = limitSectionItems(
    (input.aiRoutines ?? [])
      .flatMap(routine =>
        routine.actions.map((action, index) => ({
          routine,
          action,
          index,
        }))
      )
      .filter(({ routine, action }) =>
        matchesQuery(
          normalizeSearchText([
            "AI 例程",
            "routine",
            "清单",
            routine.label,
            routine.description,
            action.label,
            action.description,
            getAiPlaybookActionModeBadgeLabel(action),
            getAiPlaybookActionLaunchHint(action),
            ...(action.keywords ?? []),
          ]),
          normalizedQuery
        )
      )
      .map(({ routine, action, index }) => ({
        id: `ai-routine:${routine.id}:${action.id}`,
        kind: "ai-routine" as const,
        title: `${routine.label} · ${action.label}`,
        subtitle: [
          `第 ${index + 1} 步`,
          action.description,
          getAiPlaybookActionModeBadgeLabel(action),
          getAiPlaybookActionLaunchHint(action),
          "点击只打开这一项，不会批量执行。",
        ]
          .filter(Boolean)
          .join(" · "),
        href: action.href,
        badge: "AI例程",
      }))
  );

  if (!normalizedQuery) {
    return [
      {
        key: "pages",
        title: "页面入口",
        items: pageItems,
      },
      {
        key: "ai-routines",
        title: "AI 例程",
        items: aiRoutineItems.slice(0, 6),
      },
      {
        key: "templates",
        title: "记录模板",
        items: templateItems.slice(0, 6),
      },
      {
        key: "recent-runs",
        title: "最近 AI Runs",
        items: runItems.slice(0, 6),
      },
      {
        key: "recent-ai-run-presets",
        title: "运行日志预设",
        items: runLogPresetItems.slice(0, 6),
      },
      {
        key: "recent-records",
        title: "最近记录",
        items: customRecordItems.slice(0, 6),
      },
      {
        key: "recent-files",
        title: "最近文件",
        items: fileItems.slice(0, 6),
      },
      {
        key: "recent-notifications",
        title: "最近通知",
        items: notificationItems.slice(0, 6),
      },
    ].filter(section => section.items.length > 0);
  }

  return [
    {
      key: "pages",
      title: "页面",
      items: pageItems,
    },
    {
      key: "records",
      title: "自定义记录",
      items: customRecordItems,
    },
    {
      key: "templates",
      title: "记录模板",
      items: templateItems,
    },
    {
      key: "files",
      title: "文件",
      items: fileItems,
    },
    {
      key: "runs",
      title: "AI Runs",
      items: runItems,
    },
    {
      key: "ai-run-presets",
      title: "运行日志预设",
      items: runLogPresetItems,
    },
    {
      key: "ai-routines",
      title: "AI 例程",
      items: aiRoutineItems,
    },
    {
      key: "ai-actions",
      title: "AI 动作",
      items: aiActionItems,
    },
    {
      key: "algorithm",
      title: "算法记录",
      items: algorithmItems,
    },
    {
      key: "pomodoro",
      title: "番茄钟",
      items: pomodoroItems,
    },
    {
      key: "sleep",
      title: "睡眠记录",
      items: sleepItems,
    },
    {
      key: "schedule",
      title: "日程块",
      items: scheduleItems,
    },
    {
      key: "notifications",
      title: "通知",
      items: notificationItems,
    },
  ].filter(section => section.items.length > 0);
}
