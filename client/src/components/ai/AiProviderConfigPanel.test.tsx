import * as React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AiProviderConfigPanel } from "./AiProviderConfigPanel";

const baseProps: React.ComponentProps<typeof AiProviderConfigPanel> = {
  form: {
    enabled: true,
    providerType: "openai-responses",
    providerLabel: "Cloud",
    baseUrl: "https://api.openai.com/v1",
    apiKey: "",
    model: "gpt-4o-mini",
    anthropicVersion: "2023-06-01",
    extraHeadersJson: "",
    systemPrompt: "",
    temperature: "0.2",
  },
  setForm: vi.fn(),
  importDialogOpen: true,
  handleImportDialogOpenChange: vi.fn(),
  importJson: '{"type":"yurritime-ai-provider-config"}',
  importMode: "replace",
  importPreview: {
    profileCount: 2,
    activeProfileLabel: "Cloud",
    fallbackCount: 1,
    routingAssignedCount: 9,
    secretProfileCount: 1,
    providerLabels: ["Local", "Cloud"],
  },
  importImpact: {
    currentProfileCount: 1,
    importedProfileCount: 2,
    addedProfileCount: 1,
    removedProfileCount: 0,
    sharedProfileCount: 1,
    activeProfileChanged: true,
    routingAssignedDelta: 8,
    fallbackCountDelta: 1,
  },
  importError: null,
  handleImportJsonChange: vi.fn(),
  handleImportModeChange: vi.fn(),
  editingProfileId: "profile-1",
  isNewDraft: false,
  profiles: [
    {
      id: "profile-1",
      enabled: true,
      providerType: "openai-responses",
      providerLabel: "Cloud",
      baseUrl: "https://api.openai.com/v1",
      apiKey: "",
      model: "gpt-4o-mini",
      anthropicVersion: "2023-06-01",
      extraHeadersJson: "",
      systemPrompt: "",
      temperature: 0.2,
      createdAt: "2026-05-09T12:00:00.000Z",
      updatedAt: "2026-05-09T12:00:00.000Z",
      hasApiKey: false,
      isActive: true,
      isFallback: false,
      latestTestedAt: null,
      latestRunAt: null,
      latestRunStatus: null,
      latestError: null,
    },
  ],
  runs: [],
  routingPreferences: {
    configTest: null,
    preview: null,
    records: null,
    analysis: null,
    review: null,
    planning: null,
    memory: null,
    alerts: null,
    workflow: null,
  },
  unassignedRoutingScopes: [{ scope: "preview", label: "自然语言预览" }],
  providerSetupHint: {
    providerType: "openai-responses",
    label: "OpenAI Responses",
    configuredModel: "gpt-4o-mini",
    configuredAnthropicVersion: null,
    endpointPreview: "https://api.openai.com/v1/responses",
    apiKeyRequirement: "required",
    networkScope: "hosted",
    networkScopeLabel: "云端",
    privacyNote: "云端请求",
    setupChecklist: [],
    validationStatus: "ready",
    validationChecks: [],
    modelExamples: ["gpt-4o-mini"],
    strengths: ["结构化输出"],
    cautions: ["成本"],
  },
  providerValidationSummary: { ok: 1, warning: 0, action: 0, total: 1 },
  handleCreateNewProviderDraft: vi.fn(),
  handleSelectProviderProfile: vi.fn(),
  handleSetPrimaryProvider: vi.fn(async () => {}),
  handleCloneProviderProfile: vi.fn(async () => {}),
  handleFillUnassignedRouting: vi.fn(async () => {}),
  handleClearProfileRouting: vi.fn(async () => {}),
  handleToggleFallbackProvider: vi.fn(async () => {}),
  handleDeleteProviderProfile: vi.fn(async () => {}),
  handleExportProviderConfigPackage: vi.fn(async () => {}),
  handleImportProviderConfigPackage: vi.fn(async () => {}),
  handleQuickAssignRouting: vi.fn(async () => {}),
  handleRoutingPreferenceChange: vi.fn(async () => {}),
  handleApplyRoutingPreset: vi.fn(async () => {}),
  handleResetRoutingPreferences: vi.fn(async () => {}),
  handleCopyProviderSetupReport: vi.fn(async () => {}),
  handleCopyProviderSetupJson: vi.fn(async () => {}),
  handleCopyProviderConnectionTestPlan: vi.fn(async () => {}),
  handleCopyProviderTroubleshootingPrompt: vi.fn(async () => {}),
  handleConfigSubmit: vi.fn(async () => {}),
  handleTestConnection: vi.fn(async () => {}),
  runLogPresets: [],
  onSaveRunLogPreset: vi.fn(async () => {}),
  isSavingRunLogPreset: false,
  saveConfigPending: false,
  testConnectionPending: false,
};

describe("AiProviderConfigPanel", () => {
  it("supports native provider config form submission", async () => {
    const handleConfigSubmit = vi.fn(async () => undefined);

    render(
      <AiProviderConfigPanel
        {...baseProps}
        importDialogOpen={false}
        handleConfigSubmit={handleConfigSubmit}
      />
    );

    expect(
      (screen.getByLabelText("Provider 标签") as HTMLInputElement).value
    ).toBe("Cloud");
    expect((screen.getByLabelText("模型名") as HTMLInputElement).value).toBe(
      "gpt-4o-mini"
    );
    expect((screen.getByLabelText("Base URL") as HTMLInputElement).value).toBe(
      "https://api.openai.com/v1"
    );

    fireEvent.submit(screen.getByTestId("ai-provider-config-form"));

    await waitFor(() => {
      expect(handleConfigSubmit).toHaveBeenCalledTimes(1);
    });
  });

  it("shows import preview impact when dialog is open", () => {
    render(<AiProviderConfigPanel {...baseProps} />);

    expect(screen.getByText("导入 AI Provider 配置")).toBeTruthy();
    expect(screen.getByText("导入前摘要")).toBeTruthy();
    expect(screen.getByText(/档案数：2/)).toBeTruthy();
    expect(screen.getByText(/主用档案：Cloud/)).toBeTruthy();
    expect(screen.getByText(/回退档案：1/)).toBeTruthy();
    expect(screen.getByText(/路由覆盖：9\/9/)).toBeTruthy();
    expect(screen.getByText(/当前 1 个档案，导入后 2 个/)).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "导入" }).hasAttribute("disabled")
    ).toBe(false);
  });

  it("supports native provider config import form submission", async () => {
    const handleImportProviderConfigPackage = vi.fn(async () => undefined);

    render(
      <AiProviderConfigPanel
        {...baseProps}
        handleImportProviderConfigPackage={handleImportProviderConfigPackage}
      />
    );

    expect(screen.getByLabelText("导入模式")).toBeTruthy();
    expect(
      (screen.getByLabelText("配置 JSON") as HTMLTextAreaElement).value
    ).toContain("yurritime-ai-provider-config");

    fireEvent.submit(screen.getByTestId("ai-provider-import-form"));

    await waitFor(() => {
      expect(handleImportProviderConfigPackage).toHaveBeenCalledTimes(1);
    });
  });

  it("disables import when preview is unavailable and shows error", () => {
    render(
      <AiProviderConfigPanel
        {...baseProps}
        importPreview={null}
        importImpact={null}
        importError="配置包结构无效，请确认是完整的 AI Provider 配置包"
      />
    );

    expect(
      screen.getByText("配置包结构无效，请确认是完整的 AI Provider 配置包")
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "导入" }).hasAttribute("disabled")
    ).toBe(true);
  });

  it("exposes run log links for provider profiles and routing diagnostics", () => {
    render(
      <AiProviderConfigPanel
        {...baseProps}
        importDialogOpen={false}
        runs={[
          {
            id: "run-plan-1",
            feature: "planning",
            status: "failed",
            createdAt: "2026-05-09T12:10:00.000Z",
            updatedAt: "2026-05-09T12:11:00.000Z",
            confirmedAt: null,
            undoneAt: null,
            inputText: "",
            summary: "",
            warnings: [],
            followUpQuestions: [],
            artifacts: [],
            operations: [],
            appliedOperations: [],
            responseText: null,
            error: "timeout",
            provider: {
              providerType: "openai-responses",
              providerLabel: "Cloud",
              baseUrl: "https://api.openai.com/v1",
              model: "gpt-4o-mini",
              configFingerprint: "fp1",
            },
          },
        ]}
        routingPreferences={{
          ...baseProps.routingPreferences,
          planning: "profile-1",
        }}
      />
    );

    const relatedRunsLink = screen.getByRole("link", {
      name: "查看 Cloud 的相关运行",
    });
    expect(relatedRunsLink.getAttribute("href")).toContain(
      "runLogProviderType=openai-responses"
    );

    const scopeRunsLink = screen.getByRole("link", {
      name: "查看自然语言预览能力运行",
    });
    expect(scopeRunsLink.getAttribute("href")).toContain(
      "runLogRouteScope=preview"
    );

    const failedRunsLink = screen.getByRole("link", {
      name: "只看计划生成失败运行",
    });
    expect(failedRunsLink.getAttribute("href")).toContain(
      "runLogRouteScope=planning"
    );
    expect(failedRunsLink.getAttribute("href")).toContain(
      "runLogStatus=failed"
    );
  });

  it("can save a routing diagnostic as a run-log preset", async () => {
    const onSaveRunLogPreset = vi.fn(async () => undefined);

    render(
      <AiProviderConfigPanel
        {...baseProps}
        importDialogOpen={false}
        onSaveRunLogPreset={onSaveRunLogPreset}
        runs={[
          {
            id: "run-plan-1",
            feature: "planning",
            status: "failed",
            createdAt: "2026-05-09T12:10:00.000Z",
            updatedAt: "2026-05-09T12:11:00.000Z",
            confirmedAt: null,
            undoneAt: null,
            inputText: "",
            summary: "",
            warnings: [],
            followUpQuestions: [],
            artifacts: [],
            operations: [],
            appliedOperations: [],
            responseText: null,
            error: "timeout",
            provider: {
              providerType: "openai-responses",
              providerLabel: "Cloud",
              baseUrl: "https://api.openai.com/v1",
              model: "gpt-4o-mini",
              configFingerprint: "fp1",
            },
          },
        ]}
        routingPreferences={{
          ...baseProps.routingPreferences,
          planning: "profile-1",
        }}
      />
    );

    fireEvent.click(
      screen.getByRole("button", { name: "保存计划生成日志预设" })
    );

    await waitFor(() => {
      expect(onSaveRunLogPreset).toHaveBeenCalledWith({
        label: "能力域 · 计划生成",
        presetId: null,
        sourceLabel: "计划生成",
        sourceType: "route-scope",
        state: expect.objectContaining({
          routeScope: "planning",
          status: "failed",
          scope: "has-error",
        }),
      });
    });
  });

  it("scrolls the currently edited provider profile into view", async () => {
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: scrollIntoView,
    });

    render(
      <AiProviderConfigPanel
        {...baseProps}
        importDialogOpen={false}
        editingProfileId="profile-2"
        profiles={[
          ...baseProps.profiles,
          {
            id: "profile-2",
            enabled: true,
            providerType: "openai-compatible-chat",
            providerLabel: "Backup",
            baseUrl: "http://127.0.0.1:1234/v1",
            apiKey: "",
            model: "local-model",
            anthropicVersion: "2023-06-01",
            extraHeadersJson: "",
            systemPrompt: "",
            temperature: 0.2,
            createdAt: "2026-05-09T12:05:00.000Z",
            updatedAt: "2026-05-09T12:05:00.000Z",
            hasApiKey: false,
            isActive: false,
            isFallback: true,
            latestTestedAt: null,
            latestRunAt: null,
            latestRunStatus: null,
            latestError: null,
          },
        ]}
      />
    );

    await waitFor(() => {
      expect(
        screen.getByText("Backup").closest('[data-highlighted-profile="true"]')
      ).toBeTruthy();
    });
    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "center",
    });
  });
});
