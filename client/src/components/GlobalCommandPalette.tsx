import {
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
} from "react";
import { useLocation } from "wouter";
import {
  AlarmClockCheck,
  BedDouble,
  BellRing,
  Brain,
  Bot,
  Calendar,
  FileText,
  Files,
  GitBranchPlus,
  ListChecks,
  Plus,
  Search,
  ShieldCheck,
  Timer,
  TrendingUp,
  Upload,
} from "lucide-react";
import { useNotificationCenter } from "@/hooks/useNotificationCenter";
import { trpc } from "@/lib/trpc";
import { buildAiAssistantHref } from "@/lib/aiAssistantRoute";
import { buildAiRunLogHref } from "@/lib/aiRunLogRoute";
import {
  buildAiPlaybookActions,
  getAiPlaybookActionLaunchHint,
  getAiPlaybookActionModeBadgeLabel,
  pickLatestAiActionFile,
  pickNextPendingAiActionRun,
  type AiPlaybookAction,
  type AiPlaybookIconKey,
} from "@/lib/aiActionRegistry";
import {
  buildAiPlanEvidenceGapQueue,
  buildAiPlanEvidenceGapQueuePlanHref,
  buildAiPlanEvidenceGapSprintHref,
} from "@/lib/aiPlanEvidenceGaps";
import {
  AI_PLAYBOOK_FAVORITES_KEY,
  listFavoriteAiPlaybookActions,
  parseAiPlaybookFavoriteIds,
} from "@/lib/aiPlaybookFavorites";
import {
  AI_PLAYBOOK_ROUTINES_KEY,
  listEnabledAiPlaybookRoutines,
  parseAiPlaybookRoutines,
} from "@/lib/aiPlaybookRoutines";
import {
  CUSTOM_RECORD_TEMPLATES_KEY,
  parseCustomRecordTemplates,
} from "@/lib/customRecordTemplates";
import { buildFileManagerHref } from "@/lib/filesRoute";
import { buildGlobalSearchSections } from "@/lib/globalSearch";
import {
  AI_RUN_LOG_PRESETS_KEY,
  formatAiRunLogPresetSourceLabel,
  markAiRunLogPresetOpened,
  parseAiRunLogPresets,
  serializeAiRunLogPresets,
} from "@/lib/aiRunLogPresets";
import { buildCustomRecordsHref } from "@/lib/recordsRoute";
import { buildSearchCenterHref } from "@/lib/searchRoute";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";

type GlobalCommandPaletteProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

type QuickAction = {
  id: string;
  label: string;
  description: string;
  href: string;
  runLogPresetId?: string;
  icon: ComponentType<{ className?: string }>;
  shortcut?: string;
  modeLabel?: string;
  keywords?: readonly string[];
};

function buildQuickActionValue(action: QuickAction) {
  return [
    action.label,
    action.description,
    action.modeLabel,
    ...(action.keywords ?? []),
  ]
    .filter(Boolean)
    .join(" ");
}

const AI_PLAYBOOK_ICON_MAP = {
  review: Bot,
  planning: Bot,
  approval: BellRing,
  memory: Brain,
  file: Files,
  project: GitBranchPlus,
  alerts: BellRing,
  workflow: GitBranchPlus,
} satisfies Record<AiPlaybookIconKey, typeof Search>;

function buildAiPlaybookQuickActionDescription(
  action: AiPlaybookAction,
  options: { prefix?: string } = {}
) {
  const primaryDescription = options.prefix
    ? `${options.prefix}：${action.description}`
    : action.description;

  return [
    primaryDescription,
    getAiPlaybookActionModeBadgeLabel(action),
    getAiPlaybookActionLaunchHint(action),
  ]
    .filter(Boolean)
    .join(" · ");
}

function buildAiPlaybookQuickActionKeywords(
  action: AiPlaybookAction,
  extraKeywords: readonly string[] = []
) {
  return [
    ...extraKeywords,
    getAiPlaybookActionModeBadgeLabel(action),
    getAiPlaybookActionLaunchHint(action),
    ...(action.keywords ?? []),
  ].filter(Boolean);
}

export default function GlobalCommandPalette({
  open,
  onOpenChange,
}: GlobalCommandPaletteProps) {
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const queryOptions = {
    retry: false,
    refetchOnWindowFocus: false,
  } as const;

  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const { items: notificationItems } = useNotificationCenter({
    enabled: open,
  });

  const runs =
    trpc.ai.listRuns.useQuery(undefined, {
      ...queryOptions,
      enabled: open,
    }).data ?? [];
  const customRecords =
    trpc.customRecord.list.useQuery(undefined, {
      ...queryOptions,
      enabled: open,
    }).data ?? [];
  const files =
    trpc.file.list.useQuery(undefined, {
      ...queryOptions,
      enabled: open,
    }).data ?? [];
  const problems =
    trpc.problem.list.useQuery(undefined, {
      ...queryOptions,
      enabled: open,
    }).data ?? [];
  const contests =
    trpc.contest.list.useQuery(undefined, {
      ...queryOptions,
      enabled: open,
    }).data ?? [];
  const pomodoros =
    trpc.pomodoro.list.useQuery(undefined, {
      ...queryOptions,
      enabled: open,
    }).data ?? [];
  const sleepRecords =
    trpc.sleep.list.useQuery(undefined, {
      ...queryOptions,
      enabled: open,
    }).data ?? [];
  const scheduleBlocks =
    trpc.schedule.list.useQuery(undefined, {
      ...queryOptions,
      enabled: open,
    }).data ?? [];
  const aiPlaybookFavoritesRaw =
    trpc.settings.get.useQuery(
      { key: AI_PLAYBOOK_FAVORITES_KEY },
      {
        ...queryOptions,
        enabled: open,
      }
    ).data ?? null;
  const aiPlaybookRoutinesRaw =
    trpc.settings.get.useQuery(
      { key: AI_PLAYBOOK_ROUTINES_KEY },
      {
        ...queryOptions,
        enabled: open,
      }
    ).data ?? null;
  const customRecordTemplatesRaw =
    trpc.settings.get.useQuery(
      { key: CUSTOM_RECORD_TEMPLATES_KEY },
      {
        ...queryOptions,
        enabled: open,
      }
    ).data ?? null;
  const aiRunLogPresetsRaw =
    trpc.settings.get.useQuery(
      { key: AI_RUN_LOG_PRESETS_KEY },
      {
        ...queryOptions,
        enabled: open,
      }
    ).data ?? null;
  const saveRunLogPresetsSettingMutation = trpc.settings.set.useMutation();

  const firstPendingRun = useMemo(
    () => pickNextPendingAiActionRun(runs),
    [runs]
  );
  const latestFile = useMemo(() => pickLatestAiActionFile(files), [files]);
  const aiPlaybookActions = useMemo(
    () =>
      buildAiPlaybookActions({
        latestFile,
        firstPendingRun,
      }),
    [firstPendingRun, latestFile]
  );
  const aiPlaybookActionIds = useMemo(
    () => aiPlaybookActions.map(action => action.id),
    [aiPlaybookActions]
  );
  const customRecordTemplates = useMemo(
    () => parseCustomRecordTemplates(customRecordTemplatesRaw),
    [customRecordTemplatesRaw]
  );
  const aiRunLogPresets = useMemo(
    () => parseAiRunLogPresets(aiRunLogPresetsRaw),
    [aiRunLogPresetsRaw]
  );
  const favoriteAiActionIds = useMemo(
    () =>
      parseAiPlaybookFavoriteIds(aiPlaybookFavoritesRaw, aiPlaybookActionIds),
    [aiPlaybookActionIds, aiPlaybookFavoritesRaw]
  );
  const favoriteAiActionIdSet = useMemo(
    () => new Set(favoriteAiActionIds),
    [favoriteAiActionIds]
  );
  const favoriteAiQuickActions = useMemo<QuickAction[]>(
    () =>
      listFavoriteAiPlaybookActions(aiPlaybookActions, favoriteAiActionIds)
        .filter(action => action.showInCommandPalette)
        .map(action => ({
          id: `favorite-${action.id}`,
          label: action.label,
          description: buildAiPlaybookQuickActionDescription(action),
          href: action.href,
          icon: AI_PLAYBOOK_ICON_MAP[action.iconKey],
          modeLabel: getAiPlaybookActionModeBadgeLabel(action),
          keywords: buildAiPlaybookQuickActionKeywords(action),
        })),
    [aiPlaybookActions, favoriteAiActionIds]
  );
  const aiRoutineQuickActions = useMemo<QuickAction[]>(
    () =>
      listEnabledAiPlaybookRoutines(
        parseAiPlaybookRoutines(aiPlaybookRoutinesRaw),
        aiPlaybookActions
      ).flatMap(routine =>
        routine.actions.map((action, index) => ({
          id: `routine-${routine.id}-${action.id}`,
          label: `${routine.label} · ${action.label}`,
          description: buildAiPlaybookQuickActionDescription(action, {
            prefix: `AI 例程第 ${index + 1} 步`,
          }),
          href: action.href,
          icon: ListChecks,
          modeLabel: getAiPlaybookActionModeBadgeLabel(action),
          keywords: buildAiPlaybookQuickActionKeywords(action, [
            "ai routine",
            "routine",
            "例程",
            "清单",
            routine.label,
            routine.description,
          ]),
        }))
      ),
    [aiPlaybookActions, aiPlaybookRoutinesRaw]
  );
  const aiRunLogPresetQuickActions = useMemo<QuickAction[]>(
    () =>
      aiRunLogPresets.map(preset => ({
        id: `run-log-preset-${preset.id}`,
        label: `运行日志预设 · ${preset.label}`,
        description: `${formatAiRunLogPresetSourceLabel(
          preset.sourceType,
          preset.sourceLabel
        )} · 一键打开已保存的 AI 运行日志筛选视图。`,
        href: buildAiRunLogHref({
          searchText: preset.searchText,
          feature: preset.feature,
          status: preset.status,
          providerType: preset.providerType,
          routeScope: preset.routeScope,
          scope: preset.scope,
        }),
        runLogPresetId: preset.id,
        icon: Bot,
        modeLabel: "日志预设",
        keywords: [
          "ai",
          "run",
          "log",
          "preset",
          "saved view",
          "运行",
          "日志",
          "预设",
          preset.label,
          preset.sourceType,
          preset.sourceLabel ?? "",
          formatAiRunLogPresetSourceLabel(
            preset.sourceType,
            preset.sourceLabel
          ),
        ],
      })),
    [aiRunLogPresets]
  );
  const aiPlaybookQuickActions = useMemo<QuickAction[]>(
    () =>
      aiPlaybookActions
        .filter(action => action.showInCommandPalette)
        .filter(action => !favoriteAiActionIdSet.has(action.id))
        .map(action => ({
          id: action.id,
          label: action.label,
          description: buildAiPlaybookQuickActionDescription(action),
          href: action.href,
          icon: AI_PLAYBOOK_ICON_MAP[action.iconKey],
          modeLabel: getAiPlaybookActionModeBadgeLabel(action),
          keywords: buildAiPlaybookQuickActionKeywords(action),
        })),
    [aiPlaybookActions, favoriteAiActionIdSet]
  );
  const aiPlanEvidenceGapQueue = useMemo(
    () => buildAiPlanEvidenceGapQueue(customRecords),
    [customRecords]
  );
  const aiPlanEvidenceHighRiskTriageHref = useMemo(
    () =>
      buildAiPlanEvidenceGapQueuePlanHref({
        queue: aiPlanEvidenceGapQueue,
        scope: "high-risk",
      }),
    [aiPlanEvidenceGapQueue]
  );
  const aiPlanEvidenceStaleTriageHref = useMemo(
    () =>
      buildAiPlanEvidenceGapQueuePlanHref({
        queue: aiPlanEvidenceGapQueue,
        scope: "stale",
      }),
    [aiPlanEvidenceGapQueue]
  );
  const aiPlanEvidenceSprintHref = useMemo(
    () => buildAiPlanEvidenceGapSprintHref(aiPlanEvidenceGapQueue),
    [aiPlanEvidenceGapQueue]
  );
  const quickActions = useMemo<QuickAction[]>(
    () => [
      ...aiRunLogPresetQuickActions,
      ...(aiPlanEvidenceGapQueue.nextItem
        ? [
            {
              id: "quick-ai-plan-evidence-next-gap",
              label: "处理证据缺口",
              description: `下一条：${aiPlanEvidenceGapQueue.nextItem.title} · ${aiPlanEvidenceGapQueue.nextItem.rankReason}`,
              href: aiPlanEvidenceGapQueue.nextItem.fillHref,
              icon: ShieldCheck,
              modeLabel: "证据缺口",
              keywords: [
                "ai",
                "evidence",
                "gap",
                "plan evidence",
                "处理",
                "证据",
                "缺口",
                "缺验证",
                "缺产物",
                "待确认",
                "补齐配方",
                aiPlanEvidenceGapQueue.nextItem.title,
                ...aiPlanEvidenceGapQueue.nextItem.supportBadges,
              ],
            },
          ]
        : []),
      ...(aiPlanEvidenceGapQueue.aiTriageHref
        ? [
            {
              id: "quick-ai-plan-evidence-triage",
              label: "生成证据缺口补齐计划",
              description: `${aiPlanEvidenceGapQueue.debtLabel} ${aiPlanEvidenceGapQueue.debtScore}/100，汇总 ${aiPlanEvidenceGapQueue.total} 条证据缺口生成批量处理顺序`,
              href: aiPlanEvidenceGapQueue.aiTriageHref,
              icon: ShieldCheck,
              modeLabel: "AI 补证据",
              keywords: [
                "ai",
                "evidence",
                "gap",
                "triage",
                "batch",
                "plan",
                "批量",
                "补齐",
                "计划",
                "证据缺口",
                "待确认",
                "确认成本",
                "补齐配方",
              ],
            },
          ]
        : []),
      ...(aiPlanEvidenceGapQueue.dailyWorklistHref
        ? [
            {
              id: "quick-ai-plan-evidence-daily-worklist",
              label: "生成今日补证据清单",
              description: `${aiPlanEvidenceGapQueue.slaSummary} 生成今天实际执行的补证据顺序`,
              href: aiPlanEvidenceGapQueue.dailyWorklistHref,
              icon: ShieldCheck,
              modeLabel: "今日清单",
              keywords: [
                "ai",
                "evidence",
                "gap",
                "daily",
                "worklist",
                "today",
                "今日",
                "清单",
                "执行",
                "补证据",
                "SLA",
                "超期",
                "待确认",
                "最小完成标准",
              ],
            },
          ]
        : []),
      ...(aiPlanEvidenceSprintHref
        ? [
            {
              id: "quick-ai-plan-evidence-sprint",
              label: "生成15分钟冲刺",
              description: `${aiPlanEvidenceGapQueue.slaSummary} 生成当前可在 15 分钟内完成的补证据冲刺`,
              href: aiPlanEvidenceSprintHref,
              icon: ShieldCheck,
              modeLabel: "15 分钟冲刺",
              keywords: [
                "ai",
                "evidence",
                "gap",
                "sprint",
                "15分钟",
                "冲刺",
                "快速",
                "补证据",
                "SLA",
                "超期",
                "配方",
                "可回溯",
              ],
            },
          ]
        : []),
      ...(aiPlanEvidenceGapQueue.quickWinHref
        ? [
            {
              id: "quick-ai-plan-evidence-quick-win",
              label: "生成快赢补证据清单",
              description: `快赢 ${aiPlanEvidenceGapQueue.quickWinTotal} 条，预计 ${aiPlanEvidenceGapQueue.quickWinMinutes} 分钟，优先清理可直接补的低确认成本缺口`,
              href: aiPlanEvidenceGapQueue.quickWinHref,
              icon: ShieldCheck,
              modeLabel: "快赢",
              keywords: [
                "ai",
                "evidence",
                "gap",
                "quick win",
                "fast",
                "快赢",
                "快赢补证据",
                "5分钟快补",
                "低成本清单",
                "快速清债",
                "可直接补",
                "证据缺口",
              ],
            },
          ]
        : []),
      ...(aiPlanEvidenceHighRiskTriageHref
        ? [
            {
              id: "quick-ai-plan-evidence-high-risk-triage",
              label: "生成高风险证据计划",
              description: `高风险 ${aiPlanEvidenceGapQueue.highRiskTotal} 条，优先降低最影响复盘可信度的证据债务`,
              href: aiPlanEvidenceHighRiskTriageHref,
              icon: ShieldCheck,
              modeLabel: "高风险",
              keywords: [
                "ai",
                "evidence",
                "gap",
                "high risk",
                "critical",
                "高风险",
                "极高风险",
                "证据缺口",
                "批量",
                "计划",
                "待确认",
              ],
            },
          ]
        : []),
      ...(aiPlanEvidenceStaleTriageHref
        ? [
            {
              id: "quick-ai-plan-evidence-stale-triage",
              label: "生成长期积压清理计划",
              description: `长期积压 ${aiPlanEvidenceGapQueue.staleTotal} 条，按最久缺口优先生成保守补齐动作`,
              href: aiPlanEvidenceStaleTriageHref,
              icon: ShieldCheck,
              modeLabel: "长期积压",
              keywords: [
                "ai",
                "evidence",
                "gap",
                "stale",
                "oldest",
                "长期",
                "积压",
                "最久",
                "清理",
                "证据缺口",
                "批量",
                "计划",
                "待确认",
              ],
            },
          ]
        : []),
      ...(aiPlanEvidenceGapQueue.needsConfirmationTotal > 0
        ? [
            ...(aiPlanEvidenceGapQueue.confirmationQuestionsHref
              ? [
                  {
                    id: "quick-ai-plan-evidence-confirmation-questions",
                    label: "生成待确认问题包",
                    description: `整理 ${aiPlanEvidenceGapQueue.needsConfirmationTotal} 条待确认缺口的问题清单，先问清真实验证方式和产物`,
                    href: aiPlanEvidenceGapQueue.confirmationQuestionsHref,
                    icon: ShieldCheck,
                    modeLabel: "问题包",
                    keywords: [
                      "ai",
                      "evidence",
                      "gap",
                      "questions",
                      "confirm",
                      "待确认",
                      "确认问题",
                      "问题包",
                      "必须确认",
                      "需要复核",
                      "证据缺口",
                    ],
                  },
                ]
              : []),
            {
              id: "quick-ai-plan-evidence-needs-confirmation",
              label: "查看待确认证据",
              description: `待确认 ${aiPlanEvidenceGapQueue.needsConfirmationTotal} 条，其中必须确认 ${aiPlanEvidenceGapQueue.mustConfirmTotal} 条，先核对真实产物再补齐`,
              href: buildSearchCenterHref({
                query: "待确认",
                section: "evidence-gaps",
              }),
              icon: ShieldCheck,
              modeLabel: "待确认",
              keywords: [
                "ai",
                "evidence",
                "gap",
                "confirm",
                "review",
                "待确认",
                "需要确认",
                "必须确认",
                "需要复核",
                "确认成本",
                "证据缺口",
              ],
            },
          ]
        : []),
      ...(aiPlanEvidenceGapQueue.directFillTotal > 0
        ? [
            {
              id: "quick-ai-plan-evidence-direct-fill",
              label: "查看可直接补证据",
              description: `可直接补 ${aiPlanEvidenceGapQueue.directFillTotal} 条，优先处理已有产物但缺验证方式的低确认成本缺口`,
              href: buildSearchCenterHref({
                query: "可直接补",
                section: "evidence-gaps",
              }),
              icon: ShieldCheck,
              modeLabel: "可直接补",
              keywords: [
                "ai",
                "evidence",
                "gap",
                "direct",
                "quick",
                "可直接补",
                "直接补",
                "快补",
                "低确认成本",
                "证据缺口",
              ],
            },
          ]
        : []),
      ...(aiPlanEvidenceGapQueue.oldestItem &&
      aiPlanEvidenceGapQueue.nextItem &&
      aiPlanEvidenceGapQueue.oldestItem.id !==
        aiPlanEvidenceGapQueue.nextItem.id
        ? [
            {
              id: "quick-ai-plan-evidence-oldest-gap",
              label: "处理最久积压证据",
              description: `最久：${aiPlanEvidenceGapQueue.oldestItem.title} · ${aiPlanEvidenceGapQueue.oldestItem.ageLabel} · ${aiPlanEvidenceGapQueue.oldestItem.rankReason}`,
              href: aiPlanEvidenceGapQueue.oldestItem.fillHref,
              icon: ShieldCheck,
              modeLabel: "长期积压",
              keywords: [
                "ai",
                "evidence",
                "gap",
                "oldest",
                "stale",
                "长期",
                "积压",
                "最久",
                "证据缺口",
                aiPlanEvidenceGapQueue.oldestItem.title,
                ...aiPlanEvidenceGapQueue.oldestItem.supportBadges,
              ],
            },
            {
              id: "quick-ai-plan-evidence-oldest-gap-ai-help",
              label: "AI 帮补最久积压证据",
              description: `让 AI 先为最久积压证据「${aiPlanEvidenceGapQueue.oldestItem.title}」生成补齐建议`,
              href: aiPlanEvidenceGapQueue.oldestItem.aiHelpHref,
              icon: ShieldCheck,
              modeLabel: "AI 补证据",
              keywords: [
                "ai",
                "evidence",
                "gap",
                "oldest",
                "stale",
                "help",
                "长期",
                "积压",
                "最久",
                "帮补",
                "证据缺口",
                aiPlanEvidenceGapQueue.oldestItem.title,
                ...aiPlanEvidenceGapQueue.oldestItem.supportBadges,
              ],
            },
          ]
        : []),
      {
        id: "quick-start-pomodoro",
        label: "开始番茄钟",
        description: "直接启动一轮 25 分钟专注",
        href: "/pomodoro?autostart=1",
        icon: Timer,
      },
      {
        id: "quick-sleep-record",
        label: "记录睡眠",
        description: "直接打开睡眠记录表单",
        href: "/sleep?new=1",
        icon: BedDouble,
      },
      {
        id: "quick-schedule-block",
        label: "添加日程块",
        description: "直接打开日程块编辑表单",
        href: "/schedule?new=1",
        icon: Calendar,
      },
      {
        id: "quick-new-record",
        label: "新建记录",
        description: "直接打开自定义记录创建入口",
        href: buildCustomRecordsHref({
          createNew: true,
        }),
        icon: Plus,
      },
      {
        id: "quick-project-hub",
        label: "打开项目目标",
        description: "查看项目节点、下一步动作和 AI 计划归档",
        href: "/projects",
        icon: GitBranchPlus,
      },
      {
        id: "quick-project-record",
        label: "新建项目节点",
        description: "直接使用项目模板录入状态、影响和下一步",
        href: buildCustomRecordsHref({
          templateId: "starter_project",
        }),
        icon: GitBranchPlus,
      },
      {
        id: "quick-ai-governance-overview",
        label: "打开 AI 治理概览",
        description: "查看运行质量、审批风险、资产体检、证据债务和治理快照趋势",
        href: "/#dashboard-ai-governance",
        icon: ShieldCheck,
        modeLabel: "AI 治理",
        keywords: [
          "ai",
          "governance",
          "dashboard",
          "overview",
          "score",
          "治理",
          "概览",
          "评分",
          "快照",
          "趋势",
          "风险",
        ],
      },
      {
        id: "quick-ai-run-insights",
        label: "打开 AI 运行洞察",
        description: "查看运行质量、失败、待确认积压和 AI 复盘洞察入口",
        href: buildAiRunLogHref(),
        icon: Bot,
        modeLabel: "AI 治理",
        keywords: [
          "ai",
          "run",
          "log",
          "insights",
          "quality",
          "运行",
          "日志",
          "洞察",
          "质量",
          "失败",
          "积压",
        ],
      },
      {
        id: "quick-ai-workspace-inventory",
        label: "打开 AI 资产体检",
        description: "查看提示词、配方、模板和记忆卡片的体检与整理入口",
        href: buildAiAssistantHref({
          sectionId: "ai-workspace-assets",
        }),
        icon: Bot,
        modeLabel: "资产体检",
        keywords: [
          "ai",
          "workspace",
          "asset",
          "inventory",
          "prompt",
          "recipe",
          "memory",
          "资产",
          "体检",
          "提示词",
          "配方",
          "记忆",
          "整理",
        ],
      },
      {
        id: "quick-ai-governance-snapshot-record",
        label: "新建 AI 治理快照",
        description: "使用模板记录治理评分、风险指标和治理建议",
        href: buildCustomRecordsHref({
          templateId: "starter_ai_governance_snapshot",
        }),
        icon: ShieldCheck,
        modeLabel: "记录模板",
        keywords: [
          "ai",
          "governance",
          "snapshot",
          "record",
          "治理",
          "快照",
          "评分",
          "记录",
        ],
      },
      {
        id: "quick-ai-governance-action-plan-record",
        label: "新建 AI 治理处置计划",
        description: "使用模板记录治理处置队列、处理入口和验收标准",
        href: buildCustomRecordsHref({
          templateId: "starter_ai_governance_action_plan",
        }),
        icon: ShieldCheck,
        modeLabel: "记录模板",
        keywords: [
          "ai",
          "governance",
          "action plan",
          "record",
          "治理",
          "处置",
          "计划",
          "队列",
        ],
      },
      {
        id: "quick-ai-provider-health-record",
        label: "新建 Provider 健康报告",
        description: "使用模板记录 AI 接口成功率、失败、警告和最近问题",
        href: buildCustomRecordsHref({
          templateId: "starter_ai_provider_health_report",
        }),
        icon: ShieldCheck,
        modeLabel: "记录模板",
        keywords: [
          "ai",
          "provider",
          "health",
          "report",
          "governance",
          "接口",
          "健康",
          "报告",
          "模型",
        ],
      },
      ...aiPlaybookQuickActions,
      {
        id: "quick-ai-review-rule",
        label: "新建复盘自动化",
        description: "打开自动化编辑器并预填周复盘规则",
        href: buildAiAssistantHref({
          sectionId: "ai-automation-panel",
          automationStarter: "review",
        }),
        icon: AlarmClockCheck,
      },
      {
        id: "quick-ai-alerts-rule",
        label: "新建 Alerts 自动化",
        description: "打开自动化编辑器并预填每日提醒规则",
        href: buildAiAssistantHref({
          sectionId: "ai-automation-panel",
          automationStarter: "alerts",
        }),
        icon: AlarmClockCheck,
      },
      {
        id: "quick-upload-file",
        label: "上传文件",
        description: "直接打开文件上传对话框",
        href: buildFileManagerHref({
          openUpload: true,
        }),
        icon: Upload,
      },
      {
        id: "quick-files",
        label: "管理文件",
        description: "打开文件管理和上传入口",
        href: buildFileManagerHref(),
        icon: Files,
      },
      {
        id: "quick-review",
        label: "查看统计复盘",
        description: "打开周/月趋势分析页",
        href: "/review",
        icon: TrendingUp,
      },
      {
        id: "quick-data",
        label: "数据安全",
        description: "打开导出、导入和快照管理",
        href: "/data",
        icon: ShieldCheck,
      },
      {
        id: "quick-search-page",
        label: "打开搜索中心",
        description: query.trim()
          ? `进入完整搜索页继续查看「${query.trim()}」`
          : "进入完整搜索页查看全部结果",
        href: buildSearchCenterHref({
          query,
        }),
        icon: Search,
        shortcut: "Enter",
      },
    ],
    [
      aiRunLogPresetQuickActions,
      aiPlanEvidenceGapQueue,
      aiPlanEvidenceHighRiskTriageHref,
      aiPlanEvidenceSprintHref,
      aiPlanEvidenceStaleTriageHref,
      aiPlaybookQuickActions,
      query,
    ]
  );

  const sections = useMemo(
    () =>
      buildGlobalSearchSections({
        query: deferredQuery,
        runs,
        aiRunLogPresets,
        customRecords,
        templates: customRecordTemplates,
        files,
        problems,
        contests,
        pomodoros,
        sleepRecords,
        scheduleBlocks,
        notifications: notificationItems,
      }),
    [
      aiRunLogPresets,
      contests,
      customRecords,
      customRecordTemplates,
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
  const searchResultActions = useMemo<QuickAction[]>(
    () =>
      sections.flatMap(section =>
        section.items.flatMap(item =>
          (item.actions ?? []).map(action => ({
            id: `search-action-${item.id}-${action.label}`,
            label: `${action.label}：${item.title}`,
            description: `${section.title} · ${item.subtitle}`,
            href: action.href,
            icon: Search,
            modeLabel: item.badge,
            keywords: [section.title, item.title, item.subtitle, action.label],
          }))
        )
      ),
    [sections]
  );

  useEffect(() => {
    if (open) return;
    setQuery("");
  }, [open]);

  const handleNavigate = (href: string, runLogPresetId?: string) => {
    if (runLogPresetId) {
      const serialized = serializeAiRunLogPresets(
        markAiRunLogPresetOpened(aiRunLogPresets, runLogPresetId)
      );
      utils.settings.get.setData({ key: AI_RUN_LOG_PRESETS_KEY }, serialized);
      saveRunLogPresetsSettingMutation.mutate({
        key: AI_RUN_LOG_PRESETS_KEY,
        value: serialized,
      });
    }
    onOpenChange(false);
    setQuery("");
    setLocation(href);
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="命令面板"
      description="搜索页面、模板、记录、文件和快速动作"
      className="sm:max-w-2xl"
    >
      <CommandInput
        value={query}
        onValueChange={setQuery}
        placeholder="搜索页面、记录、文件、AI run、模板，或执行快捷动作..."
      />
      <CommandList className="max-h-[70vh]">
        <CommandEmpty>没有匹配结果。</CommandEmpty>
        {favoriteAiQuickActions.length > 0 ? (
          <>
            <CommandGroup heading="收藏的 AI 动作">
              {favoriteAiQuickActions.map(action => (
                <CommandItem
                  key={action.id}
                  value={`${buildQuickActionValue(action)} 收藏 常用 AI`}
                  onSelect={() =>
                    handleNavigate(action.href, action.runLogPresetId)
                  }
                >
                  <action.icon className="text-muted-foreground" />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span>{action.label}</span>
                    <span className="text-xs text-muted-foreground">
                      {action.description}
                    </span>
                  </div>
                  <CommandShortcut>收藏</CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
          </>
        ) : null}

        {aiRoutineQuickActions.length > 0 ? (
          <>
            <CommandGroup heading="AI 例程">
              {aiRoutineQuickActions.map(action => (
                <CommandItem
                  key={action.id}
                  value={`${buildQuickActionValue(action)} AI 例程 清单`}
                  onSelect={() =>
                    handleNavigate(action.href, action.runLogPresetId)
                  }
                >
                  <action.icon className="text-muted-foreground" />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span>{action.label}</span>
                    <span className="text-xs text-muted-foreground">
                      {action.description}
                    </span>
                  </div>
                  <CommandShortcut>逐步打开</CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
          </>
        ) : null}

        <CommandGroup heading="快速动作">
          {quickActions.map(action => (
            <CommandItem
              key={action.id}
              value={buildQuickActionValue(action)}
              onSelect={() =>
                handleNavigate(action.href, action.runLogPresetId)
              }
            >
              <action.icon className="text-muted-foreground" />
              <div className="flex min-w-0 flex-1 flex-col">
                <span>{action.label}</span>
                <span className="text-xs text-muted-foreground">
                  {action.description}
                </span>
              </div>
              {action.shortcut ? (
                <CommandShortcut>{action.shortcut}</CommandShortcut>
              ) : action.modeLabel ? (
                <CommandShortcut>{action.modeLabel}</CommandShortcut>
              ) : null}
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandSeparator />

        {searchResultActions.length > 0 ? (
          <>
            <CommandGroup heading="搜索结果动作">
              {searchResultActions.map(action => (
                <CommandItem
                  key={action.id}
                  value={`${buildQuickActionValue(action)} 搜索结果动作`}
                  onSelect={() =>
                    handleNavigate(action.href, action.runLogPresetId)
                  }
                >
                  <action.icon className="text-muted-foreground" />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span>{action.label}</span>
                    <span className="text-xs text-muted-foreground">
                      {action.description}
                    </span>
                  </div>
                  {action.modeLabel ? (
                    <CommandShortcut>{action.modeLabel}</CommandShortcut>
                  ) : null}
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
          </>
        ) : null}

        {sections.map(section => (
          <CommandGroup key={section.key} heading={section.title}>
            {section.items.map(item => (
              <CommandItem
                key={item.id}
                value={`${item.title} ${item.subtitle} ${item.badge}`}
                onSelect={() => handleNavigate(item.href)}
              >
                <div className="flex min-w-0 flex-1 flex-col">
                  <span>{item.title}</span>
                  <span className="text-xs text-muted-foreground">
                    {item.subtitle}
                  </span>
                </div>
                <CommandShortcut>{item.badge}</CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
      </CommandList>
    </CommandDialog>
  );
}
