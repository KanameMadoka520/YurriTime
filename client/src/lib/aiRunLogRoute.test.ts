import { describe, expect, it } from "vitest";
import {
  buildAiRunLogHref,
  buildAiRunLogHrefForIssueCluster,
  inferAiRunFeatureFromLabel,
} from "./aiRunLogRoute";

describe("aiRunLogRoute", () => {
  it("builds run-log hrefs with run and file context", () => {
    expect(
      buildAiRunLogHref({
        runId: "run_1",
        fileId: 12,
      })
    ).toBe("/ai?runId=run_1&fileId=12&section=ai-run-log");
  });

  it("drops all-valued filters while keeping precise filters", () => {
    const href = buildAiRunLogHref({
      searchText: "timeout",
      feature: "review",
      status: "all",
      providerType: "all",
      routeScope: "review",
      scope: "has-error",
    });
    const params = new URL(href, "https://example.test").searchParams;

    expect(params.get("runLogSearch")).toBe("timeout");
    expect(params.get("runLogFeature")).toBe("review");
    expect(params.get("runLogRouteScope")).toBe("review");
    expect(params.get("runLogScope")).toBe("has-error");
    expect(params.has("runLogStatus")).toBe(false);
    expect(params.has("runLogProviderType")).toBe(false);
  });

  it("infers run features from localized labels", () => {
    expect(inferAiRunFeatureFromLabel("AI 复盘")).toBe("review");
    expect(inferAiRunFeatureFromLabel("AI 规划")).toBe("planning");
    expect(inferAiRunFeatureFromLabel("不存在")).toBeNull();
  });

  it("builds issue-cluster run-log hrefs with actionable filters", () => {
    const approvalHref = new URL(
      buildAiRunLogHrefForIssueCluster({
        key: "approval-warning",
        searchText: "approval|审批|确认",
        features: ["AI 工作流"],
        providers: ["OpenAI / gpt-4.1-mini"],
        failedCount: 0,
      }),
      "https://example.test"
    ).searchParams;
    expect(approvalHref.get("runLogStatus")).toBe("preview_ready");
    expect(approvalHref.get("runLogScope")).toBe("preview-ready");

    const timeoutHref = new URL(
      buildAiRunLogHrefForIssueCluster({
        key: "provider-timeout",
        searchText: "timeout|超时",
        features: ["AI 复盘"],
        providers: ["OpenAI / gpt-4.1-mini"],
        failedCount: 2,
      }),
      "https://example.test"
    ).searchParams;
    expect(timeoutHref.get("runLogFeature")).toBe("review");
    expect(timeoutHref.get("runLogProviderType")).toBe("openai-responses");
    expect(timeoutHref.get("runLogScope")).toBe("has-error");
  });
});
