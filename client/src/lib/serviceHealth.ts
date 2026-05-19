import type {
  SystemAiHealth,
  SystemDatabaseHealth,
  SystemServiceStatus,
  SystemServicesHealth,
  SystemStorageHealth,
} from "@shared/system";

export function formatServiceStatusLabel(status: SystemServiceStatus) {
  switch (status) {
    case "ok":
      return "正常";
    case "degraded":
      return "降级";
    case "not-configured":
      return "待配置";
    case "unknown":
    default:
      return "待确认";
  }
}

export function formatServiceStatusTone(status: SystemServiceStatus) {
  switch (status) {
    case "ok":
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300";
    case "degraded":
      return "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300";
    case "not-configured":
      return "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300";
    case "unknown":
    default:
      return "bg-muted text-muted-foreground";
  }
}

export function formatServiceHealthSummary(services: SystemServicesHealth | null) {
  if (!services) return "服务健康暂不可用";

  switch (services.status) {
    case "ok":
      return "核心依赖全部就绪";
    case "degraded":
      return "部分能力降级";
    case "not-configured":
      return "存在待配置项";
    case "unknown":
    default:
      return "存在待确认项";
  }
}

export function describeDatabaseHealth(database: SystemDatabaseHealth | null) {
  if (!database) {
    return "数据库：待确认 · 等 system.health 返回后再判断。";
  }

  if (database.mode === "local-server") {
    return `数据库：${formatServiceStatusLabel(database.status)} · 本地 server 数据文件模式。`;
  }

  return database.canConnect
    ? `数据库：${formatServiceStatusLabel(database.status)} · MySQL 连接探测通过。`
    : `数据库：${formatServiceStatusLabel(database.status)} · MySQL 连接探测失败。`;
}

export function describeStorageHealth(storage: SystemStorageHealth | null) {
  if (!storage) {
    return "存储：待确认 · 等 system.health 返回后再判断。";
  }

  if (storage.driver === "forge") {
    return `存储：${formatServiceStatusLabel(storage.status)} · 已配置远端存储，当前只做配置级探测。`;
  }

  if (storage.driver === "s3") {
    return `存储：${formatServiceStatusLabel(storage.status)} · 已配置 S3 对象存储，当前只做配置级探测。`;
  }

  return storage.writable
    ? `存储：${formatServiceStatusLabel(storage.status)} · 本地附件目录可读可写。`
    : `存储：${formatServiceStatusLabel(storage.status)} · 本地附件目录不可写。`;
}

export function describeAiHealth(ai: SystemAiHealth | null) {
  if (!ai) {
    return "AI：待确认 · 等 system.health 返回后再判断。";
  }

  if (ai.status === "not-configured") {
    return "AI：待配置 · 不影响基础记录与人工巡检。";
  }

  if (ai.status === "degraded") {
    const warningParts: string[] = [];
    if (ai.invalidConfigUsers > 0) {
      warningParts.push(`配置异常 ${ai.invalidConfigUsers}`);
    }
    if (ai.degradedUsers > 0) {
      warningParts.push(`最近失败 ${ai.degradedUsers}`);
    }
    if (ai.staleUsers > 0) {
      warningParts.push(`验证陈旧 ${ai.staleUsers}`);
    }

    return `AI：${formatServiceStatusLabel(ai.status)} · ${warningParts.join(" · ") || "最近能力验证不稳定"}。`;
  }

  if (ai.status === "unknown") {
    if (ai.enabledUsers === 0 && !ai.latestActivityAt) {
      return "AI：待确认 · 当前依赖探针被跳过，需先恢复数据库或服务健康。";
    }
    return `AI：待确认 · 已启用 ${ai.enabledUsers} 个用户，但仍缺少最新验证。`;
  }

  return `AI：正常 · 连接验证 ${ai.connectionVerifiedUsers} · 工作流验证 ${ai.workflowProvenUsers} · 已启用 ${ai.enabledUsers}。`;
}

export function formatServiceHealthMarkdown(
  services: SystemServicesHealth | null,
  options: { generatedAt?: string | Date } = {}
) {
  const generatedAt =
    options.generatedAt instanceof Date
      ? options.generatedAt.toISOString()
      : (options.generatedAt ?? new Date().toISOString());

  return [
    "# YurriTime 服务健康诊断",
    "",
    "## 摘要",
    `- 生成时间：${generatedAt}`,
    `- 总体状态：${formatServiceStatusLabel(services?.status ?? "unknown")}`,
    `- 结论：${formatServiceHealthSummary(services)}`,
    "",
    "## 依赖状态",
    `- ${describeDatabaseHealth(services?.database ?? null)}`,
    `- ${describeStorageHealth(services?.storage ?? null)}`,
    `- ${describeAiHealth(services?.ai ?? null)}`,
    "",
  ].join("\n");
}

export function formatServiceHealthJson(
  services: SystemServicesHealth | null,
  options: { generatedAt?: string | Date } = {}
) {
  const generatedAt =
    options.generatedAt instanceof Date
      ? options.generatedAt.toISOString()
      : (options.generatedAt ?? new Date().toISOString());

  return JSON.stringify(
    {
      schema: "yurritime.serviceHealth.v1",
      generatedAt,
      summary: {
        status: services?.status ?? "unknown",
        statusLabel: formatServiceStatusLabel(services?.status ?? "unknown"),
        text: formatServiceHealthSummary(services),
      },
      descriptions: {
        database: describeDatabaseHealth(services?.database ?? null),
        storage: describeStorageHealth(services?.storage ?? null),
        ai: describeAiHealth(services?.ai ?? null),
      },
      services,
    },
    null,
    2
  );
}
