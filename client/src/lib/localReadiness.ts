import type {
  SystemAiHealth,
  SystemDatabaseHealth,
  SystemLocalAccessInfo,
  SystemServicesHealth,
  SystemStorageHealth,
} from "@shared/system";
import { formatBytes } from "./formatBytes";

export type LocalReadinessStatus = "ok" | "warning" | "action" | "unknown";
export type LocalReadinessPriority = "required" | "recommended" | "optional";

export type LocalReadinessItem = {
  id: string;
  title: string;
  description: string;
  status: LocalReadinessStatus;
  priority: LocalReadinessPriority;
};

export type LocalReadinessSummary = {
  status: LocalReadinessStatus;
  score: number;
  headline: string;
  okCount: number;
  warningCount: number;
  actionCount: number;
  unknownCount: number;
};

export type LocalReadinessReport = {
  summary: LocalReadinessSummary;
  items: LocalReadinessItem[];
};

export type LocalReadinessActionPlanItem = LocalReadinessItem & {
  order: number;
  actionLabel: string;
};

export type BuildLocalReadinessReportInput = {
  localServerMode: boolean | null;
  isAdmin: boolean;
  services: SystemServicesHealth | null;
  localAccess: SystemLocalAccessInfo | null;
  backupCount: number | null;
  attachmentCount: number;
  attachmentBytes: number;
};

function buildLocalModeItem(
  localServerMode: boolean | null
): LocalReadinessItem {
  if (localServerMode == null) {
    return {
      id: "local-server-mode",
      title: "本地 server 模式",
      description:
        "正在读取运行模式；确认后才能判断备份、导出和本地多用户能力。",
      status: "unknown",
      priority: "required",
    };
  }

  if (!localServerMode) {
    return {
      id: "local-server-mode",
      title: "本地 server 模式",
      description:
        "当前不是本地 server 数据模式，导出、导入、本地快照和附件二进制保护能力会受限。",
      status: "action",
      priority: "required",
    };
  }

  return {
    id: "local-server-mode",
    title: "本地 server 模式",
    description: "当前使用本地 server 数据模式，适合个人或小团队长期记录。",
    status: "ok",
    priority: "required",
  };
}

function buildDatabaseItem(
  database: SystemDatabaseHealth | null
): LocalReadinessItem {
  if (!database) {
    return {
      id: "database-health",
      title: "数据库 / 本地 store",
      description: "正在读取 system.health；暂时无法确认数据层状态。",
      status: "unknown",
      priority: "required",
    };
  }

  if (database.status === "ok" && database.canConnect !== false) {
    return {
      id: "database-health",
      title: "数据库 / 本地 store",
      description:
        database.mode === "local-server"
          ? "本地数据文件可访问，结构化记录可以正常读写。"
          : "数据库连接探测通过，结构化记录可以正常读写。",
      status: "ok",
      priority: "required",
    };
  }

  if (database.status === "degraded" || database.canConnect === false) {
    return {
      id: "database-health",
      title: "数据库 / 本地 store",
      description:
        "数据层探测失败或降级；继续记录前应先检查本地数据文件、MySQL 连接或实例日志。",
      status: "action",
      priority: "required",
    };
  }

  return {
    id: "database-health",
    title: "数据库 / 本地 store",
    description: "数据层状态仍待确认；刷新页面或查看运维健康页获取更完整信息。",
    status: "unknown",
    priority: "required",
  };
}

function buildStorageItem(
  storage: SystemStorageHealth | null
): LocalReadinessItem {
  if (!storage) {
    return {
      id: "storage-health",
      title: "附件存储",
      description: "正在读取 system.health；暂时无法确认上传附件目录是否可写。",
      status: "unknown",
      priority: "required",
    };
  }

  if (
    storage.driver === "local" &&
    storage.status === "ok" &&
    storage.writable
  ) {
    return {
      id: "storage-health",
      title: "附件存储",
      description: "本地附件目录可读可写，上传文件可以纳入导出和快照体系。",
      status: "ok",
      priority: "required",
    };
  }

  if (storage.status === "degraded" || storage.writable === false) {
    return {
      id: "storage-health",
      title: "附件存储",
      description:
        "附件目录不可写或存储降级；上传、恢复附件前应先检查目录权限和挂载路径。",
      status: "action",
      priority: "required",
    };
  }

  if (storage.driver === "forge" || storage.driver === "s3") {
    return {
      id: "storage-health",
      title: "附件存储",
      description:
        storage.driver === "s3"
          ? "当前为 S3 对象存储配置级探测；本地长期使用时建议确认附件下载、导出和恢复链路。"
          : "当前为远端存储配置级探测；本地长期使用时建议确认附件下载、导出和恢复链路。",
      status: "warning",
      priority: "required",
    };
  }

  return {
    id: "storage-health",
    title: "附件存储",
    description: "附件存储状态仍待确认；建议刷新页面或查看运维健康页。",
    status: "unknown",
    priority: "required",
  };
}

function buildBackupItem(
  input: BuildLocalReadinessReportInput
): LocalReadinessItem {
  if (!input.localServerMode) {
    return {
      id: "local-backups",
      title: "本地快照",
      description: "本地快照依赖本地 server 模式；当前运行模式下不可用。",
      status: input.localServerMode == null ? "unknown" : "action",
      priority: "recommended",
    };
  }

  if (!input.isAdmin) {
    return {
      id: "local-backups",
      title: "本地快照",
      description:
        "当前用户不是管理员，无法查看或创建完整本地快照；需要管理员定期处理。",
      status: "warning",
      priority: "recommended",
    };
  }

  if (input.backupCount == null) {
    return {
      id: "local-backups",
      title: "本地快照",
      description: "正在读取快照列表；读取完成后会提示是否已有可恢复快照。",
      status: "unknown",
      priority: "recommended",
    };
  }

  if (input.backupCount <= 0) {
    return {
      id: "local-backups",
      title: "本地快照",
      description:
        "还没有完整本地快照。建议先创建一次快照，再长期记录或做导入恢复。",
      status: "action",
      priority: "recommended",
    };
  }

  return {
    id: "local-backups",
    title: "本地快照",
    description: `已有 ${input.backupCount} 个本地快照，可用于回滚本地 store 和上传附件。`,
    status: "ok",
    priority: "recommended",
  };
}

function buildAttachmentItem(
  attachmentCount: number,
  attachmentBytes: number
): LocalReadinessItem {
  if (attachmentCount <= 0) {
    return {
      id: "attachment-export",
      title: "附件导出覆盖",
      description:
        "当前用户还没有附件；后续上传后会自动进入用户导出和本地快照保护范围。",
      status: "ok",
      priority: "recommended",
    };
  }

  return {
    id: "attachment-export",
    title: "附件导出覆盖",
    description: `当前有 ${attachmentCount} 个附件，约 ${formatBytes(
      attachmentBytes
    )}；本地 server 模式下用户导出会嵌入附件二进制，快照也会覆盖上传目录。`,
    status: "ok",
    priority: "recommended",
  };
}

function buildLoopbackAccessItem(
  localAccess: SystemLocalAccessInfo | null
): LocalReadinessItem {
  if (!localAccess) {
    return {
      id: "loopback-access",
      title: "本机访问",
      description: "正在检测当前访问地址；本机长期使用建议优先使用 localhost。",
      status: "unknown",
      priority: "required",
    };
  }

  return {
    id: "loopback-access",
    title: "本机访问",
    description: `本机地址已就绪：${localAccess.loopbackUrl}`,
    status: "ok",
    priority: "required",
  };
}

function buildLanAccessItem(
  localAccess: SystemLocalAccessInfo | null
): LocalReadinessItem {
  if (!localAccess) {
    return {
      id: "lan-access",
      title: "局域网访问",
      description:
        "正在检测局域网候选地址；手机访问需要同一网络和正确的宿主机端口。",
      status: "unknown",
      priority: "recommended",
    };
  }

  if (localAccess.lanUrls.length <= 0) {
    return {
      id: "lan-access",
      title: "局域网访问",
      description:
        "暂未检测到 IPv4 局域网候选地址。Docker 中看到的可能是容器网络，手机访问时通常要用宿主机 IP 和映射端口。",
      status: "warning",
      priority: "recommended",
    };
  }

  return {
    id: "lan-access",
    title: "局域网访问",
    description: `检测到 ${localAccess.lanUrls.length} 个候选地址；Docker/frp 场景仍应以宿主机 IP、映射端口和外层 HTTPS 为准。`,
    status: "ok",
    priority: "recommended",
  };
}

function buildPwaItem(
  localAccess: SystemLocalAccessInfo | null
): LocalReadinessItem {
  if (!localAccess) {
    return {
      id: "pwa-install",
      title: "PWA / 安装体验",
      description: "正在检测访问上下文；PWA 通常需要 HTTPS 或 localhost。",
      status: "unknown",
      priority: "recommended",
    };
  }

  if (localAccess.serviceWorkerLikelyAvailable) {
    return {
      id: "pwa-install",
      title: "PWA / 安装体验",
      description:
        "当前访问上下文通常允许 Service Worker，浏览器满足条件时可安装为本地应用。",
      status: "ok",
      priority: "recommended",
    };
  }

  return {
    id: "pwa-install",
    title: "PWA / 安装体验",
    description:
      "当前大概率是普通 LAN HTTP；页面仍可用，但 PWA 安装和 Service Worker 通常需要 HTTPS 或 localhost。",
    status: "warning",
    priority: "recommended",
  };
}

function buildFrpExposureItem(
  localAccess: SystemLocalAccessInfo | null
): LocalReadinessItem {
  if (!localAccess) {
    return {
      id: "frp-exposure",
      title: "frp / 外部访问准备",
      description:
        "正在检测访问上下文；后期穿透前需要确认公网域名、HTTPS、反向代理和登录保护。",
      status: "unknown",
      priority: "optional",
    };
  }

  if (localAccess.protocol === "https" && localAccess.secureContext) {
    return {
      id: "frp-exposure",
      title: "frp / 外部访问准备",
      description:
        "当前已经在安全上下文访问；后期通过 frp 暴露时仍应保留 HTTPS、登录鉴权和备份策略。",
      status: "ok",
      priority: "optional",
    };
  }

  if (
    localAccess.currentHost === "localhost" ||
    localAccess.currentHost === "127.0.0.1"
  ) {
    return {
      id: "frp-exposure",
      title: "frp / 外部访问准备",
      description:
        "当前适合本机使用；若后续通过 frp 暴露到外部，应在 frp 或反向代理层启用 HTTPS，并确认登录、备份和附件目录权限。",
      status: "warning",
      priority: "optional",
    };
  }

  return {
    id: "frp-exposure",
    title: "frp / 外部访问准备",
    description:
      "当前不是 HTTPS 安全上下文；外部穿透前建议先准备域名、TLS 证书、访问控制和恢复演练，避免把普通 HTTP 直接暴露到公网。",
    status: "action",
    priority: "optional",
  };
}

function buildAiItem(ai: SystemAiHealth | null): LocalReadinessItem {
  if (!ai) {
    return {
      id: "ai-readiness",
      title: "AI 助手（可选）",
      description: "正在读取 AI 健康状态；这不影响基础记录、备份和人工复盘。",
      status: "unknown",
      priority: "optional",
    };
  }

  if (ai.status === "ok") {
    return {
      id: "ai-readiness",
      title: "AI 助手（可选）",
      description: `AI 已启用 ${ai.enabledUsers} 个用户，连接验证 ${ai.connectionVerifiedUsers}，工作流验证 ${ai.workflowProvenUsers}。`,
      status: "ok",
      priority: "optional",
    };
  }

  if (ai.status === "not-configured") {
    return {
      id: "ai-readiness",
      title: "AI 助手（可选）",
      description:
        "AI 尚未配置；不会影响记录、导出、快照和本地使用，可后续按需接入。",
      status: "warning",
      priority: "optional",
    };
  }

  if (ai.status === "degraded") {
    return {
      id: "ai-readiness",
      title: "AI 助手（可选）",
      description:
        "AI 已配置但存在失败、陈旧验证或配置异常；需要使用 AI 工作流前建议先重新验证 provider。",
      status: "action",
      priority: "optional",
    };
  }

  return {
    id: "ai-readiness",
    title: "AI 助手（可选）",
    description:
      ai.enabledUsers > 0
        ? "AI 已启用但仍缺少最新连接或工作流验证；建议在使用前完成一次验证。"
        : "AI 状态待确认；这不影响基础记录、备份和人工复盘。",
    status: "warning",
    priority: "optional",
  };
}

function scorePenalty(item: LocalReadinessItem) {
  if (item.status === "ok") return 0;

  if (item.status === "action") {
    if (item.priority === "required") return 24;
    if (item.priority === "recommended") return 16;
    return 8;
  }

  if (item.status === "warning") {
    if (item.priority === "required") return 14;
    if (item.priority === "recommended") return 8;
    return 2;
  }

  if (item.priority === "required") return 10;
  if (item.priority === "recommended") return 5;
  return 1;
}

function buildSummary(items: LocalReadinessItem[]): LocalReadinessSummary {
  const okCount = items.filter(item => item.status === "ok").length;
  const warningCount = items.filter(item => item.status === "warning").length;
  const actionCount = items.filter(item => item.status === "action").length;
  const unknownCount = items.filter(item => item.status === "unknown").length;
  const requiredOrRecommendedIssues = items.filter(
    item => item.priority !== "optional" && item.status !== "ok"
  );
  const score = Math.max(
    0,
    Math.round(100 - items.reduce((sum, item) => sum + scorePenalty(item), 0))
  );

  let status: LocalReadinessStatus = "ok";
  if (requiredOrRecommendedIssues.some(item => item.status === "action")) {
    status = "action";
  } else if (
    requiredOrRecommendedIssues.some(item => item.status === "warning")
  ) {
    status = "warning";
  } else if (
    requiredOrRecommendedIssues.some(item => item.status === "unknown")
  ) {
    status = "unknown";
  } else if (actionCount > 0) {
    status = "warning";
  }

  let headline = "核心本地能力已就绪，可以继续长期使用。";
  if (status === "action") {
    headline = "存在需要先处理的本地使用风险。";
  } else if (status === "warning") {
    headline = "核心能力基本可用，但还有建议补齐的本地使用条件。";
  } else if (status === "unknown") {
    headline = "正在收集本地就绪信息，部分状态仍待确认。";
  } else if (warningCount > 0 || unknownCount > 0) {
    headline = "核心本地能力已就绪，剩余为可选增强或待确认项。";
  }

  return {
    status,
    score,
    headline,
    okCount,
    warningCount,
    actionCount,
    unknownCount,
  };
}

export function buildLocalReadinessReport(
  input: BuildLocalReadinessReportInput
): LocalReadinessReport {
  const items: LocalReadinessItem[] = [
    buildLocalModeItem(input.localServerMode),
    buildDatabaseItem(input.services?.database ?? null),
    buildStorageItem(input.services?.storage ?? null),
    buildBackupItem(input),
    buildAttachmentItem(input.attachmentCount, input.attachmentBytes),
    buildLoopbackAccessItem(input.localAccess),
    buildLanAccessItem(input.localAccess),
    buildPwaItem(input.localAccess),
    buildFrpExposureItem(input.localAccess),
    buildAiItem(input.services?.ai ?? null),
  ];

  return {
    summary: buildSummary(items),
    items,
  };
}

function readinessPriorityRank(item: LocalReadinessItem) {
  const statusRank: Record<LocalReadinessStatus, number> = {
    action: 0,
    warning: 1,
    unknown: 2,
    ok: 3,
  };
  const priorityRank: Record<LocalReadinessPriority, number> = {
    required: 0,
    recommended: 1,
    optional: 2,
  };

  return priorityRank[item.priority] * 10 + statusRank[item.status];
}

function buildReadinessActionLabel(item: LocalReadinessItem) {
  if (item.status === "action") return "立即处理";
  if (item.status === "warning") return "建议补齐";
  if (item.status === "unknown") return "等待确认";
  return "已就绪";
}

export function buildLocalReadinessActionPlan(
  report: LocalReadinessReport,
  limit = 4
): LocalReadinessActionPlanItem[] {
  return report.items
    .map((item, originalIndex) => ({ item, originalIndex }))
    .filter(({ item }) => item.status !== "ok")
    .sort((left, right) => {
      const rankDiff =
        readinessPriorityRank(left.item) - readinessPriorityRank(right.item);
      if (rankDiff !== 0) return rankDiff;
      return left.originalIndex - right.originalIndex;
    })
    .slice(0, Math.max(0, limit))
    .map(({ item }, index) => ({
      ...item,
      order: index + 1,
      actionLabel: buildReadinessActionLabel(item),
    }));
}

function formatReadinessStatusLabel(status: LocalReadinessStatus) {
  switch (status) {
    case "ok":
      return "就绪";
    case "warning":
      return "建议";
    case "action":
      return "需处理";
    case "unknown":
    default:
      return "待确认";
  }
}

function formatReadinessPriorityLabel(priority: LocalReadinessPriority) {
  switch (priority) {
    case "required":
      return "必需";
    case "recommended":
      return "建议";
    case "optional":
    default:
      return "可选";
  }
}

export function formatLocalReadinessReportMarkdown(
  report: LocalReadinessReport,
  options: { generatedAt?: string | Date } = {}
) {
  const generatedAt =
    options.generatedAt instanceof Date
      ? options.generatedAt.toISOString()
      : (options.generatedAt ?? new Date().toISOString());
  const actionPlan = buildLocalReadinessActionPlan(report, 6);

  return [
    "# YurriTime 本地就绪检查报告",
    "",
    "## 摘要",
    `- 生成时间：${generatedAt}`,
    `- 状态：${formatReadinessStatusLabel(report.summary.status)}`,
    `- 就绪分：${report.summary.score}`,
    `- 结论：${report.summary.headline}`,
    `- 统计：就绪 ${report.summary.okCount} / 建议 ${report.summary.warningCount} / 需处理 ${report.summary.actionCount} / 待确认 ${report.summary.unknownCount}`,
    "",
    "## 下一步",
    ...(actionPlan.length > 0
      ? actionPlan.map(
          item =>
            `- ${item.order}. ${item.title}（${item.actionLabel}）：${item.description}`
        )
      : ["- 暂无待处理项。"]),
    "",
    "## 检查项",
    ...report.items.map(
      item =>
        `- ${item.title}（${formatReadinessStatusLabel(
          item.status
        )} / ${formatReadinessPriorityLabel(item.priority)}）：${item.description}`
    ),
    "",
  ].join("\n");
}

export function formatLocalReadinessReportJson(
  report: LocalReadinessReport,
  options: { generatedAt?: string | Date } = {}
) {
  const generatedAt =
    options.generatedAt instanceof Date
      ? options.generatedAt.toISOString()
      : (options.generatedAt ?? new Date().toISOString());

  return JSON.stringify(
    {
      schema: "yurritime.localReadiness.v1",
      generatedAt,
      summary: report.summary,
      actionPlan: buildLocalReadinessActionPlan(report, 6),
      items: report.items,
    },
    null,
    2
  );
}
