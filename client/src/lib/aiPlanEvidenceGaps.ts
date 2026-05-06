import {
  extractAiPlanEvidenceSupportFromNotes,
  formatAiPlanEvidenceSupportGaps,
  getAiPlanEvidenceSupportBadges,
  getAiPlanEvidenceSupportGaps,
  type AiPlanEvidenceSupportGap,
} from "./aiPlanEvidenceSupport";
import { buildAiAssistantHref } from "./aiAssistantRoute";
import { buildAiPlanEvidenceTemplateHref } from "./aiPlanEvidenceHref";
import { buildCustomRecordsHref } from "./recordsRoute";

export type AiPlanEvidenceGapRecord = {
  id: number;
  date: string;
  createdAt?: string | Date | null;
  title: string;
  recordType: string;
  value: number | null;
  unit?: string | null;
  tags: readonly string[];
  notes: string | null | undefined;
};

export type AiPlanEvidenceGapRiskLevel = "critical" | "high" | "medium" | "low";

export type AiPlanEvidenceGapSlaLevel = "ok" | "watch" | "overdue" | "critical";

export type AiPlanEvidenceGapNextActionKind =
  | "fill-both"
  | "fill-artifact"
  | "fill-verification";

export type AiPlanEvidenceGapAgeBucket =
  | "today"
  | "recent"
  | "stale"
  | "critical";

export type AiPlanEvidenceGapConfirmationLevel = "low" | "medium" | "high";

export type AiPlanEvidenceGapQueuePlanScope =
  | "all"
  | "filtered"
  | "high-risk"
  | "stale";

export type AiPlanEvidenceGapHealthAdviceSeverity =
  | "critical"
  | "warning"
  | "info"
  | "success";

export type AiPlanEvidenceGapHealthAdvice = {
  id: string;
  severity: AiPlanEvidenceGapHealthAdviceSeverity;
  title: string;
  body: string;
  actionLabel?: string;
  actionHref?: string;
};

export type AiPlanEvidenceGapSearchAliasKey =
  | "generic"
  | "missingVerification"
  | "missingArtifact"
  | "highRisk"
  | "stale"
  | "overdue"
  | "dailyWorklist"
  | "sprint"
  | "quickWin"
  | "needsConfirmation"
  | "directFill"
  | "recipes"
  | "critical"
  | "mediumRisk"
  | "lowRisk";

export type AiPlanEvidenceGapSearchAlias = {
  key: AiPlanEvidenceGapSearchAliasKey;
  canonicalQuery: string;
  aliases: readonly string[];
};

export type AiPlanEvidenceGapExpandedQuery = {
  normalizedQuery: string;
  canonicalQuery: string;
  aliases: readonly string[];
  aliasKeys: readonly AiPlanEvidenceGapSearchAliasKey[];
  isGeneric: boolean;
};

export type AiPlanEvidenceGapItem = {
  id: number;
  title: string;
  date: string;
  value: number | null;
  unit: string;
  ageDays: number;
  ageLabel: string;
  isStale: boolean;
  slaLevel: AiPlanEvidenceGapSlaLevel;
  slaLabel: string;
  slaDescription: string;
  ageBucket: AiPlanEvidenceGapAgeBucket;
  ageBucketLabel: string;
  riskScore: number;
  riskLevel: AiPlanEvidenceGapRiskLevel;
  riskLabel: string;
  priority: "critical" | "artifact" | "verification";
  priorityLabel: string;
  priorityScore: number;
  rankReason: string;
  rankReasonParts: string[];
  supportGaps: AiPlanEvidenceSupportGap[];
  supportGapText: string;
  supportBadges: string[];
  nextActionKind: AiPlanEvidenceGapNextActionKind;
  nextActionLabel: string;
  nextActionText: string;
  effortMinutes: number;
  effortLabel: string;
  effortReason: string;
  confirmationLevel: AiPlanEvidenceGapConfirmationLevel;
  confirmationLabel: string;
  confirmationReason: string;
  confirmationQuestions: string[];
  confirmationQuestionText: string;
  verificationRecipe: string;
  artifactRecipe: string;
  minimumDoneText: string;
  recordHref: string;
  fillHref: string;
  aiHelpHref: string;
};

export type AiPlanEvidenceGapQueue = {
  total: number;
  allTotal: number;
  missingVerification: number;
  missingArtifact: number;
  todayTotal: number;
  recentTotal: number;
  staleTotal: number;
  overdueTotal: number;
  criticalOverdueTotal: number;
  highRiskTotal: number;
  needsConfirmationTotal: number;
  mustConfirmTotal: number;
  directFillTotal: number;
  quickWinTotal: number;
  quickWinMinutes: number;
  debtScore: number;
  debtLevel: "critical" | "high" | "medium" | "low" | "none";
  debtLabel: string;
  debtSummary: string;
  slaSummary: string;
  oldestAgeDays: number;
  query: string;
  isFiltered: boolean;
  nextItem: AiPlanEvidenceGapItem | null;
  oldestItem: AiPlanEvidenceGapItem | null;
  aiTriageHref: string | null;
  dailyWorklistHref: string | null;
  sprintHref: string | null;
  quickWinHref: string | null;
  confirmationQuestionsHref: string | null;
  items: AiPlanEvidenceGapItem[];
};

const WATCH_GAP_DAYS = 3;
const STALE_GAP_DAYS = 7;
const CRITICAL_STALE_GAP_DAYS = 14;
const TRIAGE_ITEM_LIMIT = 6;
const DAILY_WORKLIST_LIMIT = 5;
const QUICK_WIN_LIMIT = 5;
const SPRINT_BUDGET_MINUTES = 15;
const MAX_DEBT_SCORE = 100;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const AI_PLAN_EVIDENCE_GAP_SEARCH_ALIASES: readonly AiPlanEvidenceGapSearchAlias[] =
  [
    {
      key: "generic",
      canonicalQuery: "证据缺口",
      aliases: [
        "证据缺口",
        "支撑缺口",
        "缺口",
        "待补证据",
        "补证据",
        "ai证据",
        "ai 证据",
        "计划证据",
      ],
    },
    {
      key: "missingVerification",
      canonicalQuery: "缺验证",
      aliases: ["缺验证", "验证缺失", "无验证", "验证方式", "补验证"],
    },
    {
      key: "missingArtifact",
      canonicalQuery: "缺产物",
      aliases: [
        "缺产物",
        "产物缺失",
        "无产物",
        "证据产物",
        "补产物",
        "缺附件",
        "缺commit",
        "缺截图",
      ],
    },
    {
      key: "highRisk",
      canonicalQuery: "高风险",
      aliases: [
        "高风险",
        "极高风险",
        "critical",
        "high",
        "风险高",
        "严重证据债务",
        "优先处理",
      ],
    },
    {
      key: "stale",
      canonicalQuery: "长期积压",
      aliases: ["长期积压", "积压", "过期", "陈旧", "stale", "超过7天"],
    },
    {
      key: "overdue",
      canonicalQuery: "超期",
      aliases: ["超期", "已超期", "严重超期", "临近超期", "sla", "SLA", "逾期"],
    },
    {
      key: "dailyWorklist",
      canonicalQuery: "今日清单",
      aliases: [
        "今日清单",
        "今日处理",
        "今日补证据",
        "执行清单",
        "工作清单",
        "worklist",
        "daily",
      ],
    },
    {
      key: "sprint",
      canonicalQuery: "15分钟冲刺",
      aliases: [
        "15分钟冲刺",
        "15 分钟冲刺",
        "冲刺",
        "快速补证据",
        "短时处理",
        "sprint",
      ],
    },
    {
      key: "quickWin",
      canonicalQuery: "快赢补证据",
      aliases: [
        "快赢",
        "快赢补证据",
        "5分钟快补",
        "5 分钟快补",
        "低成本清单",
        "快速清债",
        "低风险快补",
      ],
    },
    {
      key: "needsConfirmation",
      canonicalQuery: "待确认",
      aliases: [
        "待确认",
        "需要确认",
        "必须确认",
        "需要复核",
        "确认成本",
        "确认问题",
        "问题包",
        "用户确认",
        "不能直接补",
      ],
    },
    {
      key: "directFill",
      canonicalQuery: "可直接补",
      aliases: [
        "可直接补",
        "直接补",
        "低确认成本",
        "低风险补齐",
        "快补",
        "无需确认",
      ],
    },
    {
      key: "recipes",
      canonicalQuery: "补齐配方",
      aliases: [
        "补齐配方",
        "证据配方",
        "验证配方",
        "产物配方",
        "最小完成标准",
        "完成标准",
        "done 标准",
        "done标准",
      ],
    },
    {
      key: "critical",
      canonicalQuery: "双缺口",
      aliases: ["最高优先级", "双缺口", "验证和产物都缺"],
    },
    {
      key: "mediumRisk",
      canonicalQuery: "中风险",
      aliases: ["中风险", "中等风险", "medium"],
    },
    {
      key: "lowRisk",
      canonicalQuery: "低风险",
      aliases: ["低风险", "轻风险", "low"],
    },
  ];

function isAiPlanEvidenceRecord(record: AiPlanEvidenceGapRecord) {
  return record.recordType === "ai-plan-evidence";
}

function toTime(record: AiPlanEvidenceGapRecord) {
  const time = new Date(record.createdAt ?? record.date).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function toUtcDayStart(value: string | Date | null | undefined) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function getGapAgeDays(record: AiPlanEvidenceGapRecord, now: Date) {
  const recordDay =
    toUtcDayStart(record.date) ?? toUtcDayStart(record.createdAt);
  const nowDay = toUtcDayStart(now);
  if (recordDay == null || nowDay == null) return 0;
  return Math.max(0, Math.floor((nowDay - recordDay) / MS_PER_DAY));
}

function formatGapAgeLabel(ageDays: number) {
  if (ageDays <= 0) return "今天记录";
  if (ageDays === 1) return "积压 1 天";
  return `积压 ${ageDays} 天`;
}

function formatAiPlanEvidenceGapAgeBucketLabel(ageDays: number) {
  if (ageDays <= 0) return "今日新增";
  if (ageDays < WATCH_GAP_DAYS) return "新近记录";
  if (ageDays < STALE_GAP_DAYS) return "临近超期";
  if (ageDays < CRITICAL_STALE_GAP_DAYS) return "长期积压";
  return "严重超期";
}

function getAiPlanEvidenceGapSla(input: { ageDays: number; isStale: boolean }) {
  if (input.ageDays >= CRITICAL_STALE_GAP_DAYS) {
    return {
      slaLevel: "critical" as const,
      slaLabel: "严重超期",
      slaDescription: `${input.ageDays} 天未补齐，需要立即处理并保留保守说明。`,
      ageBucket: "critical" as const,
      ageBucketLabel: "严重超期",
    };
  }

  if (input.isStale) {
    return {
      slaLevel: "overdue" as const,
      slaLabel: "已超期",
      slaDescription: `${input.ageDays} 天未补齐，已超过默认 7 天阈值。`,
      ageBucket: "stale" as const,
      ageBucketLabel: "长期积压",
    };
  }

  if (input.ageDays >= WATCH_GAP_DAYS) {
    return {
      slaLevel: "watch" as const,
      slaLabel: "临近超期",
      slaDescription: `${input.ageDays} 天未补齐，建议尽快安排处理。`,
      ageBucket: "recent" as const,
      ageBucketLabel: "临近超期",
    };
  }

  return {
    slaLevel: "ok" as const,
    slaLabel: "正常",
    slaDescription: "最近新增，可按队列顺序正常补齐。",
    ageBucket: input.ageDays <= 0 ? ("today" as const) : ("recent" as const),
    ageBucketLabel: formatAiPlanEvidenceGapAgeBucketLabel(input.ageDays),
  };
}

function normalizeNow(value: string | Date | null | undefined) {
  if (!value) return new Date();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function getAiPlanEvidenceGapPriority(
  gaps: readonly AiPlanEvidenceSupportGap[]
) {
  const missingVerification = gaps.includes("验证方式");
  const missingArtifact = gaps.includes("证据产物");

  if (missingVerification && missingArtifact) {
    return {
      priority: "critical" as const,
      priorityLabel: "最高优先级",
      priorityScore: 30,
    };
  }

  if (missingArtifact) {
    return {
      priority: "artifact" as const,
      priorityLabel: "优先补产物",
      priorityScore: 20,
    };
  }

  return {
    priority: "verification" as const,
    priorityLabel: "补验证方式",
    priorityScore: 10,
  };
}

function getAiPlanEvidenceGapRisk(input: {
  priorityScore: number;
  ageDays: number;
  isStale: boolean;
}) {
  const ageBonus = Math.min(15, Math.floor(input.ageDays / 7) * 5);
  const staleBonus = input.isStale ? 10 : 0;
  const riskScore = Math.min(
    MAX_DEBT_SCORE,
    input.priorityScore + ageBonus + staleBonus
  );

  if (riskScore >= 45) {
    return {
      riskScore,
      riskLevel: "critical" as const,
      riskLabel: "极高风险",
    };
  }

  if (riskScore >= 30) {
    return {
      riskScore,
      riskLevel: "high" as const,
      riskLabel: "高风险",
    };
  }

  if (riskScore >= 20) {
    return {
      riskScore,
      riskLevel: "medium" as const,
      riskLabel: "中风险",
    };
  }

  return {
    riskScore,
    riskLevel: "low" as const,
    riskLabel: "低风险",
  };
}

function getAiPlanEvidenceGapRankReason(input: {
  priorityLabel: string;
  supportGapText: string;
  ageLabel: string;
  riskLabel: string;
  riskScore: number;
  isStale: boolean;
}) {
  const parts = [
    `${input.priorityLabel}：缺少${input.supportGapText}`,
    `${input.riskLabel} ${input.riskScore} 分`,
    input.ageLabel,
    ...(input.isStale ? ["长期积压"] : []),
  ];

  return {
    rankReason: parts.join("；"),
    rankReasonParts: parts,
  };
}

function getAiPlanEvidenceGapNextAction(
  gaps: readonly AiPlanEvidenceSupportGap[]
) {
  const missingVerification = gaps.includes("验证方式");
  const missingArtifact = gaps.includes("证据产物");

  if (missingVerification && missingArtifact) {
    return {
      nextActionKind: "fill-both" as const,
      nextActionLabel: "补验证和产物",
      nextActionText:
        "先写明这条证据如何验证，再补一个可回溯的产物引用或保守占位。",
    };
  }

  if (missingArtifact) {
    return {
      nextActionKind: "fill-artifact" as const,
      nextActionLabel: "补证据产物",
      nextActionText:
        "补充文件、commit、附件、截图说明、记录 ID 或外部链接等可回溯产物。",
    };
  }

  return {
    nextActionKind: "fill-verification" as const,
    nextActionLabel: "补验证方式",
    nextActionText:
      "补充测试通过、运行日志、人工验收、截图复盘或对照记录等验证方式。",
  };
}

function getAiPlanEvidenceGapConfirmation(input: {
  support: {
    verificationMethod: string;
    artifactRef: string;
  };
  supportGaps: readonly AiPlanEvidenceSupportGap[];
  slaLevel?: AiPlanEvidenceGapSlaLevel;
}) {
  const missingVerification = input.supportGaps.includes("验证方式");
  const missingArtifact = input.supportGaps.includes("证据产物");
  const hasArtifact = Boolean(input.support.artifactRef.trim());
  const isOverdue =
    input.slaLevel === "critical" || input.slaLevel === "overdue";

  if (missingVerification && missingArtifact) {
    return {
      confirmationLevel: "high" as const,
      confirmationLabel: "必须确认",
      confirmationReason:
        "验证方式和证据产物都缺失，不能从描述中安全推断真实产物。",
      confirmationQuestions: [
        "这条执行证据实际使用了哪种验证方式？",
        "是否存在可回溯产物，例如文件、commit、附件、截图、记录 ID 或链接？",
        "如果暂时没有产物，应该写入什么保守占位和后续追踪动作？",
      ],
    };
  }

  if (missingArtifact) {
    return {
      confirmationLevel: "medium" as const,
      confirmationLabel: "需要复核",
      confirmationReason:
        "证据产物缺失，需要确认真实文件、commit、附件、截图或记录 ID 后再补齐。",
      confirmationQuestions: [
        "这条证据对应的真实产物是什么？",
        "产物应写成文件路径、commit、附件、截图说明、记录 ID 还是外部链接？",
        "如果真实产物还没有生成，下一步应该由谁补、何时补？",
      ],
    };
  }

  if (missingVerification && hasArtifact && isOverdue) {
    return {
      confirmationLevel: "medium" as const,
      confirmationLabel: "需要复核",
      confirmationReason:
        "已有产物但记录已超期，补验证方式前应复核产物仍能支撑这条证据。",
      confirmationQuestions: [
        "已有产物是否仍能支撑这条执行证据？",
        "应采用哪种最小验证方式：测试、日志、人工验收、截图复盘还是对照记录？",
        "验证说明是否需要标注为基于既有产物的复核？",
      ],
    };
  }

  return {
    confirmationLevel: "low" as const,
    confirmationLabel: "可直接补",
    confirmationReason:
      "已有可回溯产物，可基于产物补最小验证方式，但仍需标注验证来源。",
    confirmationQuestions: ["请确认是否可以直接基于已有产物补最小验证方式。"],
  };
}

function getAiPlanEvidenceGapRecipes(input: {
  support: {
    verificationMethod: string;
    artifactRef: string;
  };
  supportGaps: readonly AiPlanEvidenceSupportGap[];
  confirmationLabel: string;
}) {
  const missingVerification = input.supportGaps.includes("验证方式");
  const missingArtifact = input.supportGaps.includes("证据产物");
  const verificationRecipe = missingVerification
    ? "补一条可复核的验证方式：测试通过、运行日志、人工验收、截图复盘或对照记录；如果只能从现有产物判断，写明验证来源。"
    : `保留已有验证方式：${input.support.verificationMethod}`;
  const artifactRecipe = missingArtifact
    ? "补一个真实可回溯产物：文件路径、附件、commit、记录 ID、截图说明或外部链接；没有真实产物时写明待补产物和追踪动作。"
    : `保留已有证据产物：${input.support.artifactRef}`;

  return {
    verificationRecipe,
    artifactRecipe,
    minimumDoneText: [
      `完成标准：${input.confirmationLabel}`,
      missingVerification ? "写清楚验证方式" : "保留已有验证方式",
      missingArtifact ? "补真实产物引用" : "保留已有产物引用",
      "无法确认的信息必须标注待确认，不得编造不存在的文件、commit、截图、附件或运行结果。",
    ].join("；"),
  };
}

function getAiPlanEvidenceGapEffort(input: {
  supportGaps: readonly AiPlanEvidenceSupportGap[];
  riskLevel: AiPlanEvidenceGapRiskLevel;
  slaLevel: AiPlanEvidenceGapSlaLevel;
}) {
  const missingVerification = input.supportGaps.includes("验证方式");
  const missingArtifact = input.supportGaps.includes("证据产物");
  const gapMinutes =
    (missingVerification ? 5 : 0) +
    (missingArtifact ? 7 : 0) +
    (missingVerification && missingArtifact ? 2 : 0);
  const riskMinutes =
    input.riskLevel === "critical" || input.riskLevel === "high" ? 2 : 0;
  const slaMinutes =
    input.slaLevel === "critical" ? 3 : input.slaLevel === "overdue" ? 2 : 0;
  const effortMinutes = Math.min(
    SPRINT_BUDGET_MINUTES,
    Math.max(5, gapMinutes + riskMinutes + slaMinutes)
  );
  const effortLabel =
    effortMinutes <= 7
      ? "5分钟快补"
      : effortMinutes <= 12
        ? "10分钟标准"
        : "15分钟冲刺";

  return {
    effortMinutes,
    effortLabel,
    effortReason: `预计 ${effortMinutes} 分钟：缺少${formatAiPlanEvidenceSupportGaps(input.supportGaps)}，${input.riskLevel === "critical" || input.riskLevel === "high" ? "风险较高，" : ""}${input.slaLevel === "critical" || input.slaLevel === "overdue" ? "已进入超期队列。" : "按正常队列处理。"}`,
  };
}

function getAiPlanEvidenceDebt(input: {
  total: number;
  missingVerification: number;
  missingArtifact: number;
  staleTotal: number;
  highRiskTotal: number;
  needsConfirmationTotal: number;
  riskScoreTotal: number;
}) {
  if (input.total === 0) {
    return {
      debtScore: 0,
      debtLevel: "none" as const,
      debtLabel: "无证据债务",
      debtSummary: "当前没有待补齐的 AI 计划执行证据缺口。",
    };
  }

  const debtScore = Math.min(MAX_DEBT_SCORE, input.riskScoreTotal);
  const debtLevel =
    debtScore >= 80
      ? ("critical" as const)
      : debtScore >= 55
        ? ("high" as const)
        : debtScore >= 25
          ? ("medium" as const)
          : ("low" as const);
  const debtLabel =
    debtLevel === "critical"
      ? "严重证据债务"
      : debtLevel === "high"
        ? "较高证据债务"
        : debtLevel === "medium"
          ? "中等证据债务"
          : "轻度证据债务";

  return {
    debtScore,
    debtLevel,
    debtLabel,
    debtSummary: `${debtLabel}：${input.total} 条待补，缺验证 ${input.missingVerification} 条，缺产物 ${input.missingArtifact} 条，高风险 ${input.highRiskTotal} 条，长期积压 ${input.staleTotal} 条，待确认 ${input.needsConfirmationTotal} 条。`,
  };
}

function getAiPlanEvidenceGapSlaSummary(input: {
  total: number;
  todayTotal: number;
  recentTotal: number;
  overdueTotal: number;
  criticalOverdueTotal: number;
}) {
  if (input.total === 0) {
    return "当前没有待补齐的证据 SLA 项。";
  }

  return `SLA：今日新增 ${input.todayTotal} 条，新近待补 ${input.recentTotal} 条，已超期 ${input.overdueTotal} 条，严重超期 ${input.criticalOverdueTotal} 条。`;
}

function getAiPlanEvidenceGapOldestItem(
  items: readonly AiPlanEvidenceGapItem[]
) {
  return (
    items.reduce<AiPlanEvidenceGapItem | null>((oldest, item) => {
      if (!oldest || item.ageDays > oldest.ageDays) return item;
      return oldest;
    }, null) ?? null
  );
}

function getAiPlanEvidenceGapMetrics(items: readonly AiPlanEvidenceGapItem[]) {
  const missingVerification = items.filter(item =>
    item.supportGaps.includes("验证方式")
  ).length;
  const missingArtifact = items.filter(item =>
    item.supportGaps.includes("证据产物")
  ).length;
  const staleTotal = items.filter(item => item.isStale).length;
  const todayTotal = items.filter(item => item.ageBucket === "today").length;
  const recentTotal = items.filter(item => item.ageBucket === "recent").length;
  const overdueTotal = items.filter(
    item => item.slaLevel === "overdue" || item.slaLevel === "critical"
  ).length;
  const criticalOverdueTotal = items.filter(
    item => item.slaLevel === "critical"
  ).length;
  const highRiskTotal = items.filter(
    item => item.riskLevel === "critical" || item.riskLevel === "high"
  ).length;
  const needsConfirmationTotal = items.filter(
    item => item.confirmationLevel !== "low"
  ).length;
  const mustConfirmTotal = items.filter(
    item => item.confirmationLevel === "high"
  ).length;
  const directFillTotal = items.filter(
    item => item.confirmationLevel === "low"
  ).length;
  const quickWinItems = items.filter(
    item => item.confirmationLevel === "low" && item.effortMinutes <= 7
  );
  const quickWinTotal = quickWinItems.length;
  const quickWinMinutes = quickWinItems.reduce(
    (sum, item) => sum + item.effortMinutes,
    0
  );
  const debt = getAiPlanEvidenceDebt({
    total: items.length,
    missingVerification,
    missingArtifact,
    staleTotal,
    highRiskTotal,
    needsConfirmationTotal,
    riskScoreTotal: items.reduce((sum, item) => sum + item.riskScore, 0),
  });

  return {
    missingVerification,
    missingArtifact,
    todayTotal,
    recentTotal,
    staleTotal,
    overdueTotal,
    criticalOverdueTotal,
    highRiskTotal,
    needsConfirmationTotal,
    mustConfirmTotal,
    directFillTotal,
    quickWinTotal,
    quickWinMinutes,
    ...debt,
    slaSummary: getAiPlanEvidenceGapSlaSummary({
      total: items.length,
      todayTotal,
      recentTotal,
      overdueTotal,
      criticalOverdueTotal,
    }),
    oldestItem: getAiPlanEvidenceGapOldestItem(items),
  };
}

function readAiPlanEvidenceGapItems(
  input: AiPlanEvidenceGapQueue | readonly AiPlanEvidenceGapItem[]
): readonly AiPlanEvidenceGapItem[] {
  return "items" in input ? input.items : input;
}

export function getAiPlanEvidenceGapHighRiskItems(
  input: AiPlanEvidenceGapQueue | readonly AiPlanEvidenceGapItem[],
  options: { limit?: number } = {}
): AiPlanEvidenceGapItem[] {
  const items = readAiPlanEvidenceGapItems(input).filter(
    item => item.riskLevel === "critical" || item.riskLevel === "high"
  );

  return typeof options.limit === "number"
    ? items.slice(0, options.limit)
    : items;
}

export function getAiPlanEvidenceGapStaleItems(
  input: AiPlanEvidenceGapQueue | readonly AiPlanEvidenceGapItem[],
  options: { limit?: number; oldestFirst?: boolean } = {}
): AiPlanEvidenceGapItem[] {
  const items = readAiPlanEvidenceGapItems(input).filter(item => item.isStale);
  const sortedItems = options.oldestFirst
    ? [...items].sort(
        (left, right) =>
          right.ageDays - left.ageDays ||
          left.date.localeCompare(right.date) ||
          left.id - right.id
      )
    : items;

  return typeof options.limit === "number"
    ? sortedItems.slice(0, options.limit)
    : sortedItems;
}

export function getAiPlanEvidenceGapOverdueItems(
  input: AiPlanEvidenceGapQueue | readonly AiPlanEvidenceGapItem[],
  options: { limit?: number; criticalFirst?: boolean } = {}
): AiPlanEvidenceGapItem[] {
  const items = readAiPlanEvidenceGapItems(input).filter(
    item => item.slaLevel === "overdue" || item.slaLevel === "critical"
  );
  const sortedItems = options.criticalFirst
    ? [...items].sort(
        (left, right) =>
          Number(right.slaLevel === "critical") -
            Number(left.slaLevel === "critical") ||
          right.ageDays - left.ageDays ||
          right.riskScore - left.riskScore
      )
    : items;

  return typeof options.limit === "number"
    ? sortedItems.slice(0, options.limit)
    : sortedItems;
}

export function getAiPlanEvidenceGapDailyWorklistItems(
  queue: AiPlanEvidenceGapQueue,
  options: { limit?: number } = {}
): AiPlanEvidenceGapItem[] {
  const limit = options.limit ?? DAILY_WORKLIST_LIMIT;
  const seenIds = new Set<number>();
  const worklist: AiPlanEvidenceGapItem[] = [];
  const addItem = (item: AiPlanEvidenceGapItem | null | undefined) => {
    if (!item || seenIds.has(item.id)) return;
    seenIds.add(item.id);
    worklist.push(item);
  };

  addItem(queue.nextItem);
  getAiPlanEvidenceGapOverdueItems(queue, { criticalFirst: true }).forEach(
    addItem
  );
  getAiPlanEvidenceGapHighRiskItems(queue).forEach(addItem);
  getAiPlanEvidenceGapStaleItems(queue, { oldestFirst: true }).forEach(addItem);
  queue.items.forEach(addItem);

  return worklist.slice(0, limit);
}

export function getAiPlanEvidenceGapSprintItems(
  queue: AiPlanEvidenceGapQueue,
  options: { budgetMinutes?: number } = {}
) {
  const budgetMinutes = options.budgetMinutes ?? SPRINT_BUDGET_MINUTES;
  const candidates = getAiPlanEvidenceGapDailyWorklistItems(queue);
  const sprintItems: AiPlanEvidenceGapItem[] = [];
  let usedMinutes = 0;

  for (const item of candidates) {
    if (
      sprintItems.length > 0 &&
      usedMinutes + item.effortMinutes > budgetMinutes
    ) {
      continue;
    }

    sprintItems.push(item);
    usedMinutes += item.effortMinutes;
    if (usedMinutes >= budgetMinutes) break;
  }

  return sprintItems;
}

export function getAiPlanEvidenceGapQuickWinItems(
  queue: AiPlanEvidenceGapQueue,
  options: { limit?: number } = {}
): AiPlanEvidenceGapItem[] {
  const items = queue.items
    .filter(item => item.confirmationLevel === "low" && item.effortMinutes <= 7)
    .sort(
      (left, right) =>
        left.effortMinutes - right.effortMinutes ||
        right.ageDays - left.ageDays ||
        right.riskScore - left.riskScore ||
        left.date.localeCompare(right.date) ||
        left.id - right.id
    );

  return typeof options.limit === "number"
    ? items.slice(0, options.limit)
    : items;
}

export function getAiPlanEvidenceGapConfirmationQuestionItems(
  queue: AiPlanEvidenceGapQueue,
  options: { limit?: number } = {}
): AiPlanEvidenceGapItem[] {
  const items = queue.items.filter(item => item.confirmationLevel !== "low");
  return typeof options.limit === "number"
    ? items.slice(0, options.limit)
    : items;
}

export function sumAiPlanEvidenceGapEffortMinutes(
  items: readonly AiPlanEvidenceGapItem[]
) {
  return items.reduce((sum, item) => sum + item.effortMinutes, 0);
}

function normalizeGapQuery(query: string | null | undefined) {
  return (query ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

function compactGapQuery(query: string) {
  return query.replace(/\s+/g, "");
}

export function getAiPlanEvidenceGapSearchAliases() {
  return AI_PLAN_EVIDENCE_GAP_SEARCH_ALIASES;
}

export function expandAiPlanEvidenceGapQuery(
  query: string | null | undefined
): AiPlanEvidenceGapExpandedQuery {
  const normalizedQuery = normalizeGapQuery(query);
  if (!normalizedQuery) {
    return {
      normalizedQuery: "",
      canonicalQuery: "",
      aliases: [],
      aliasKeys: [],
      isGeneric: false,
    };
  }

  const compactQuery = compactGapQuery(normalizedQuery);
  const matchedAliases = AI_PLAN_EVIDENCE_GAP_SEARCH_ALIASES.filter(alias =>
    [alias.canonicalQuery, ...alias.aliases].some(value => {
      const normalizedAlias = normalizeGapQuery(value);
      return (
        normalizedAlias === normalizedQuery ||
        compactGapQuery(normalizedAlias) === compactQuery
      );
    })
  );
  const aliases = new Set<string>([normalizedQuery, compactQuery]);
  for (const alias of matchedAliases) {
    aliases.add(normalizeGapQuery(alias.canonicalQuery));
    aliases.add(compactGapQuery(normalizeGapQuery(alias.canonicalQuery)));
    alias.aliases.forEach(value => {
      aliases.add(normalizeGapQuery(value));
      aliases.add(compactGapQuery(normalizeGapQuery(value)));
    });
  }

  return {
    normalizedQuery,
    canonicalQuery: matchedAliases[0]?.canonicalQuery ?? normalizedQuery,
    aliases: Array.from(aliases).filter(Boolean),
    aliasKeys: matchedAliases.map(alias => alias.key),
    isGeneric: matchedAliases.some(alias => alias.key === "generic"),
  };
}

function gapItemMatchesAliasKey(
  item: AiPlanEvidenceGapItem,
  key: AiPlanEvidenceGapSearchAliasKey
) {
  switch (key) {
    case "generic":
      return true;
    case "missingVerification":
      return item.supportGaps.includes("验证方式");
    case "missingArtifact":
      return item.supportGaps.includes("证据产物");
    case "highRisk":
      return item.riskLevel === "critical" || item.riskLevel === "high";
    case "stale":
      return item.isStale;
    case "overdue":
      return item.slaLevel === "overdue" || item.slaLevel === "critical";
    case "dailyWorklist":
      return true;
    case "sprint":
      return true;
    case "quickWin":
      return item.confirmationLevel === "low" && item.effortMinutes <= 7;
    case "needsConfirmation":
      return item.confirmationLevel !== "low";
    case "directFill":
      return item.confirmationLevel === "low";
    case "recipes":
      return true;
    case "critical":
      return item.priority === "critical";
    case "mediumRisk":
      return item.riskLevel === "medium";
    case "lowRisk":
      return item.riskLevel === "low";
    default:
      return false;
  }
}

export function getAiPlanEvidenceGapItemSearchText(
  item: AiPlanEvidenceGapItem
) {
  return [
    item.title,
    item.date,
    item.ageLabel,
    item.slaLabel,
    item.slaDescription,
    item.ageBucketLabel,
    item.isStale ? "长期积压" : "",
    item.riskLabel,
    item.riskLevel,
    item.rankReason,
    item.supportGapText,
    item.nextActionLabel,
    item.nextActionText,
    item.effortLabel,
    item.effortReason,
    item.confirmationLabel,
    item.confirmationReason,
    item.confirmationQuestionText,
    item.verificationRecipe,
    item.artifactRecipe,
    item.minimumDoneText,
    ...item.supportBadges,
    item.priorityLabel,
  ]
    .join(" ")
    .toLowerCase();
}

function gapItemMatchesQuery(
  item: AiPlanEvidenceGapItem,
  query: AiPlanEvidenceGapExpandedQuery
) {
  if (!query.normalizedQuery || query.isGeneric) return true;

  if (query.aliasKeys.some(key => gapItemMatchesAliasKey(item, key))) {
    return true;
  }

  if (query.aliasKeys.length > 0) return false;

  const searchText = getAiPlanEvidenceGapItemSearchText(item);
  const compactSearchText = compactGapQuery(searchText);
  return query.aliases.some(
    alias => searchText.includes(alias) || compactSearchText.includes(alias)
  );
}

export function buildAiPlanEvidenceGapFillHref(
  record: AiPlanEvidenceGapRecord
) {
  if (!isAiPlanEvidenceRecord(record)) return null;

  const support = extractAiPlanEvidenceSupportFromNotes(record.notes);
  const supportGaps = getAiPlanEvidenceSupportGaps(support);
  if (supportGaps.length === 0) return null;
  const confirmation = getAiPlanEvidenceGapConfirmation({
    support,
    supportGaps,
  });
  const recipes = getAiPlanEvidenceGapRecipes({
    support,
    supportGaps,
    confirmationLabel: confirmation.confirmationLabel,
  });

  return buildAiPlanEvidenceTemplateHref({
    plan: {
      title: record.title,
      date: record.date,
      createdAt: record.createdAt,
      recordType: record.recordType,
      tags: record.tags,
    },
    evidenceStatus: "partial",
    evidenceScore: record.value,
    evidenceResult: `补齐已有证据「${record.title}」的验证支撑，避免只留下描述性执行记录。`,
    verificationMethod:
      support.verificationMethod ||
      "请补充这条证据如何验证，例如测试通过、运行日志、复盘截图、人工验收或对照记录。",
    artifactRef:
      support.artifactRef ||
      "请填写能回溯的产物引用，例如文件名、附件、commit、记录 ID、链接或截图说明。",
    nextGap: `当前执行证据缺少${formatAiPlanEvidenceSupportGaps(supportGaps)}；请优先补齐可回溯支撑。`,
    noteLines: [
      `搜索命中：${record.title}（${record.date}）`,
      `缺少字段：${supportGaps.join("、")}`,
      `确认等级：${confirmation.confirmationLabel}`,
      `验证配方：${recipes.verificationRecipe}`,
      `产物配方：${recipes.artifactRecipe}`,
      `最小完成标准：${recipes.minimumDoneText}`,
    ],
  });
}

export function buildAiPlanEvidenceGapAiHelpHref(
  record: AiPlanEvidenceGapRecord
) {
  if (!isAiPlanEvidenceRecord(record)) return null;

  const support = extractAiPlanEvidenceSupportFromNotes(record.notes);
  const supportGaps = getAiPlanEvidenceSupportGaps(support);
  if (supportGaps.length === 0) return null;

  const supportGapText = formatAiPlanEvidenceSupportGaps(supportGaps);
  const confirmation = getAiPlanEvidenceGapConfirmation({
    support,
    supportGaps,
  });
  const recipes = getAiPlanEvidenceGapRecipes({
    support,
    supportGaps,
    confirmationLabel: confirmation.confirmationLabel,
  });
  const evidenceScore =
    record.value == null ? "未填写" : `${record.value}${record.unit ?? ""}`;
  const existingVerification = support.verificationMethod || "缺失";
  const existingArtifact = support.artifactRef || "缺失";

  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText: [
      "请帮我补齐一条 YurriTime AI 计划执行证据的支撑信息，并生成可写入自定义记录的草稿。",
      "",
      `记录标题：${record.title}`,
      `记录日期：${record.date}`,
      `当前完成度：${evidenceScore}`,
      `缺少字段：${supportGapText}`,
      `已有验证方式：${existingVerification}`,
      `已有证据产物：${existingArtifact}`,
      `确认等级：${confirmation.confirmationLabel}`,
      `确认原因：${confirmation.confirmationReason}`,
      `待确认问题：${confirmation.confirmationQuestions.join("；")}`,
      `验证配方：${recipes.verificationRecipe}`,
      `产物配方：${recipes.artifactRecipe}`,
      `最小完成标准：${recipes.minimumDoneText}`,
      "",
      "请输出：",
      "1. 建议补充的验证方式，例如测试、运行日志、人工验收、截图复盘或对照记录。",
      "2. 建议补充的证据产物，例如附件、commit、文件路径、记录 ID、截图说明或外部链接。",
      "3. 按确认等级区分：可直接补的给草稿，需要复核或必须确认的列出待确认问题。",
      "4. 如果现在无法补齐，请给出最小下一步动作，并标明需要用户确认的信息。",
      "5. 保留原记录标题和日期，不要凭空编造不存在的产物。",
    ].join("\n"),
  });
}

export function buildAiPlanEvidenceGapQueueTriageHref(input: {
  items: readonly AiPlanEvidenceGapItem[];
  total: number;
  allTotal: number;
  missingVerification: number;
  missingArtifact: number;
  staleTotal: number;
  highRiskTotal: number;
  needsConfirmationTotal?: number;
  mustConfirmTotal?: number;
  directFillTotal?: number;
  quickWinTotal?: number;
  quickWinMinutes?: number;
  debtScore: number;
  debtLabel: string;
  oldestItem: AiPlanEvidenceGapItem | null;
  isFiltered: boolean;
  scopeLine?: string;
  promptTitle?: string;
  planInstruction?: string;
}) {
  if (input.items.length === 0) return null;

  const needsConfirmationTotal =
    input.needsConfirmationTotal ??
    input.items.filter(item => item.confirmationLevel !== "low").length;
  const mustConfirmTotal =
    input.mustConfirmTotal ??
    input.items.filter(item => item.confirmationLevel === "high").length;
  const directFillTotal =
    input.directFillTotal ??
    input.items.filter(item => item.confirmationLevel === "low").length;
  const quickWinItems = input.items.filter(
    item => item.confirmationLevel === "low" && item.effortMinutes <= 7
  );
  const quickWinTotal = input.quickWinTotal ?? quickWinItems.length;
  const quickWinMinutes =
    input.quickWinMinutes ??
    quickWinItems.reduce((sum, item) => sum + item.effortMinutes, 0);
  const scopeLine =
    input.scopeLine ??
    (input.isFiltered
      ? `队列范围：当前筛选 ${input.total}/${input.allTotal} 条`
      : `队列范围：全部 ${input.total} 条`);
  const topItems = input.items.slice(0, TRIAGE_ITEM_LIMIT);
  const itemLines = topItems.map((item, index) => {
    const scoreText =
      item.value == null ? "完成度未填" : `完成度 ${item.value}${item.unit}`;

    return [
      `${index + 1}. ${item.title}`,
      `日期：${item.date}`,
      `积压：${item.ageLabel}`,
      `SLA：${item.slaLabel}`,
      `预计：${item.effortMinutes} 分钟`,
      `下一步：${item.nextActionLabel}`,
      `确认：${item.confirmationLabel}`,
      `优先级：${item.priorityLabel}`,
      `风险：${item.riskLabel}（${item.riskScore} 分）`,
      `排序理由：${item.rankReason}`,
      `缺少：${item.supportGapText}`,
      `验证配方：${item.verificationRecipe}`,
      `产物配方：${item.artifactRecipe}`,
      `待确认问题：${item.confirmationQuestionText}`,
      `最小完成：${item.minimumDoneText}`,
      scoreText,
    ].join("；");
  });

  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText: [
      input.promptTitle ??
        "请为 YurriTime 当前 AI 计划执行证据缺口队列生成一份批量补证据计划。",
      "",
      scopeLine,
      ...(input.planInstruction ? [`计划重点：${input.planInstruction}`] : []),
      `缺验证：${input.missingVerification} 条`,
      `缺产物：${input.missingArtifact} 条`,
      `高风险：${input.highRiskTotal} 条`,
      `长期积压：${input.staleTotal} 条`,
      `待确认：${needsConfirmationTotal} 条`,
      `必须确认：${mustConfirmTotal} 条`,
      `可直接补：${directFillTotal} 条`,
      `快赢：${quickWinTotal} 条，预计 ${quickWinMinutes} 分钟`,
      `证据债务：${input.debtLabel}（${input.debtScore}/100）`,
      `最久缺口：${input.oldestItem?.title ?? "无"}${input.oldestItem ? `（${input.oldestItem.ageLabel}）` : ""}`,
      "",
      `优先处理清单（最多 ${TRIAGE_ITEM_LIMIT} 条）：`,
      ...itemLines,
      "",
      "请输出：",
      "1. 建议先处理顺序，并说明排序理由。",
      "2. 每条缺口的最小可执行补齐动作，分别列出验证方式和证据产物。",
      "3. 哪些可以立刻补齐，哪些必须向用户确认。",
      "4. 对长期积压项给出更保守的处理建议。",
      "5. 不要凭空编造不存在的文件、commit、截图、附件或运行结果。",
    ].join("\n"),
  });
}

function getAiPlanEvidenceGapScopeItems(
  queue: AiPlanEvidenceGapQueue,
  scope: AiPlanEvidenceGapQueuePlanScope
): readonly AiPlanEvidenceGapItem[] {
  switch (scope) {
    case "high-risk":
      return getAiPlanEvidenceGapHighRiskItems(queue);
    case "stale":
      return getAiPlanEvidenceGapStaleItems(queue, { oldestFirst: true });
    case "all":
    case "filtered":
    default:
      return queue.items;
  }
}

function getAiPlanEvidenceGapScopeText(input: {
  queue: AiPlanEvidenceGapQueue;
  scope: AiPlanEvidenceGapQueuePlanScope;
  total: number;
}) {
  switch (input.scope) {
    case "high-risk":
      return {
        scopeLine: `队列范围：高风险 ${input.total}/${input.queue.total} 条`,
        promptTitle:
          "请为 YurriTime 当前 AI 计划执行证据缺口队列生成一份高风险优先补证据计划。",
        planInstruction:
          "只处理极高风险和高风险证据缺口，先降低最容易影响复盘可信度的证据债务。",
      };
    case "stale":
      return {
        scopeLine: `队列范围：长期积压 ${input.total}/${input.queue.total} 条`,
        promptTitle:
          "请为 YurriTime 当前 AI 计划执行证据缺口队列生成一份长期积压清理计划。",
        planInstruction:
          "只处理长期积压证据缺口，优先给出保守、可回溯、需要用户确认的补齐动作。",
      };
    case "filtered":
      return {
        scopeLine: input.queue.isFiltered
          ? `队列范围：当前筛选 ${input.total}/${input.queue.allTotal} 条`
          : `队列范围：全部 ${input.total} 条`,
      };
    case "all":
    default:
      return {
        scopeLine: `队列范围：全部 ${input.total} 条`,
      };
  }
}

export function buildAiPlanEvidenceGapQueuePlanHref(input: {
  queue: AiPlanEvidenceGapQueue;
  scope?: AiPlanEvidenceGapQueuePlanScope;
}) {
  const scope = input.scope ?? (input.queue.isFiltered ? "filtered" : "all");
  const items = getAiPlanEvidenceGapScopeItems(input.queue, scope);
  if (items.length === 0) return null;

  const metrics = getAiPlanEvidenceGapMetrics(items);
  const scopeText = getAiPlanEvidenceGapScopeText({
    queue: input.queue,
    scope,
    total: items.length,
  });

  return buildAiPlanEvidenceGapQueueTriageHref({
    items,
    total: items.length,
    allTotal: input.queue.allTotal,
    missingVerification: metrics.missingVerification,
    missingArtifact: metrics.missingArtifact,
    staleTotal: metrics.staleTotal,
    highRiskTotal: metrics.highRiskTotal,
    needsConfirmationTotal: metrics.needsConfirmationTotal,
    mustConfirmTotal: metrics.mustConfirmTotal,
    directFillTotal: metrics.directFillTotal,
    quickWinTotal: metrics.quickWinTotal,
    quickWinMinutes: metrics.quickWinMinutes,
    debtScore: metrics.debtScore,
    debtLabel: metrics.debtLabel,
    oldestItem: metrics.oldestItem,
    isFiltered: input.queue.isFiltered || scope !== "all",
    ...scopeText,
  });
}

export function buildAiPlanEvidenceGapDailyWorklistHref(
  queue: AiPlanEvidenceGapQueue,
  options: { limit?: number } = {}
) {
  const items = getAiPlanEvidenceGapDailyWorklistItems(queue, options);
  if (items.length === 0) return null;

  const itemLines = items.map((item, index) => {
    const scoreText =
      item.value == null ? "完成度未填" : `完成度 ${item.value}${item.unit}`;

    return [
      `${index + 1}. ${item.title}`,
      `日期：${item.date}`,
      `SLA：${item.slaLabel}`,
      `积压：${item.ageLabel}`,
      `风险：${item.riskLabel}（${item.riskScore} 分）`,
      `缺少：${item.supportGapText}`,
      `确认：${item.confirmationLabel}`,
      `待确认问题：${item.confirmationQuestionText}`,
      `最小完成：${item.minimumDoneText}`,
      scoreText,
      `建议入口：${item.fillHref}`,
    ].join("；");
  });

  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText: [
      "请把 YurriTime 当前 AI 计划执行证据缺口整理成今天可执行的补证据清单。",
      "",
      `今日清单：优先 ${items.length}/${queue.total} 条`,
      queue.debtSummary,
      queue.slaSummary,
      `最久缺口：${queue.oldestItem?.title ?? "无"}${queue.oldestItem ? `（${queue.oldestItem.ageLabel}，${queue.oldestItem.slaLabel}）` : ""}`,
      "",
      "今日执行清单：",
      ...itemLines,
      "",
      "请输出：",
      "1. 今天建议实际完成的顺序，不要超过当前清单范围。",
      "2. 每条控制在 15 分钟内的最小补齐动作。",
      "3. 按确认等级分组：可直接补、需要复核、必须确认。",
      "4. 哪些信息可以直接从现有记录推断，哪些必须向用户确认。",
      "5. 如果无法确认产物，请写明保守占位和后续追踪动作。",
      "6. 不要凭空编造不存在的文件、commit、截图、附件或运行结果。",
    ].join("\n"),
  });
}

export function buildAiPlanEvidenceGapSprintHref(
  queue: AiPlanEvidenceGapQueue,
  options: { budgetMinutes?: number } = {}
) {
  const items = getAiPlanEvidenceGapSprintItems(queue, options);
  if (items.length === 0) return null;

  const usedMinutes = sumAiPlanEvidenceGapEffortMinutes(items);
  const itemLines = items.map((item, index) => {
    const scoreText =
      item.value == null ? "完成度未填" : `完成度 ${item.value}${item.unit}`;

    return [
      `${index + 1}. ${item.title}`,
      `SLA：${item.slaLabel}`,
      `预计：${item.effortMinutes} 分钟`,
      `下一步：${item.nextActionLabel}`,
      `确认：${item.confirmationLabel}`,
      `风险：${item.riskLabel}（${item.riskScore} 分）`,
      `缺少：${item.supportGapText}`,
      `验证配方：${item.verificationRecipe}`,
      `产物配方：${item.artifactRecipe}`,
      `待确认问题：${item.confirmationQuestionText}`,
      `最小完成：${item.minimumDoneText}`,
      scoreText,
      `说明：${item.nextActionText}`,
    ].join("；");
  });

  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText: [
      "请把 YurriTime 当前 AI 计划执行证据缺口整理成一个 15 分钟内可完成的冲刺计划。",
      "",
      `冲刺预算：${options.budgetMinutes ?? SPRINT_BUDGET_MINUTES} 分钟`,
      `已选条目：${items.length} 条，预计总计 ${usedMinutes} 分钟`,
      queue.debtSummary,
      queue.slaSummary,
      `最久缺口：${queue.oldestItem?.title ?? "无"}${queue.oldestItem ? `（${queue.oldestItem.ageLabel}，${queue.oldestItem.slaLabel}）` : ""}`,
      "",
      "冲刺清单：",
      ...itemLines,
      "",
      "请输出：",
      "1. 优先顺序和原因，只保留 15 分钟内能做完的项目。",
      "2. 每条给出最小完成动作和可回溯证据要求。",
      "3. 对需要复核或必须确认的条目，先列待确认问题，不要直接生成虚构证据。",
      "4. 如果条目超出预算，说明为什么被排除。",
      "5. 不要凭空编造不存在的文件、commit、截图、附件或运行结果。",
    ].join("\n"),
  });
}

export function buildAiPlanEvidenceGapQuickWinHref(
  queue: AiPlanEvidenceGapQueue,
  options: { limit?: number } = {}
) {
  const items = getAiPlanEvidenceGapQuickWinItems(queue, {
    limit: options.limit ?? QUICK_WIN_LIMIT,
  });
  if (items.length === 0) return null;

  const usedMinutes = sumAiPlanEvidenceGapEffortMinutes(items);
  const itemLines = items.map((item, index) => {
    const scoreText =
      item.value == null ? "完成度未填" : `完成度 ${item.value}${item.unit}`;

    return [
      `${index + 1}. ${item.title}`,
      `日期：${item.date}`,
      `预计：${item.effortMinutes} 分钟`,
      `确认：${item.confirmationLabel}`,
      `风险：${item.riskLabel}（${item.riskScore} 分）`,
      `缺少：${item.supportGapText}`,
      `验证配方：${item.verificationRecipe}`,
      `最小完成：${item.minimumDoneText}`,
      scoreText,
      `补齐入口：${item.fillHref}`,
    ].join("；");
  });

  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText: [
      "请把 YurriTime 当前 AI 计划执行证据缺口整理成一份低风险快赢补证据清单。",
      "",
      `快赢条目：${items.length}/${queue.total} 条`,
      `预计总计：${usedMinutes} 分钟`,
      `筛选规则：只包含可直接补、预计 7 分钟内完成、已有可回溯产物的低确认成本缺口。`,
      queue.debtSummary,
      "",
      "快赢清单：",
      ...itemLines,
      "",
      "请输出：",
      "1. 直接可执行的处理顺序，优先先清掉最短耗时项。",
      "2. 每条只生成基于已有产物的验证方式草稿。",
      "3. 如果某条仍需要确认，移出快赢清单并说明原因。",
      "4. 不要凭空编造不存在的文件、commit、截图、附件或运行结果。",
    ].join("\n"),
  });
}

export function buildAiPlanEvidenceGapConfirmationQuestionsHref(
  queue: AiPlanEvidenceGapQueue,
  options: { limit?: number } = {}
) {
  const items = getAiPlanEvidenceGapConfirmationQuestionItems(queue, options);
  if (items.length === 0) return null;

  const itemLines = items.map((item, index) =>
    [
      `${index + 1}. ${item.title}`,
      `日期：${item.date}`,
      `确认等级：${item.confirmationLabel}`,
      `确认原因：${item.confirmationReason}`,
      `缺少：${item.supportGapText}`,
      `问题：${item.confirmationQuestionText}`,
      `最小完成：${item.minimumDoneText}`,
      `补齐入口：${item.fillHref}`,
    ].join("；")
  );

  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText: [
      "请把 YurriTime 当前 AI 计划执行证据缺口整理成一份待确认问题包，方便我一次性确认真实验证方式和产物。",
      "",
      `待确认条目：${items.length}/${queue.total} 条`,
      `必须确认：${queue.mustConfirmTotal} 条`,
      `需要复核：${Math.max(0, queue.needsConfirmationTotal - queue.mustConfirmTotal)} 条`,
      queue.debtSummary,
      "",
      "待确认问题：",
      ...itemLines,
      "",
      "请输出：",
      "1. 按必须确认、需要复核分组的问题清单。",
      "2. 每条只问必要问题，不要求用户补不存在的产物。",
      "3. 对无法确认的条目给出保守写法和后续追踪动作。",
      "4. 不要凭空编造不存在的文件、commit、截图、附件或运行结果。",
    ].join("\n"),
  });
}

export function getAiPlanEvidenceGapHealthAdvice(
  queue: AiPlanEvidenceGapQueue,
  options: { maxItems?: number } = {}
): AiPlanEvidenceGapHealthAdvice[] {
  const advice: AiPlanEvidenceGapHealthAdvice[] = [];

  if (queue.allTotal === 0) {
    return [
      {
        id: "clear",
        severity: "success",
        title: "证据队列健康",
        body: "当前没有待补齐的 AI 计划执行证据缺口。",
      },
    ];
  }

  if (queue.total === 0) {
    return [
      {
        id: "filtered-empty",
        severity: "info",
        title: "当前筛选无缺口",
        body: "当前关键词没有命中证据缺口，可切回完整队列继续处理。",
        actionLabel: "查看全部缺口",
        actionHref: `/search?q=${encodeURIComponent("证据缺口")}&section=evidence-gaps`,
      },
    ];
  }

  if (queue.debtLevel === "critical" || queue.debtLevel === "high") {
    advice.push({
      id: "debt",
      severity: queue.debtLevel === "critical" ? "critical" : "warning",
      title: queue.debtLevel === "critical" ? "证据债务严重" : "证据债务偏高",
      body: `${queue.debtSummary} 建议先生成批量补齐计划，再逐条补验证方式和证据产物。`,
      actionLabel: "AI 生成补齐计划",
      actionHref: buildAiPlanEvidenceGapQueuePlanHref({ queue }) ?? undefined,
    });
  }

  if (queue.criticalOverdueTotal > 0 || queue.overdueTotal > 0) {
    advice.push({
      id: "sla",
      severity: queue.criticalOverdueTotal > 0 ? "critical" : "warning",
      title:
        queue.criticalOverdueTotal > 0 ? "存在严重超期证据" : "存在已超期证据",
      body: `${queue.slaSummary} 建议先生成今日执行清单，把超期项压到可验收状态。`,
      actionLabel: "AI 生成今日清单",
      actionHref: buildAiPlanEvidenceGapDailyWorklistHref(queue) ?? undefined,
    });
  }

  if (queue.highRiskTotal > 0) {
    advice.push({
      id: "high-risk",
      severity: queue.highRiskTotal >= 3 ? "critical" : "warning",
      title: "优先压低高风险缺口",
      body: `当前有 ${queue.highRiskTotal} 条高风险证据缺口，建议优先处理会同时缺验证和产物、或风险分最高的记录。`,
      actionLabel: "AI 生成高风险计划",
      actionHref:
        buildAiPlanEvidenceGapQueuePlanHref({
          queue,
          scope: "high-risk",
        }) ?? undefined,
    });
  }

  if (queue.quickWinTotal > 0) {
    advice.push({
      id: "quick-win",
      severity: "success",
      title: "可先清理快赢缺口",
      body: `当前有 ${queue.quickWinTotal} 条可直接补的低确认成本缺口，预计合计 ${queue.quickWinMinutes} 分钟；适合先生成快赢清单快速降低证据债务。`,
      actionLabel: "AI 生成快赢清单",
      actionHref: buildAiPlanEvidenceGapQuickWinHref(queue) ?? undefined,
    });
  }

  if (queue.staleTotal > 0) {
    advice.push({
      id: "stale",
      severity: queue.staleTotal >= 3 ? "warning" : "info",
      title: "清理长期积压",
      body: `当前有 ${queue.staleTotal} 条长期积压证据，最久 ${queue.oldestItem?.ageLabel ?? "未知"}；越旧越应该保守标注来源和待确认信息。`,
      actionLabel: "AI 生成积压清理计划",
      actionHref:
        buildAiPlanEvidenceGapQueuePlanHref({
          queue,
          scope: "stale",
        }) ?? undefined,
    });
  }

  if (queue.missingVerification > 0 && queue.missingArtifact > 0) {
    advice.push({
      id: "dual-gap",
      severity: "info",
      title: "优先补双字段支撑",
      body: `缺验证 ${queue.missingVerification} 条、缺产物 ${queue.missingArtifact} 条。双缺口记录应先补最小验证方式，再补可回溯产物引用。`,
      actionLabel: queue.nextItem ? "处理下一条" : undefined,
      actionHref: queue.nextItem?.fillHref,
    });
  }

  if (queue.needsConfirmationTotal > 0) {
    advice.push({
      id: "confirmation",
      severity: queue.mustConfirmTotal > 0 ? "warning" : "info",
      title: queue.mustConfirmTotal > 0 ? "存在必须确认项" : "存在需要复核项",
      body: `当前有 ${queue.needsConfirmationTotal} 条补证据前需要复核或确认，其中必须确认 ${queue.mustConfirmTotal} 条；处理时先问清真实产物，避免生成不可追溯证据。`,
      actionLabel: "只看待确认",
      actionHref: `/search?q=${encodeURIComponent("待确认")}&section=evidence-gaps`,
    });
  }

  if (advice.length === 0) {
    advice.push({
      id: "manageable",
      severity: "success",
      title: "证据债务可控",
      body: "当前证据缺口数量和风险都较低，按队列顺序补齐即可。",
      actionLabel: queue.nextItem ? "处理下一条" : undefined,
      actionHref: queue.nextItem?.fillHref,
    });
  }

  return advice.slice(0, options.maxItems ?? 4);
}

function formatAiPlanEvidenceGapItemValue(item: AiPlanEvidenceGapItem) {
  if (item.value == null) return "完成度未填";
  return `完成度 ${item.value}${item.unit}`;
}

function sanitizeMarkdownText(value: string | number | null | undefined) {
  return String(value ?? "")
    .replace(/\r?\n/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function formatAiPlanEvidenceGapQueueMarkdown(
  queue: AiPlanEvidenceGapQueue,
  options: {
    title?: string;
    scope?: AiPlanEvidenceGapQueuePlanScope;
    items?: readonly AiPlanEvidenceGapItem[];
    limit?: number;
    includeLinks?: boolean;
  } = {}
) {
  const scope = options.scope ?? (queue.isFiltered ? "filtered" : "all");
  const items = options.items ?? getAiPlanEvidenceGapScopeItems(queue, scope);
  const metrics = getAiPlanEvidenceGapMetrics(items);
  const scopeText = getAiPlanEvidenceGapScopeText({
    queue,
    scope,
    total: items.length,
  });
  const visibleItems = items.slice(0, options.limit ?? 20);
  const healthAdvice = getAiPlanEvidenceGapHealthAdvice(queue, { maxItems: 3 });

  return [
    `# ${sanitizeMarkdownText(options.title ?? "YurriTime AI 证据缺口摘要")}`,
    "",
    "## 队列概览",
    `- ${scopeText.scopeLine}`,
    `- 证据债务：${metrics.debtLabel}（${metrics.debtScore}/100）`,
    `- 缺验证：${metrics.missingVerification} 条`,
    `- 缺产物：${metrics.missingArtifact} 条`,
    `- 高风险：${metrics.highRiskTotal} 条`,
    `- 长期积压：${metrics.staleTotal} 条`,
    `- 待确认：${metrics.needsConfirmationTotal} 条`,
    `- 必须确认：${metrics.mustConfirmTotal} 条`,
    `- 可直接补：${metrics.directFillTotal} 条`,
    `- 快赢补证据：${metrics.quickWinTotal} 条，预计 ${metrics.quickWinMinutes} 分钟`,
    `- ${getAiPlanEvidenceGapSlaSummary({
      total: items.length,
      todayTotal: metrics.todayTotal,
      recentTotal: metrics.recentTotal,
      overdueTotal: metrics.overdueTotal,
      criticalOverdueTotal: metrics.criticalOverdueTotal,
    })}`,
    `- 最久缺口：${metrics.oldestItem ? `${sanitizeMarkdownText(metrics.oldestItem.title)}（${metrics.oldestItem.ageLabel}）` : "无"}`,
    "",
    "## 队列建议",
    ...healthAdvice.map(
      item =>
        `- ${sanitizeMarkdownText(item.title)}：${sanitizeMarkdownText(item.body)}`
    ),
    "",
    "## 缺口清单",
    ...(visibleItems.length > 0
      ? visibleItems.flatMap((item, index) => [
          `${index + 1}. ${sanitizeMarkdownText(item.title)}`,
          `   - 日期：${item.date}`,
          `   - 积压：${item.ageLabel}`,
          `   - SLA：${item.slaLabel}，${item.slaDescription}`,
          `   - 预计：${item.effortMinutes} 分钟，${item.effortLabel}`,
          `   - 下一步：${item.nextActionLabel}，${item.nextActionText}`,
          `   - 确认等级：${item.confirmationLabel}，${item.confirmationReason}`,
          `   - 待确认问题：${item.confirmationQuestionText}`,
          `   - 风险：${item.riskLabel}（${item.riskScore} 分）`,
          `   - 优先级：${item.priorityLabel}`,
          `   - 缺少：${item.supportGapText}`,
          `   - 验证配方：${sanitizeMarkdownText(item.verificationRecipe)}`,
          `   - 产物配方：${sanitizeMarkdownText(item.artifactRecipe)}`,
          `   - 最小完成标准：${sanitizeMarkdownText(item.minimumDoneText)}`,
          `   - ${formatAiPlanEvidenceGapItemValue(item)}`,
          `   - 排序理由：${sanitizeMarkdownText(item.rankReason)}`,
          ...(options.includeLinks
            ? [
                `   - 打开记录：${item.recordHref}`,
                `   - 补齐证据：${item.fillHref}`,
                `   - AI 帮补：${item.aiHelpHref}`,
              ]
            : []),
        ])
      : ["- 当前范围没有证据缺口。"]),
    "",
    visibleItems.length < items.length
      ? `> 还有 ${items.length - visibleItems.length} 条未列出。`
      : "",
  ]
    .filter(line => line !== "")
    .join("\n");
}

export function formatAiPlanEvidenceGapDailyChecklistMarkdown(
  queue: AiPlanEvidenceGapQueue,
  options: { title?: string; limit?: number; includeLinks?: boolean } = {}
) {
  const items = getAiPlanEvidenceGapDailyWorklistItems(queue, {
    limit: options.limit,
  });

  return [
    `# ${sanitizeMarkdownText(options.title ?? "YurriTime 今日 AI 补证据清单")}`,
    "",
    "## 今日目标",
    `- 今日优先处理：${items.length}/${queue.total} 条`,
    `- ${queue.debtSummary}`,
    `- ${queue.slaSummary}`,
    "",
    "## 执行清单",
    ...(items.length > 0
      ? items.flatMap((item, index) => [
          `${index + 1}. ${sanitizeMarkdownText(item.title)}`,
          `   - SLA：${item.slaLabel}，${item.slaDescription}`,
          `   - 预计：${item.effortMinutes} 分钟，${item.effortLabel}`,
          `   - 风险：${item.riskLabel}（${item.riskScore} 分）`,
          `   - 缺少：${item.supportGapText}`,
          `   - 确认等级：${item.confirmationLabel}，${item.confirmationReason}`,
          `   - 待确认问题：${item.confirmationQuestionText}`,
          `   - 最小动作：${item.nextActionText}`,
          `   - 最小完成标准：${item.minimumDoneText}`,
          ...(options.includeLinks
            ? [
                `   - 补齐入口：${item.fillHref}`,
                `   - AI 帮补：${item.aiHelpHref}`,
              ]
            : []),
        ])
      : ["- 当前没有需要处理的证据缺口。"]),
  ].join("\n");
}

export function formatAiPlanEvidenceGapSprintMarkdown(
  queue: AiPlanEvidenceGapQueue,
  options: {
    title?: string;
    budgetMinutes?: number;
    includeLinks?: boolean;
  } = {}
) {
  const items = getAiPlanEvidenceGapSprintItems(queue, {
    budgetMinutes: options.budgetMinutes,
  });
  const usedMinutes = sumAiPlanEvidenceGapEffortMinutes(items);

  return [
    `# ${sanitizeMarkdownText(options.title ?? "YurriTime 15 分钟 AI 补证据冲刺")}`,
    "",
    "## 冲刺目标",
    `- 时间预算：${options.budgetMinutes ?? SPRINT_BUDGET_MINUTES} 分钟`,
    `- 已选条目：${items.length} 条`,
    `- 预计用时：${usedMinutes} 分钟`,
    `- ${queue.slaSummary}`,
    "",
    "## 冲刺清单",
    ...(items.length > 0
      ? items.flatMap((item, index) => [
          `${index + 1}. ${sanitizeMarkdownText(item.title)}`,
          `   - 预计：${item.effortMinutes} 分钟，${item.effortLabel}`,
          `   - 下一步：${item.nextActionLabel}`,
          `   - 操作说明：${item.nextActionText}`,
          `   - 缺少：${item.supportGapText}`,
          `   - 确认等级：${item.confirmationLabel}`,
          `   - 待确认问题：${item.confirmationQuestionText}`,
          `   - 验证配方：${sanitizeMarkdownText(item.verificationRecipe)}`,
          `   - 产物配方：${sanitizeMarkdownText(item.artifactRecipe)}`,
          `   - 最小完成标准：${sanitizeMarkdownText(item.minimumDoneText)}`,
          ...(options.includeLinks
            ? [
                `   - 补齐入口：${item.fillHref}`,
                `   - AI 帮补：${item.aiHelpHref}`,
              ]
            : []),
        ])
      : ["- 当前没有需要冲刺处理的证据缺口。"]),
  ].join("\n");
}

export function formatAiPlanEvidenceGapQuickWinMarkdown(
  queue: AiPlanEvidenceGapQueue,
  options: { title?: string; limit?: number; includeLinks?: boolean } = {}
) {
  const items = getAiPlanEvidenceGapQuickWinItems(queue, {
    limit: options.limit ?? QUICK_WIN_LIMIT,
  });
  const usedMinutes = sumAiPlanEvidenceGapEffortMinutes(items);

  return [
    `# ${sanitizeMarkdownText(options.title ?? "YurriTime AI 证据快赢清单")}`,
    "",
    "## 快赢目标",
    `- 快赢条目：${items.length}/${queue.total} 条`,
    `- 预计用时：${usedMinutes} 分钟`,
    `- 筛选规则：可直接补、预计 7 分钟内完成、已有可回溯产物。`,
    "",
    "## 快赢清单",
    ...(items.length > 0
      ? items.flatMap((item, index) => [
          `${index + 1}. ${sanitizeMarkdownText(item.title)}`,
          `   - 日期：${item.date}`,
          `   - 预计：${item.effortMinutes} 分钟，${item.effortLabel}`,
          `   - 确认等级：${item.confirmationLabel}`,
          `   - 缺少：${item.supportGapText}`,
          `   - 验证配方：${sanitizeMarkdownText(item.verificationRecipe)}`,
          `   - 最小完成标准：${sanitizeMarkdownText(item.minimumDoneText)}`,
          ...(options.includeLinks
            ? [
                `   - 补齐入口：${item.fillHref}`,
                `   - AI 帮补：${item.aiHelpHref}`,
              ]
            : []),
        ])
      : ["- 当前没有低确认成本快赢缺口。"]),
  ].join("\n");
}

export function formatAiPlanEvidenceGapConfirmationQuestionsMarkdown(
  queue: AiPlanEvidenceGapQueue,
  options: { title?: string; limit?: number; includeLinks?: boolean } = {}
) {
  const items = getAiPlanEvidenceGapConfirmationQuestionItems(queue, {
    limit: options.limit,
  });

  return [
    `# ${sanitizeMarkdownText(options.title ?? "YurriTime AI 证据待确认问题包")}`,
    "",
    "## 确认概览",
    `- 待确认条目：${items.length}/${queue.total} 条`,
    `- 必须确认：${queue.mustConfirmTotal} 条`,
    `- 需要复核：${Math.max(0, queue.needsConfirmationTotal - queue.mustConfirmTotal)} 条`,
    `- 可直接补：${queue.directFillTotal} 条`,
    `- ${queue.debtSummary}`,
    "",
    "## 问题清单",
    ...(items.length > 0
      ? items.flatMap((item, index) => [
          `${index + 1}. ${sanitizeMarkdownText(item.title)}`,
          `   - 日期：${item.date}`,
          `   - 确认等级：${item.confirmationLabel}`,
          `   - 确认原因：${sanitizeMarkdownText(item.confirmationReason)}`,
          `   - 缺少：${item.supportGapText}`,
          `   - 待确认问题：${sanitizeMarkdownText(item.confirmationQuestionText)}`,
          `   - 最小完成标准：${sanitizeMarkdownText(item.minimumDoneText)}`,
          ...(options.includeLinks
            ? [
                `   - 补齐入口：${item.fillHref}`,
                `   - AI 帮补：${item.aiHelpHref}`,
              ]
            : []),
        ])
      : ["- 当前没有需要向用户确认的问题。"]),
  ].join("\n");
}

export function buildAiPlanEvidenceGapQueue(
  records: readonly AiPlanEvidenceGapRecord[],
  options: {
    query?: string | null | undefined;
    now?: string | Date | null | undefined;
  } = {}
): AiPlanEvidenceGapQueue {
  const normalizedQuery = normalizeGapQuery(options.query);
  const expandedQuery = expandAiPlanEvidenceGapQuery(normalizedQuery);
  const now = normalizeNow(options.now);
  const allItems = records
    .filter(isAiPlanEvidenceRecord)
    .flatMap(record => {
      const support = extractAiPlanEvidenceSupportFromNotes(record.notes);
      const supportGaps = getAiPlanEvidenceSupportGaps(support);
      const fillHref = buildAiPlanEvidenceGapFillHref(record);
      const aiHelpHref = buildAiPlanEvidenceGapAiHelpHref(record);

      if (supportGaps.length === 0 || !fillHref || !aiHelpHref) return [];
      const priority = getAiPlanEvidenceGapPriority(supportGaps);
      const ageDays = getGapAgeDays(record, now);
      const isStale = ageDays >= STALE_GAP_DAYS;
      const sla = getAiPlanEvidenceGapSla({
        ageDays,
        isStale,
      });
      const risk = getAiPlanEvidenceGapRisk({
        priorityScore: priority.priorityScore,
        ageDays,
        isStale,
      });
      const supportGapText = formatAiPlanEvidenceSupportGaps(supportGaps);
      const rank = getAiPlanEvidenceGapRankReason({
        priorityLabel: priority.priorityLabel,
        supportGapText,
        ageLabel: formatGapAgeLabel(ageDays),
        riskLabel: risk.riskLabel,
        riskScore: risk.riskScore,
        isStale,
      });
      const nextAction = getAiPlanEvidenceGapNextAction(supportGaps);
      const effort = getAiPlanEvidenceGapEffort({
        supportGaps,
        riskLevel: risk.riskLevel,
        slaLevel: sla.slaLevel,
      });
      const confirmation = getAiPlanEvidenceGapConfirmation({
        support,
        supportGaps,
        slaLevel: sla.slaLevel,
      });
      const recipes = getAiPlanEvidenceGapRecipes({
        support,
        supportGaps,
        confirmationLabel: confirmation.confirmationLabel,
      });
      const confirmationQuestionText =
        confirmation.confirmationQuestions.join("；");

      return [
        {
          id: record.id,
          title: record.title,
          date: record.date,
          value: record.value,
          unit: record.unit?.trim() ?? "",
          ageDays,
          ageLabel: formatGapAgeLabel(ageDays),
          isStale,
          ...sla,
          ...risk,
          ...priority,
          ...rank,
          ...nextAction,
          ...effort,
          ...confirmation,
          confirmationQuestionText,
          ...recipes,
          supportGaps,
          supportGapText,
          supportBadges: getAiPlanEvidenceSupportBadges(support),
          recordHref: buildCustomRecordsHref({
            recordId: record.id,
          }),
          fillHref,
          aiHelpHref,
          time: toTime(record),
        },
      ];
    })
    .sort((left, right) => {
      if (right.priorityScore !== left.priorityScore) {
        return right.priorityScore - left.priorityScore;
      }
      return left.time - right.time;
    })
    .map(({ time: _time, ...item }) => item);
  const items = allItems.filter(item =>
    gapItemMatchesQuery(item, expandedQuery)
  );
  const metrics = getAiPlanEvidenceGapMetrics(items);
  const isFiltered = Boolean(normalizedQuery && !expandedQuery.isGeneric);
  const aiTriageHref = buildAiPlanEvidenceGapQueueTriageHref({
    items,
    total: items.length,
    allTotal: allItems.length,
    missingVerification: metrics.missingVerification,
    missingArtifact: metrics.missingArtifact,
    staleTotal: metrics.staleTotal,
    highRiskTotal: metrics.highRiskTotal,
    needsConfirmationTotal: metrics.needsConfirmationTotal,
    mustConfirmTotal: metrics.mustConfirmTotal,
    directFillTotal: metrics.directFillTotal,
    quickWinTotal: metrics.quickWinTotal,
    quickWinMinutes: metrics.quickWinMinutes,
    debtScore: metrics.debtScore,
    debtLabel: metrics.debtLabel,
    oldestItem: metrics.oldestItem,
    isFiltered,
  });
  const baseQueue: AiPlanEvidenceGapQueue = {
    total: items.length,
    allTotal: allItems.length,
    missingVerification: metrics.missingVerification,
    missingArtifact: metrics.missingArtifact,
    todayTotal: metrics.todayTotal,
    recentTotal: metrics.recentTotal,
    staleTotal: metrics.staleTotal,
    overdueTotal: metrics.overdueTotal,
    criticalOverdueTotal: metrics.criticalOverdueTotal,
    highRiskTotal: metrics.highRiskTotal,
    needsConfirmationTotal: metrics.needsConfirmationTotal,
    mustConfirmTotal: metrics.mustConfirmTotal,
    directFillTotal: metrics.directFillTotal,
    quickWinTotal: metrics.quickWinTotal,
    quickWinMinutes: metrics.quickWinMinutes,
    debtScore: metrics.debtScore,
    debtLevel: metrics.debtLevel,
    debtLabel: metrics.debtLabel,
    debtSummary: metrics.debtSummary,
    slaSummary: metrics.slaSummary,
    oldestAgeDays: metrics.oldestItem?.ageDays ?? 0,
    query: expandedQuery.canonicalQuery || normalizedQuery,
    isFiltered,
    nextItem: items[0] ?? null,
    oldestItem: metrics.oldestItem,
    aiTriageHref,
    dailyWorklistHref: null,
    sprintHref: null,
    quickWinHref: null,
    confirmationQuestionsHref: null,
    items,
  };
  const dailyWorklistHref = buildAiPlanEvidenceGapDailyWorklistHref(baseQueue);
  const sprintHref = buildAiPlanEvidenceGapSprintHref(baseQueue);
  const quickWinHref = buildAiPlanEvidenceGapQuickWinHref(baseQueue);
  const confirmationQuestionsHref =
    buildAiPlanEvidenceGapConfirmationQuestionsHref(baseQueue);

  return {
    ...baseQueue,
    dailyWorklistHref,
    sprintHref,
    quickWinHref,
    confirmationQuestionsHref,
  };
}
