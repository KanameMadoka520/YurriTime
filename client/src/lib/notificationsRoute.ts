const NOTIFICATION_PAGE_SCOPES = [
  "all",
  "unread",
  "approvals",
  "failed",
  "completed",
  "skipped",
] as const;

export type NotificationPageScope = (typeof NOTIFICATION_PAGE_SCOPES)[number];

export function buildAutomationJobNotificationId(input: {
  status: "failed" | "completed";
  jobId: string;
}) {
  return `${input.status === "failed" ? "automation-failed" : "automation-completed"}:${input.jobId}`;
}

export function buildAutomationEvaluationNotificationId(input: {
  evaluationId: string;
}) {
  return `automation-skipped:${input.evaluationId}`;
}

export function parseNotificationPageScope(
  value: string | null | undefined
): NotificationPageScope | null {
  const normalized = value?.trim();
  if (!normalized) return null;
  return (NOTIFICATION_PAGE_SCOPES as readonly string[]).includes(normalized)
    ? (normalized as NotificationPageScope)
    : null;
}

export function parseNotificationProjectId(
  value: string | null | undefined
) {
  const normalized = value?.trim();
  if (!normalized || !/^\d+$/.test(normalized)) return null;
  const parsed = Number(normalized);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export function buildNotificationsHref(input?: {
  scope?: NotificationPageScope | null;
  notificationId?: string | null;
  projectId?: number | null;
}) {
  const params = new URLSearchParams();
  if (input?.scope && input.scope !== "all") {
    params.set("scope", input.scope);
  }
  if (input?.notificationId?.trim()) {
    params.set("notificationId", input.notificationId.trim());
  }
  if (Number.isInteger(input?.projectId) && (input?.projectId ?? 0) > 0) {
    params.set("projectId", String(input!.projectId));
  }
  const search = params.toString();
  return search ? `/notifications?${search}` : "/notifications";
}
