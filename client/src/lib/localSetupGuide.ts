import { z } from "zod";
import type {
  SystemLocalAccessInfo,
  SystemServicesHealth,
} from "@shared/system";
import type { LocalReadinessReport } from "./localReadiness";

export const DATA_SAFETY_LOCAL_SETUP_GUIDE_KEY =
  "data-safety-local-setup-guide-v1";

export const LOCAL_SETUP_GUIDE_STEP_IDS = [
  "local-server-ready",
  "first-local-snapshot",
  "export-user-data",
  "save-access-method",
  "restore-path-understood",
  "attachment-recovery-awareness",
  "app-entrypoint",
  "frp-exposure-plan",
  "optional-ai-provider",
] as const;

export type LocalSetupGuideStepId = (typeof LOCAL_SETUP_GUIDE_STEP_IDS)[number];
export type LocalSetupGuideStepStatus =
  | "done"
  | "action"
  | "pending"
  | "warning"
  | "optional";
export type LocalSetupGuideStepSource = "auto" | "manual" | "mixed";

export type LocalSetupGuideState = {
  completedStepIds: LocalSetupGuideStepId[];
  updatedAt: string | null;
};

export type LocalSetupGuideStep = {
  id: LocalSetupGuideStepId;
  title: string;
  description: string;
  status: LocalSetupGuideStepStatus;
  source: LocalSetupGuideStepSource;
  canToggle: boolean;
  optional: boolean;
  autoCompleted: boolean;
};

export type LocalSetupGuideSummary = {
  status: "complete" | "action" | "in-progress" | "pending";
  headline: string;
  requiredCount: number;
  completedRequiredCount: number;
  optionalCount: number;
  completedOptionalCount: number;
  progressPercent: number;
};

export type LocalSetupGuideReport = {
  summary: LocalSetupGuideSummary;
  steps: LocalSetupGuideStep[];
};

export type LocalSetupGuideNextStep = LocalSetupGuideStep & {
  order: number;
  nextActionLabel: string;
};

export type BuildLocalSetupGuideInput = {
  state: LocalSetupGuideState;
  readiness: LocalReadinessReport;
  localServerMode: boolean | null;
  isAdmin: boolean;
  backupCount: number | null;
  attachmentCount: number;
  localAccess: SystemLocalAccessInfo | null;
  services: SystemServicesHealth | null;
};

const localSetupGuideStateSchema = z
  .object({
    completedStepIds: z.array(z.string()).default([]),
    updatedAt: z.string().nullable().default(null),
  })
  .default({
    completedStepIds: [],
    updatedAt: null,
  });

const knownStepIds = new Set<string>(LOCAL_SETUP_GUIDE_STEP_IDS);

export function createEmptyLocalSetupGuideState(): LocalSetupGuideState {
  return {
    completedStepIds: [],
    updatedAt: null,
  };
}

function normalizeLocalSetupGuideState(
  value: z.infer<typeof localSetupGuideStateSchema>
): LocalSetupGuideState {
  const completedStepIds = Array.from(new Set(value.completedStepIds)).filter(
    (stepId): stepId is LocalSetupGuideStepId => knownStepIds.has(stepId)
  );

  return {
    completedStepIds,
    updatedAt: value.updatedAt,
  };
}

export function parseLocalSetupGuideState(raw: string | null | undefined) {
  if (!raw) return createEmptyLocalSetupGuideState();

  try {
    return normalizeLocalSetupGuideState(
      localSetupGuideStateSchema.parse(JSON.parse(raw))
    );
  } catch {
    return createEmptyLocalSetupGuideState();
  }
}

export function serializeLocalSetupGuideState(value: LocalSetupGuideState) {
  return JSON.stringify(
    normalizeLocalSetupGuideState(localSetupGuideStateSchema.parse(value))
  );
}

export function setLocalSetupGuideStepCompletion(
  state: LocalSetupGuideState,
  stepId: LocalSetupGuideStepId,
  completed: boolean,
  updatedAt: string | Date = new Date()
): LocalSetupGuideState {
  const completedStepIds = new Set(state.completedStepIds);

  if (completed) {
    completedStepIds.add(stepId);
  } else {
    completedStepIds.delete(stepId);
  }

  const updatedAtIso =
    updatedAt instanceof Date ? updatedAt.toISOString() : updatedAt;

  return normalizeLocalSetupGuideState({
    completedStepIds: Array.from(completedStepIds),
    updatedAt: updatedAtIso,
  });
}

export function isLocalSetupGuideStepComplete(
  state: LocalSetupGuideState,
  stepId: LocalSetupGuideStepId
) {
  return state.completedStepIds.includes(stepId);
}

function getReadinessStatus(readiness: LocalReadinessReport, itemId: string) {
  return readiness.items.find(item => item.id === itemId)?.status ?? "unknown";
}

function buildStep(input: {
  id: LocalSetupGuideStepId;
  title: string;
  description: string;
  status: LocalSetupGuideStepStatus;
  source: LocalSetupGuideStepSource;
  canToggle: boolean;
  optional?: boolean;
  autoCompleted?: boolean;
}): LocalSetupGuideStep {
  return {
    id: input.id,
    title: input.title,
    description: input.description,
    status: input.status,
    source: input.source,
    canToggle: input.canToggle,
    optional: input.optional ?? false,
    autoCompleted: input.autoCompleted ?? input.source === "auto",
  };
}

function manualDone(
  state: LocalSetupGuideState,
  stepId: LocalSetupGuideStepId
) {
  return isLocalSetupGuideStepComplete(state, stepId);
}

function buildLocalServerStep(
  input: BuildLocalSetupGuideInput
): LocalSetupGuideStep {
  const readinessStatus = getReadinessStatus(
    input.readiness,
    "local-server-mode"
  );
  if (readinessStatus === "ok") {
    return buildStep({
      id: "local-server-ready",
      title: "确认本地 server 模式",
      description: "当前运行模式适合本地长期记录、导出、附件和快照保护。",
      status: "done",
      source: "auto",
      canToggle: false,
    });
  }

  return buildStep({
    id: "local-server-ready",
    title: "确认本地 server 模式",
    description:
      input.localServerMode === false
        ? "当前不是本地 server 数据模式。建议先切换到本地 server 模式再长期使用。"
        : "正在读取运行模式，确认后会自动更新此步骤。",
    status: input.localServerMode === false ? "action" : "pending",
    source: "auto",
    canToggle: false,
    autoCompleted: false,
  });
}

function buildSnapshotStep(
  input: BuildLocalSetupGuideInput
): LocalSetupGuideStep {
  const done = manualDone(input.state, "first-local-snapshot");

  if (input.localServerMode === false) {
    return buildStep({
      id: "first-local-snapshot",
      title: "创建首个完整快照",
      description: "本地快照依赖本地 server 模式；当前模式下无法完成此步骤。",
      status: "action",
      source: "mixed",
      canToggle: false,
      autoCompleted: false,
    });
  }

  if (input.isAdmin && input.backupCount != null && input.backupCount > 0) {
    return buildStep({
      id: "first-local-snapshot",
      title: "创建首个完整快照",
      description: `检测到 ${input.backupCount} 个本地快照，结构化数据和上传附件已有恢复点。`,
      status: "done",
      source: "auto",
      canToggle: false,
    });
  }

  if (!input.isAdmin) {
    return buildStep({
      id: "first-local-snapshot",
      title: "确认管理员快照",
      description: done
        ? "已标记管理员或自己已确认完整快照策略。"
        : "当前用户不是管理员，无法直接创建完整本地快照；请确认管理员已创建或会定期创建快照。",
      status: done ? "done" : "warning",
      source: "manual",
      canToggle: true,
      autoCompleted: false,
    });
  }

  return buildStep({
    id: "first-local-snapshot",
    title: "创建首个完整快照",
    description:
      input.backupCount == null
        ? "正在读取快照列表；读取完成后会判断是否已有快照。"
        : "还没有完整本地快照。建议先在下方创建快照，再进行长期记录或导入恢复。",
    status: input.backupCount == null ? "pending" : "action",
    source: "auto",
    canToggle: false,
    autoCompleted: false,
  });
}

function buildManualStep(input: {
  state: LocalSetupGuideState;
  id: LocalSetupGuideStepId;
  title: string;
  pendingDescription: string;
  doneDescription: string;
  statusWhenPending?: LocalSetupGuideStepStatus;
  optional?: boolean;
  canToggle?: boolean;
}): LocalSetupGuideStep {
  const done = manualDone(input.state, input.id);

  return buildStep({
    id: input.id,
    title: input.title,
    description: done ? input.doneDescription : input.pendingDescription,
    status: done ? "done" : (input.statusWhenPending ?? "pending"),
    source: "manual",
    canToggle: input.canToggle ?? true,
    optional: input.optional,
    autoCompleted: false,
  });
}

function buildAccessStep(
  input: BuildLocalSetupGuideInput
): LocalSetupGuideStep {
  const done = manualDone(input.state, "save-access-method");

  return buildStep({
    id: "save-access-method",
    title: "保存可靠访问地址",
    description: done
      ? "已标记保存过本机、局域网或未来 frp/HTTPS 访问入口。"
      : input.localAccess
        ? "复制或记录一个可靠入口。Docker 下手机访问通常要用宿主机 IP 和映射端口。"
        : "正在检测访问地址；检测完成后建议复制并保存一个可靠入口。",
    status: done ? "done" : input.localAccess ? "pending" : "warning",
    source: "manual",
    canToggle: Boolean(input.localAccess) || done,
    autoCompleted: false,
  });
}

function buildAttachmentStep(
  input: BuildLocalSetupGuideInput
): LocalSetupGuideStep {
  if (input.attachmentCount <= 0) {
    return buildStep({
      id: "attachment-recovery-awareness",
      title: "确认附件保护范围",
      description:
        "当前用户还没有附件；后续上传后，用户导出和本地快照会覆盖附件数据。",
      status: "done",
      source: "auto",
      canToggle: false,
    });
  }

  return buildManualStep({
    state: input.state,
    id: "attachment-recovery-awareness",
    title: "理解附件恢复路径",
    pendingDescription: `当前有 ${input.attachmentCount} 个附件。建议确认用户导出会嵌入附件，并知道可从附件备份包恢复文件。`,
    doneDescription: "已标记理解附件导出覆盖和附件备份包恢复路径。",
    statusWhenPending:
      getReadinessStatus(input.readiness, "storage-health") === "action"
        ? "warning"
        : "pending",
  });
}

function buildEntrypointStep(
  input: BuildLocalSetupGuideInput
): LocalSetupGuideStep {
  const canInstall = Boolean(input.localAccess?.serviceWorkerLikelyAvailable);
  return buildManualStep({
    state: input.state,
    id: "app-entrypoint",
    title: "安装或固定入口",
    pendingDescription: canInstall
      ? "当前上下文通常支持 PWA/Service Worker。建议安装为应用，或至少固定浏览器书签。"
      : "如果当前是普通 LAN HTTP，PWA 可能不可用；建议保存书签或等待后续 HTTPS/frp 入口。",
    doneDescription: "已标记安装、收藏或固定了日常打开 YurriTime 的入口。",
    statusWhenPending: canInstall ? "pending" : "warning",
  });
}

function buildFrpExposureStep(
  input: BuildLocalSetupGuideInput
): LocalSetupGuideStep {
  const readinessStatus = getReadinessStatus(input.readiness, "frp-exposure");
  const done = manualDone(input.state, "frp-exposure-plan");

  if (readinessStatus === "ok") {
    return buildStep({
      id: "frp-exposure-plan",
      title: "规划 frp/HTTPS 外部访问（可选）",
      description:
        "当前已经在 HTTPS 安全上下文访问；未来穿透时仍需保留登录保护、备份策略和附件目录权限检查。",
      status: "done",
      source: "auto",
      canToggle: false,
      optional: true,
    });
  }

  if (done) {
    return buildStep({
      id: "frp-exposure-plan",
      title: "规划 frp/HTTPS 外部访问（可选）",
      description:
        "已标记理解未来外部暴露前需要 HTTPS/TLS、登录保护、备份策略、附件目录权限和恢复演练。",
      status: "done",
      source: "manual",
      canToggle: true,
      optional: true,
      autoCompleted: false,
    });
  }

  if (!input.localAccess || readinessStatus === "unknown") {
    return buildStep({
      id: "frp-exposure-plan",
      title: "规划 frp/HTTPS 外部访问（可选）",
      description:
        "正在检测访问上下文。本机使用 localhost 已足够；未来外部访问前再完成 frp/HTTPS 暴露演练。",
      status: "warning",
      source: "manual",
      canToggle: false,
      optional: true,
      autoCompleted: false,
    });
  }

  return buildStep({
    id: "frp-exposure-plan",
    title: "规划 frp/HTTPS 外部访问（可选）",
    description:
      readinessStatus === "action"
        ? "当前不是 HTTPS 安全上下文；不要把普通 HTTP 直接穿透到公网。未来 frp 暴露前先准备域名/TLS、登录保护、备份和恢复演练。"
        : "当前更适合本机使用。若未来通过 frp 暴露，应提前确认 HTTPS/TLS、登录保护、备份策略、附件目录权限和恢复演练。",
    status: "warning",
    source: "manual",
    canToggle: true,
    optional: true,
    autoCompleted: false,
  });
}

function buildAiStep(input: BuildLocalSetupGuideInput): LocalSetupGuideStep {
  const ai = input.services?.ai ?? null;
  const done = manualDone(input.state, "optional-ai-provider");

  if (ai?.status === "ok") {
    return buildStep({
      id: "optional-ai-provider",
      title: "验证 AI provider（可选）",
      description: "AI 连接和工作流验证已通过，可以继续使用 AI 辅助能力。",
      status: "done",
      source: "auto",
      canToggle: false,
      optional: true,
    });
  }

  if (done) {
    return buildStep({
      id: "optional-ai-provider",
      title: "验证 AI provider（可选）",
      description: "已标记暂不使用 AI，或已在其他入口确认 provider 配置。",
      status: "done",
      source: "manual",
      canToggle: true,
      optional: true,
      autoCompleted: false,
    });
  }

  return buildStep({
    id: "optional-ai-provider",
    title: "验证 AI provider（可选）",
    description:
      ai?.status === "degraded"
        ? "AI 已配置但存在异常；需要使用 AI 前建议重新验证 provider。"
        : "不影响基础记录和备份。若计划使用 AI 工作流，建议完成 provider 配置和验证。",
    status: ai?.status === "degraded" ? "warning" : "optional",
    source: "manual",
    canToggle: true,
    optional: true,
    autoCompleted: false,
  });
}

function buildSummary(steps: LocalSetupGuideStep[]): LocalSetupGuideSummary {
  const requiredSteps = steps.filter(step => !step.optional);
  const optionalSteps = steps.filter(step => step.optional);
  const completedRequiredCount = requiredSteps.filter(
    step => step.status === "done"
  ).length;
  const completedOptionalCount = optionalSteps.filter(
    step => step.status === "done"
  ).length;
  const requiredActionCount = requiredSteps.filter(
    step => step.status === "action"
  ).length;
  const requiredWarningCount = requiredSteps.filter(
    step => step.status === "warning"
  ).length;
  const progressPercent =
    requiredSteps.length === 0
      ? 100
      : Math.round((completedRequiredCount / requiredSteps.length) * 100);

  let status: LocalSetupGuideSummary["status"] = "in-progress";
  if (completedRequiredCount === requiredSteps.length) {
    status = "complete";
  } else if (requiredActionCount > 0) {
    status = "action";
  } else if (completedRequiredCount === 0 && requiredWarningCount === 0) {
    status = "pending";
  }

  let headline = "继续完成本地使用演练，降低未来恢复成本。";
  if (status === "complete") {
    headline = "关键本地使用演练已完成，可以更稳地长期使用。";
  } else if (status === "action") {
    headline = "存在需要先处理的本地演练步骤。";
  } else if (status === "pending") {
    headline = "先完成首轮本地使用演练，后续恢复会更稳。";
  }

  return {
    status,
    headline,
    requiredCount: requiredSteps.length,
    completedRequiredCount,
    optionalCount: optionalSteps.length,
    completedOptionalCount,
    progressPercent,
  };
}

function getLocalSetupGuideStepPriority(step: LocalSetupGuideStep) {
  const statusPriority: Record<LocalSetupGuideStepStatus, number> = {
    action: 0,
    warning: 1,
    pending: 2,
    optional: 3,
    done: 4,
  };

  return (step.optional ? 10 : 0) + statusPriority[step.status];
}

function formatNextActionLabel(step: LocalSetupGuideStep) {
  if (step.status === "action") return "先处理";
  if (step.status === "warning") return "先确认";
  if (step.status === "optional") return "可选增强";
  return "继续完成";
}

export function getNextLocalSetupGuideStep(
  report: LocalSetupGuideReport
): LocalSetupGuideNextStep | null {
  const candidates = report.steps
    .map((step, index) => ({ step, index }))
    .filter(({ step }) => step.status !== "done")
    .sort((left, right) => {
      const priorityDiff =
        getLocalSetupGuideStepPriority(left.step) -
        getLocalSetupGuideStepPriority(right.step);
      if (priorityDiff !== 0) return priorityDiff;
      return left.index - right.index;
    });
  const next = candidates[0];
  if (!next) return null;

  return {
    ...next.step,
    order: next.index + 1,
    nextActionLabel: formatNextActionLabel(next.step),
  };
}

export function buildLocalSetupGuide(
  input: BuildLocalSetupGuideInput
): LocalSetupGuideReport {
  const steps: LocalSetupGuideStep[] = [
    buildLocalServerStep(input),
    buildSnapshotStep(input),
    buildManualStep({
      state: input.state,
      id: "export-user-data",
      title: "导出一次当前用户数据",
      pendingDescription:
        "点击下方用户导出并保存 JSON 文件。成功导出后此步骤会自动标记完成。",
      doneDescription: "已标记完成一次用户数据导出。",
      statusWhenPending: "action",
    }),
    buildAccessStep(input),
    buildManualStep({
      state: input.state,
      id: "restore-path-understood",
      title: "理解恢复路径",
      pendingDescription:
        "阅读导入、附件包恢复和本地快照恢复说明。本步骤只确认你理解流程，不会执行真实恢复。",
      doneDescription:
        "已标记理解导入、附件包恢复和本地快照恢复路径；没有执行真实恢复。",
      statusWhenPending: "pending",
    }),
    buildAttachmentStep(input),
    buildEntrypointStep(input),
    buildFrpExposureStep(input),
    buildAiStep(input),
  ];

  return {
    summary: buildSummary(steps),
    steps,
  };
}
