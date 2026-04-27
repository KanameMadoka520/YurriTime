import type {
  AutomationActivityBucket,
  AutomationActivityEvent,
} from "@shared/automation";

export function formatAutomationActivityEventKindLabel(
  kind: AutomationActivityEvent["kind"]
) {
  switch (kind) {
    case "scan-ok":
      return "扫描成功";
    case "scan-error":
      return "扫描失败";
    case "job-completed":
      return "任务完成";
    case "job-failed":
      return "任务失败";
    case "evaluation-enqueued":
      return "规则入队";
    case "evaluation-skipped":
    default:
      return "规则跳过";
  }
}

export function formatAutomationActivityEventTone(
  severity: AutomationActivityEvent["severity"]
) {
  switch (severity) {
    case "success":
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300";
    case "warning":
      return "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300";
    case "error":
      return "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300";
    case "info":
    default:
      return "bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300";
  }
}

export function formatAutomationActivityBucketSummary(
  bucket: AutomationActivityBucket
) {
  return `扫描 ${bucket.scanOkCount}/${bucket.scanErrorCount} · 入队 ${bucket.enqueuedEvaluations} · 跳过 ${bucket.skippedEvaluations} · 完成 ${bucket.completedJobs} · 失败 ${bucket.failedJobs}`;
}

export function getAutomationActivityBucketTotal(
  bucket: AutomationActivityBucket
) {
  return (
    bucket.scanOkCount +
    bucket.scanErrorCount +
    bucket.enqueuedEvaluations +
    bucket.skippedEvaluations +
    bucket.completedJobs +
    bucket.failedJobs
  );
}

export function getAutomationActivityBucketFailureTotal(
  bucket: AutomationActivityBucket
) {
  return (
    bucket.scanErrorCount +
    bucket.skippedEvaluations +
    bucket.failedJobs
  );
}

export function formatAutomationActivityBucketLabel(
  bucket: AutomationActivityBucket
) {
  const date = new Date(bucket.bucketStartAt);
  if (Number.isNaN(date.getTime())) return bucket.bucketStartAt;

  if (bucket.granularity === "hour") {
    return date.toLocaleString("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
      month: "2-digit",
      day: "2-digit",
      hour12: false,
    });
  }

  return date.toLocaleDateString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
  });
}

export function isAutomationScanEvent(
  event: Pick<AutomationActivityEvent, "kind">
) {
  return event.kind === "scan-ok" || event.kind === "scan-error";
}

export function getLatestAutomationScanEvent(
  events: AutomationActivityEvent[]
) {
  return [...events]
    .filter(isAutomationScanEvent)
    .sort((left, right) => right.occurredAt.localeCompare(left.occurredAt))[0] ?? null;
}

export function summarizeAutomationScanBuckets(
  buckets: AutomationActivityBucket[]
) {
  return buckets.reduce(
    (summary, bucket) => ({
      ok: summary.ok + bucket.scanOkCount,
      error: summary.error + bucket.scanErrorCount,
    }),
    {
      ok: 0,
      error: 0,
    }
  );
}
