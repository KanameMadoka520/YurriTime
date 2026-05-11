import { buildAiAssistantHref } from "./aiAssistantRoute";
import { buildDashboardAiGovernanceActionSearchHref } from "./dashboardAiGovernanceActionSearch";
import { buildAiPlanEvidenceTemplateHref } from "./aiPlanEvidenceHref";
import { buildFileManagerHref } from "./filesRoute";
import { buildSearchCenterHref } from "./searchRoute";
import type { AiPlaybookRecommendationFeedback } from "./aiRecommendationFeedbacks";
import type { AiPlaybookCustomRecommendationRule } from "./aiRecommendationCustomRules";
import type { AiPlaybookRecommendationScoreBreakdownItem } from "./aiRecommendationSignals";
export type {
  AiPlaybookRecommendationScoreBreakdownItem,
  AiPlaybookRecommendationSignalType,
} from "./aiRecommendationSignals";
export {
  getAiPlaybookRecommendationPrimarySignalWeightLabel,
  getAiPlaybookRecommendationScoreItemSignalType,
  getAiPlaybookRecommendationSecondarySignalWeightLabel,
  getAiPlaybookRecommendationSignalType,
  getAiPlaybookRecommendationSignalTypeLabel,
  getAiPlaybookSecondaryRecommendationSignalScore,
} from "./aiRecommendationSignals";
export { listRecommendedAiPlaybookActions } from "./aiRecommendationGenerator";

export type AiActionFile = {
  id: number;
  filename: string;
  createdAt?: string | Date | null;
};

export type AiActionPendingRun = {
  id: string;
  status?: string | null;
  createdAt?: string | Date | null;
};

export type AiActionCustomRecord = {
  id: number;
  date?: string | Date | null;
  createdAt?: string | Date | null;
  recordType?: string | null;
  title?: string | null;
  tags?: readonly string[] | null;
  notes?: string | null;
};

export type AiPlaybookGroupId =
  | "review-planning"
  | "memory-file"
  | "alerts-workflow"
  | "approval";

export type AiPlaybookIconKey =
  | "review"
  | "planning"
  | "approval"
  | "memory"
  | "file"
  | "project"
  | "alerts"
  | "workflow";

export type AiPlaybookActionLaunchKind = "record-template" | "search";

export type AiPlaybookAction = {
  id: string;
  label: string;
  description: string;
  href: string;
  groupId: AiPlaybookGroupId;
  iconKey: AiPlaybookIconKey;
  autoRun: boolean;
  keywords?: readonly string[];
  producesDraft?: boolean;
  requiresFile?: boolean;
  fallback?: boolean;
  showInCommandPalette?: boolean;
  launchKind?: AiPlaybookActionLaunchKind;
};

export type AiPlaybookActionLaunchDisplayInput = {
  autoRun?: boolean;
  fallback?: boolean;
  launchKind?: AiPlaybookActionLaunchKind;
};

export type AiPlaybookContext = {
  latestFile?: AiActionFile | null;
  firstPendingRun?: AiActionPendingRun | null;
};

export type AiPlaybookRecommendation = {
  action: AiPlaybookAction;
  reason: string;
  details: readonly string[];
  score: number;
  scoreBreakdown: readonly AiPlaybookRecommendationScoreBreakdownItem[];
};

export type AiPlaybookRecommendationContext = AiPlaybookContext & {
  customRecords?: readonly AiActionCustomRecord[];
  governanceActionStatus?: {
    activeCount: number;
    dismissedCount: number;
    completedCount: number;
  } | null;
  customRecommendationRules?: readonly AiPlaybookCustomRecommendationRule[];
  recommendationFeedbacks?: readonly AiPlaybookRecommendationFeedback[];
  now?: Date | string | null;
  limit?: number;
};

export const AI_PLAYBOOK_GROUPS: Array<{
  id: AiPlaybookGroupId;
  label: string;
  description: string;
}> = [
  {
    id: "review-planning",
    label: "复盘与规划",
    description: "把近期记录转成复盘、计划和下一步动作。",
  },
  {
    id: "memory-file",
    label: "记忆与文件",
    description: "查询个人历史，分析附件，并把文件转成结构化草稿。",
  },
  {
    id: "alerts-workflow",
    label: "提醒与工作流",
    description: "生成异常提醒，或启动带目标的 Agent 工作流。",
  },
  {
    id: "approval",
    label: "审批与确认",
    description: "查看待确认草稿，保持 AI 写入可审计。",
  },
];

const PROJECT_PLAN_GOAL =
  "梳理当前项目优先级，并给出接下来一周最值得推进的动作。";
const AI_PLAN_REFINEMENT_GOAL =
  "根据最近 AI 计划复查结果，修正下一步计划并补齐执行证据。";
const AI_PLAN_EVIDENCE_PLACEHOLDER_PLAN = {
  title: "最近 AI 计划",
  tags: ["ai", "plan"],
  summary: "从这里补记最近 AI 计划后的真实执行证据。",
} as const;
const CUSTOM_RECORD_REVIEW_QUESTION =
  "请基于 YurriTime 最近的自定义记录，做一次面向行动的记录系统复盘：总结记录类型、标签、模板覆盖、自由记录质量、数值字段可比性和下周最值得降低摩擦的记录动作。不要臆造不存在的记录。";
const MEMORY_QUESTION = "我最近两周最值得复盘的变化是什么？";
const FILE_ANALYSIS_PROMPT =
  "总结这份文件，并提炼出值得进入 YurriTime 的记录、行动项和后续追问。";
const FILE_PROJECT_PROMPT =
  "请从这份文件中提炼适合写入 YurriTime 的结构化项目节点草稿，优先生成 recordType=project 的记录，覆盖标题、状态、影响、下一步和相关标签。";
const FILE_QUESTION = "这份资料最值得转化成哪些行动？";
const FILE_WORKFLOW_PROMPT =
  "基于这份文件生成一个可执行的下一步工作流，列出关键步骤、风险和需要确认的写入项。";
const RECOVERY_WORKFLOW_OBJECTIVE =
  "根据最近状态，生成下一周更稳的恢复型节奏安排，优先修正睡眠、专注和训练负荷。";
const GROUP_BY_ID = new Map(AI_PLAYBOOK_GROUPS.map(group => [group.id, group]));

function toTime(value: string | Date | null | undefined) {
  if (!value) return 0;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

export function isValidAiActionFileId(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

export function pickLatestAiActionFile<T extends AiActionFile>(
  files: readonly T[]
) {
  return (
    [...files]
      .filter(file => isValidAiActionFileId(file.id))
      .sort(
        (left, right) => toTime(right.createdAt) - toTime(left.createdAt)
      )[0] ?? null
  );
}

export function pickNextPendingAiActionRun<T extends AiActionPendingRun>(
  runs: readonly T[]
) {
  return (
    [...runs]
      .filter(run => run.status === "preview_ready")
      .sort((left, right) => toTime(left.createdAt) - toTime(right.createdAt))
      .find(run => run.id.trim().length > 0) ?? null
  );
}

export function formatAiActionFileTimestamp(
  value: string | Date | null | undefined
) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 16).replace("T", " ");
}

function normalizeAiPlaybookSearchQuery(value: string | null | undefined) {
  return (value ?? "").trim().toLocaleLowerCase();
}

export function getAiPlaybookActionSearchText(action: AiPlaybookAction) {
  const group = GROUP_BY_ID.get(action.groupId);
  return [
    action.id,
    action.label,
    action.description,
    group?.label,
    group?.description,
    ...(action.keywords ?? []),
  ]
    .filter((value): value is string => typeof value === "string")
    .join(" ")
    .toLocaleLowerCase();
}

export function filterAiPlaybookActions(
  actions: readonly AiPlaybookAction[],
  options: {
    query?: string | null;
    groupId?: AiPlaybookGroupId | "all";
  } = {}
) {
  const query = normalizeAiPlaybookSearchQuery(options.query);
  const tokens = query.split(/\s+/).filter(Boolean);
  const groupId = options.groupId ?? "all";

  return actions.filter(action => {
    if (groupId !== "all" && action.groupId !== groupId) return false;
    if (tokens.length === 0) return true;

    const searchText = getAiPlaybookActionSearchText(action);
    return tokens.every(token => searchText.includes(token));
  });
}

export function getAiPlaybookActionButtonLabel(
  action: AiPlaybookActionLaunchDisplayInput
) {
  if (action.fallback) return "去上传";
  if (action.launchKind === "search") return "查找";
  return action.autoRun ? "运行" : "打开";
}

export function getAiPlaybookActionModeBadgeLabel(
  action: AiPlaybookActionLaunchDisplayInput,
  options: { manualLabel?: string } = {}
) {
  if (action.launchKind === "record-template") return "记录模板";
  if (action.launchKind === "search") return "搜索";
  return action.autoRun ? "自动运行" : (options.manualLabel ?? "手动确认");
}

export function getAiPlaybookActionLaunchHint(
  action: AiPlaybookActionLaunchDisplayInput
) {
  if (action.launchKind === "record-template") {
    return "打开预填记录模板，不会自动调用 AI。";
  }
  if (action.launchKind === "search") {
    return "打开搜索中心，不会自动调用 AI。";
  }
  return "";
}

function formatLatestFileLabel(prefix: string, file: AiActionFile) {
  const timestamp = formatAiActionFileTimestamp(file.createdAt);
  return `${prefix} ${file.filename}${timestamp ? ` · ${timestamp}` : ""}`;
}

export function buildAiPlaybookActions(
  context: AiPlaybookContext = {}
): AiPlaybookAction[] {
  const latestFile =
    context.latestFile && isValidAiActionFileId(context.latestFile.id)
      ? context.latestFile
      : null;
  const firstPendingRun = context.firstPendingRun ?? null;

  return [
    {
      id: "quick-ai-review",
      label: "生成 AI 复盘",
      description: "直接运行一轮周复盘并打开结果",
      href: buildAiAssistantHref({
        action: "review",
        autoRun: true,
        reviewPeriod: "week",
      }),
      groupId: "review-planning",
      iconKey: "review",
      autoRun: true,
      keywords: [
        "review",
        "weekly",
        "week",
        "周报",
        "周复盘",
        "复盘",
        "总结",
        "趋势",
      ],
      showInCommandPalette: true,
    },
    {
      id: "quick-project-plan",
      label: "项目 AI 规划",
      description: "让 AI 梳理当前项目优先级并生成下一步安排",
      href: buildAiAssistantHref({
        action: "planning",
        autoRun: true,
        planHorizon: "week",
        planGoal: PROJECT_PLAN_GOAL,
      }),
      groupId: "review-planning",
      iconKey: "planning",
      autoRun: true,
      keywords: [
        "plan",
        "planning",
        "project",
        "weekly plan",
        "规划",
        "计划",
        "项目",
        "下一步",
        "优先级",
      ],
      producesDraft: true,
      showInCommandPalette: true,
    },
    {
      id: "quick-custom-record-review",
      label: "自定义记录 AI 复盘",
      description:
        "让 AI 复盘最近自定义记录结构，找出模板、标签和记录摩擦的改进点",
      href: buildAiAssistantHref({
        action: "memory-query",
        autoRun: true,
        memoryQuestion: CUSTOM_RECORD_REVIEW_QUESTION,
      }),
      groupId: "review-planning",
      iconKey: "review",
      autoRun: true,
      keywords: [
        "custom records",
        "records",
        "journal",
        "template",
        "tags",
        "自定义记录",
        "记录复盘",
        "模板覆盖",
        "自由记录",
        "标签",
        "降低摩擦",
      ],
      showInCommandPalette: true,
    },
    {
      id: "quick-ai-plan-refine",
      label: "修正下一步计划",
      description: "根据最近 AI 计划复查结果生成下一轮修正计划",
      href: buildAiAssistantHref({
        action: "planning",
        autoRun: true,
        planHorizon: "week",
        planGoal: AI_PLAN_REFINEMENT_GOAL,
      }),
      groupId: "review-planning",
      iconKey: "planning",
      autoRun: true,
      keywords: [
        "plan",
        "planning",
        "refine",
        "followup",
        "follow-up",
        "复查",
        "修正",
        "校准",
        "偏差",
        "下一步",
      ],
      producesDraft: true,
      showInCommandPalette: true,
    },
    {
      id: "quick-ai-plan-evidence",
      label: "补记计划证据",
      description: "打开 AI 计划执行证据模板，补齐计划后的实际推进记录",
      href: buildAiPlanEvidenceTemplateHref({
        plan: AI_PLAN_EVIDENCE_PLACEHOLDER_PLAN,
        evidenceStatus: "partial",
        evidenceScore: 50,
        evidenceResult:
          "请写下实际完成内容、可验证结果，以及它对应的计划信号。",
        verificationMethod:
          "请写下如何验证这条证据，例如测试通过、复盘截图、文件产物、运行日志或人工验收。",
        artifactRef:
          "请填写文件名、链接、commit、记录 ID 或截图说明；没有产物时说明原因。",
        nextGap: "请补充还缺什么证据、阻塞原因或下一步修正动作。",
        noteLines: [
          "这是通用补记入口；如果从推荐或趋势页进入，会自动带入具体计划上下文。",
        ],
      }),
      groupId: "review-planning",
      iconKey: "project",
      autoRun: false,
      launchKind: "record-template",
      keywords: [
        "plan",
        "evidence",
        "record",
        "execution",
        "followup",
        "follow-up",
        "计划",
        "证据",
        "执行",
        "补记",
        "记录",
        "跟进",
      ],
      showInCommandPalette: true,
    },
    {
      id: "quick-ai-evidence-gaps",
      label: "查找证据缺口",
      description: "打开搜索中心，列出缺验证或缺产物的 AI 计划执行证据",
      href: buildSearchCenterHref({
        query: "证据缺口",
        section: "evidence-gaps",
      }),
      groupId: "review-planning",
      iconKey: "project",
      autoRun: false,
      launchKind: "search",
      keywords: [
        "plan",
        "evidence",
        "gap",
        "support",
        "search",
        "缺口",
        "缺验证",
        "缺产物",
        "证据缺口",
        "支撑缺口",
        "查找",
        "搜索",
      ],
      showInCommandPalette: true,
    },
    {
      id: "quick-ai-governance-active-actions",
      label: "查找可执行治理行动",
      description: "打开搜索中心，查看仍处于可执行状态的 AI 治理行动记录",
      href: buildDashboardAiGovernanceActionSearchHref("active"),
      groupId: "review-planning",
      iconKey: "review",
      autoRun: false,
      launchKind: "search",
      keywords: [
        "governance",
        "action",
        "active",
        "review",
        "search",
        "治理",
        "行动",
        "可执行",
        "待处理",
        "查找",
        "搜索",
      ],
      showInCommandPalette: true,
    },
    {
      id: "quick-ai-governance-dismissed-actions",
      label: "查找已暂隐治理行动",
      description: "打开搜索中心，查看已暂时隐藏的 AI 治理行动记录",
      href: buildDashboardAiGovernanceActionSearchHref("dismissed"),
      groupId: "review-planning",
      iconKey: "review",
      autoRun: false,
      launchKind: "search",
      keywords: [
        "governance",
        "action",
        "dismissed",
        "search",
        "治理",
        "行动",
        "暂隐",
        "隐藏",
        "已隐藏",
        "查找",
        "搜索",
      ],
      showInCommandPalette: true,
    },
    {
      id: "quick-ai-governance-completed-actions",
      label: "查找已处理治理行动",
      description: "打开搜索中心，查看已标记处理的 AI 治理行动记录",
      href: buildDashboardAiGovernanceActionSearchHref("completed"),
      groupId: "review-planning",
      iconKey: "review",
      autoRun: false,
      launchKind: "search",
      keywords: [
        "governance",
        "action",
        "completed",
        "done",
        "search",
        "治理",
        "行动",
        "已处理",
        "已完成",
        "完成",
        "查找",
        "搜索",
      ],
      showInCommandPalette: true,
    },
    {
      id: "quick-ai-memory",
      label: "AI 趋势问答",
      description: "直接运行数据问答，查看最近记录里的模式",
      href: buildAiAssistantHref({
        action: "memory-query",
        autoRun: true,
        memoryQuestion: MEMORY_QUESTION,
      }),
      groupId: "memory-file",
      iconKey: "memory",
      autoRun: true,
      keywords: [
        "memory",
        "query",
        "qa",
        "history",
        "记忆",
        "问答",
        "查询",
        "历史",
        "变化",
      ],
      showInCommandPalette: true,
    },
    {
      id: "quick-ai-file",
      label: "打开文件智能",
      description: latestFile
        ? formatLatestFileLabel("直接分析最近文件", latestFile)
        : "当前还没有文件，先去上传附件",
      href: latestFile
        ? buildAiAssistantHref({
            action: "file-analysis",
            autoRun: true,
            fileId: latestFile.id,
            filePrompt: FILE_ANALYSIS_PROMPT,
          })
        : buildFileManagerHref({
            openUpload: true,
          }),
      groupId: "memory-file",
      iconKey: "file",
      autoRun: Boolean(latestFile),
      keywords: [
        "file",
        "latest file",
        "analysis",
        "attachment",
        "文件",
        "资料",
        "附件",
        "分析",
        "总结",
        "最新文件",
      ],
      requiresFile: true,
      fallback: !latestFile,
      showInCommandPalette: true,
    },
    {
      id: "quick-file-project-draft",
      label: "文件转项目草稿",
      description: latestFile
        ? formatLatestFileLabel("提炼项目节点草稿", latestFile)
        : "当前还没有文件，先去上传附件",
      href: latestFile
        ? buildAiAssistantHref({
            action: "file-record-preview",
            autoRun: true,
            fileId: latestFile.id,
            filePrompt: FILE_PROJECT_PROMPT,
          })
        : buildFileManagerHref({
            openUpload: true,
          }),
      groupId: "memory-file",
      iconKey: "project",
      autoRun: Boolean(latestFile),
      keywords: [
        "file",
        "project",
        "draft",
        "record",
        "文件",
        "项目",
        "草稿",
        "记录",
        "结构化",
      ],
      producesDraft: Boolean(latestFile),
      requiresFile: true,
      fallback: !latestFile,
      showInCommandPalette: true,
    },
    {
      id: "quick-file-question",
      label: "询问最新文件",
      description: latestFile
        ? formatLatestFileLabel("向最新文件提问", latestFile)
        : "当前还没有文件，先去上传附件",
      href: latestFile
        ? buildAiAssistantHref({
            action: "file-query",
            autoRun: true,
            fileId: latestFile.id,
            fileQuestion: FILE_QUESTION,
          })
        : buildFileManagerHref({
            openUpload: true,
          }),
      groupId: "memory-file",
      iconKey: "file",
      autoRun: Boolean(latestFile),
      keywords: [
        "file",
        "question",
        "qa",
        "ask",
        "文件",
        "资料",
        "提问",
        "问答",
        "latest file",
        "最新文件",
      ],
      requiresFile: true,
      fallback: !latestFile,
      showInCommandPalette: true,
    },
    {
      id: "quick-file-workflow",
      label: "文件生成工作流",
      description: latestFile
        ? formatLatestFileLabel("基于最新文件生成工作流", latestFile)
        : "当前还没有文件，先去上传附件",
      href: latestFile
        ? buildAiAssistantHref({
            action: "file-workflow",
            autoRun: true,
            fileId: latestFile.id,
            filePrompt: FILE_WORKFLOW_PROMPT,
          })
        : buildFileManagerHref({
            openUpload: true,
          }),
      groupId: "memory-file",
      iconKey: "workflow",
      autoRun: Boolean(latestFile),
      keywords: [
        "file",
        "workflow",
        "agent",
        "steps",
        "文件",
        "工作流",
        "流程",
        "步骤",
        "行动",
      ],
      producesDraft: Boolean(latestFile),
      requiresFile: true,
      fallback: !latestFile,
      showInCommandPalette: true,
    },
    {
      id: "quick-ai-alerts-now",
      label: "生成 AI Alerts",
      description: "直接运行一轮 AI Alerts 并打开结果",
      href: buildAiAssistantHref({
        action: "alerts",
        autoRun: true,
      }),
      groupId: "alerts-workflow",
      iconKey: "alerts",
      autoRun: true,
      keywords: [
        "alerts",
        "alert",
        "risk",
        "notification",
        "提醒",
        "预警",
        "风险",
        "异常",
      ],
      showInCommandPalette: true,
    },
    {
      id: "quick-ai-workflow",
      label: "恢复型工作流",
      description: "直接运行下一周恢复节奏的 Agent workflow",
      href: buildAiAssistantHref({
        action: "workflow",
        autoRun: true,
        workflowPeriod: "week",
        workflowHorizon: "week",
        workflowObjective: RECOVERY_WORKFLOW_OBJECTIVE,
      }),
      groupId: "alerts-workflow",
      iconKey: "workflow",
      autoRun: true,
      keywords: [
        "workflow",
        "agent",
        "recovery",
        "plan",
        "工作流",
        "恢复",
        "节奏",
        "计划",
        "agentic",
      ],
      producesDraft: true,
      showInCommandPalette: true,
    },
    {
      id: "quick-ai-approvals",
      label: "打开待审批",
      description: firstPendingRun
        ? "直达第一条待审批 AI 草稿"
        : "打开 AI Agent 页面",
      href: firstPendingRun
        ? buildAiAssistantHref({ runId: firstPendingRun.id })
        : buildAiAssistantHref({ sectionId: "ai-approval-inbox" }),
      groupId: "approval",
      iconKey: "approval",
      autoRun: false,
      keywords: [
        "approval",
        "approve",
        "preview",
        "draft",
        "审批",
        "确认",
        "草稿",
        "预览",
        "待确认",
      ],
      showInCommandPalette: true,
    },
  ];
}
