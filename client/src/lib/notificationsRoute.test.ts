import { describe, expect, it } from "vitest";
import {
  buildAutomationEvaluationNotificationId,
  buildAutomationJobNotificationId,
  buildNotificationsHref,
  parseNotificationPageScope,
  parseNotificationProjectId,
} from "./notificationsRoute";

describe("notificationsRoute", () => {
  it("builds notification list links with scope, project, and notification id", () => {
    expect(
      buildNotificationsHref({
        scope: "failed",
        projectId: 21,
        notificationId: "automation-failed:job_1",
      })
    ).toBe(
      "/notifications?scope=failed&notificationId=automation-failed%3Ajob_1&projectId=21"
    );
    expect(buildNotificationsHref()).toBe("/notifications");
  });

  it("parses supported scopes and positive project ids", () => {
    expect(parseNotificationPageScope("skipped")).toBe("skipped");
    expect(parseNotificationPageScope("unknown")).toBeNull();
    expect(parseNotificationProjectId("21")).toBe(21);
    expect(parseNotificationProjectId("0")).toBeNull();
    expect(parseNotificationProjectId("abc")).toBeNull();
  });

  it("builds stable automation notification ids", () => {
    expect(
      buildAutomationJobNotificationId({
        status: "failed",
        jobId: "job_1",
      })
    ).toBe("automation-failed:job_1");
    expect(
      buildAutomationJobNotificationId({
        status: "completed",
        jobId: "job_2",
      })
    ).toBe("automation-completed:job_2");
    expect(
      buildAutomationEvaluationNotificationId({
        evaluationId: "evaluation_1",
      })
    ).toBe("automation-skipped:evaluation_1");
  });
});
