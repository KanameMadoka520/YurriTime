import {
  useEffect,
  useRef,
  type ChangeEvent,
  type Dispatch,
  type SetStateAction,
} from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { AiSectionPanel } from "@/components/ai/AiSectionPanel";
import {
  AI_PROVIDER_SETUP_PRESETS,
  buildAiProviderPresetFormPatch,
  type AiProviderSetupHint,
  type AiProviderSetupPreset,
} from "@/lib/aiProviderSetup";
import type {
  AiProviderConfigImportImpact,
  AiProviderConfigImportPreview,
} from "@/lib/aiProviderConfigImport";
import {
  AI_PROVIDER_ROUTE_SCOPE_OPTIONS,
  AI_PROVIDER_ROUTING_PRESETS,
  buildSuggestedRoutingPreferences,
  type AiProviderRoutingProfile,
  type AiProviderRoutingPreferences,
} from "@/lib/aiProviderRouting";
import { buildAiProviderRoutingDiagnostics } from "@/lib/aiProviderRoutingDiagnostics";
import { buildAiRunLogHref } from "@/lib/aiRunLogRoute";
import {
  buildAiRunLogPresetDraftForRouteScope,
  formatAiRunLogPresetSourceLabel,
  findMatchingAiRunLogPreset,
  type AiRunLogPresetSourceType,
  type AiRunLogPreset,
  type AiRunLogPresetState,
} from "@/lib/aiRunLogPresets";
import type {
  AiConfig,
  AiProviderConfigImportMode,
  AiProviderRouteScope,
  AiProviderType,
  AiRunRecord,
} from "@shared/ai";
import {
  Copy,
  Plus,
  Save,
  Sparkles,
  Star,
  TestTube2,
  Trash2,
} from "lucide-react";

type AiConfigForm = {
  enabled: boolean;
  providerType: AiProviderType;
  providerLabel: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  anthropicVersion: string;
  extraHeadersJson: string;
  systemPrompt: string;
  temperature: string;
};

type AiConfigProfileView = AiConfig & {
  id: string;
  createdAt: string;
  updatedAt: string;
  hasApiKey: boolean;
  isActive: boolean;
  isFallback: boolean;
  latestTestedAt: string | null;
  latestRunAt: string | null;
  latestRunStatus: AiRunRecord["status"] | null;
  latestError: string | null;
};

type AiProviderConfigPanelProps = {
  form: AiConfigForm;
  setForm: Dispatch<SetStateAction<AiConfigForm>>;
  importDialogOpen: boolean;
  handleImportDialogOpenChange: (open: boolean) => void;
  importJson: string;
  importMode: AiProviderConfigImportMode;
  importPreview: AiProviderConfigImportPreview | null;
  importImpact: AiProviderConfigImportImpact | null;
  importError: string | null;
  handleImportJsonChange: (value: string) => void;
  handleImportModeChange: (mode: AiProviderConfigImportMode) => void;
  editingProfileId: string | null;
  isNewDraft: boolean;
  profiles: AiConfigProfileView[];
  runs: AiRunRecord[];
  routingPreferences: AiProviderRoutingPreferences;
  unassignedRoutingScopes: Array<{
    scope: AiProviderRouteScope;
    label: string;
  }>;
  providerSetupHint: AiProviderSetupHint;
  providerValidationSummary: {
    ok: number;
    warning: number;
    action: number;
    total: number;
  };
  handleCreateNewProviderDraft: () => void;
  handleSelectProviderProfile: (profile: AiConfigProfileView) => void;
  handleSetPrimaryProvider: (profileId: string) => Promise<void>;
  handleCloneProviderProfile: (profileId: string) => Promise<void>;
  handleFillUnassignedRouting: (profileId: string) => Promise<void>;
  handleClearProfileRouting: (profileId: string) => Promise<void>;
  handleToggleFallbackProvider: (profileId: string) => Promise<void>;
  handleDeleteProviderProfile: (profileId: string) => Promise<void>;
  handleExportProviderConfigPackage: (
    includeSecrets?: boolean
  ) => Promise<void>;
  handleImportProviderConfigPackage: () => Promise<void>;
  handleQuickAssignRouting: (
    scope: AiProviderRouteScope,
    profileId: string
  ) => Promise<void>;
  handleRoutingPreferenceChange: (
    scope: AiProviderRouteScope,
    profileId: string
  ) => Promise<void>;
  handleApplyRoutingPreset: (
    resolvePreset: (
      profiles: AiProviderRoutingProfile[]
    ) => Partial<AiProviderRoutingPreferences>
  ) => Promise<void>;
  handleResetRoutingPreferences: () => Promise<void>;
  handleCopyProviderSetupReport: () => Promise<void>;
  handleCopyProviderSetupJson: () => Promise<void>;
  handleCopyProviderConnectionTestPlan: () => Promise<void>;
  handleCopyProviderTroubleshootingPrompt: () => Promise<void>;
  handleConfigSubmit: () => Promise<void>;
  handleTestConnection: () => Promise<void>;
  runLogPresets?: AiRunLogPreset[];
  onSaveRunLogPreset?: (input: {
    label: string;
    presetId: string | null;
    sourceType?: AiRunLogPresetSourceType;
    sourceLabel?: string | null;
    state: AiRunLogPresetState;
  }) => Promise<void> | void;
  isSavingRunLogPreset?: boolean;
  saveConfigPending: boolean;
  testConnectionPending: boolean;
};

function formatIsoPreview(value: string | null) {
  return value ? value.replace("T", " ").slice(0, 16) : "未测试";
}

function buildRoutingSuggestionText(input: {
  suggestionReason: string | null;
  suggestedProfileLabel: string | null;
}) {
  if (!input.suggestionReason) return null;
  return `建议：${input.suggestionReason}，可考虑切换到 ${
    input.suggestedProfileLabel ?? "其它 Provider"
  }。`;
}

export function AiProviderConfigPanel({
  form,
  setForm,
  importDialogOpen,
  handleImportDialogOpenChange,
  importJson,
  importMode,
  importPreview,
  importImpact,
  importError,
  handleImportJsonChange,
  handleImportModeChange,
  editingProfileId,
  isNewDraft,
  profiles,
  runs,
  routingPreferences,
  unassignedRoutingScopes,
  providerSetupHint,
  providerValidationSummary,
  handleCreateNewProviderDraft,
  handleSelectProviderProfile,
  handleSetPrimaryProvider,
  handleCloneProviderProfile,
  handleFillUnassignedRouting,
  handleClearProfileRouting,
  handleToggleFallbackProvider,
  handleDeleteProviderProfile,
  handleExportProviderConfigPackage,
  handleImportProviderConfigPackage,
  handleQuickAssignRouting,
  handleRoutingPreferenceChange,
  handleApplyRoutingPreset,
  handleResetRoutingPreferences,
  handleCopyProviderSetupReport,
  handleCopyProviderSetupJson,
  handleCopyProviderConnectionTestPlan,
  handleCopyProviderTroubleshootingPrompt,
  handleConfigSubmit,
  handleTestConnection,
  runLogPresets = [],
  onSaveRunLogPreset,
  isSavingRunLogPreset = false,
  saveConfigPending,
  testConnectionPending,
}: AiProviderConfigPanelProps) {
  const profileCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const routingDiagnostics = buildAiProviderRoutingDiagnostics({
    profiles,
    routingPreferences,
    runs,
  });
  const assignedScopeCountByProfileId = new Map<string, number>();
  for (const profileId of Object.values(routingPreferences)) {
    if (!profileId) continue;
    assignedScopeCountByProfileId.set(
      profileId,
      (assignedScopeCountByProfileId.get(profileId) ?? 0) + 1
    );
  }
  const handleImportFileSelect = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    handleImportJsonChange(await file.text());
    event.currentTarget.value = "";
  };
  const handleApplyPreset = (preset: AiProviderSetupPreset) => {
    setForm(prev => ({
      ...prev,
      ...buildAiProviderPresetFormPatch(preset),
    }));
  };

  useEffect(() => {
    if (!editingProfileId) return;
    profileCardRefs.current[editingProfileId]?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [editingProfileId]);

  return (
    <Card className="glass-card border-0">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold flex items-center gap-2">
          <Sparkles size={18} className="text-sky-500" />
          AI 配置
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 pb-5">
        <AiSectionPanel
          title="Provider 档案"
          description="可维护主用模型与最多 4 个回退模型，本地和云端接口可以混合配置。"
          actions={
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleExportProviderConfigPackage()}
              >
                导出配置
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleExportProviderConfigPackage(true)}
              >
                导出含密钥
              </Button>
              <Dialog
                open={importDialogOpen}
                onOpenChange={handleImportDialogOpenChange}
              >
                <DialogTrigger asChild>
                  <Button type="button" size="sm" variant="outline">
                    导入配置
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-xl">
                  <DialogHeader>
                    <DialogTitle>导入 AI Provider 配置</DialogTitle>
                    <DialogDescription>
                      粘贴 `yurritime-ai-provider-config` JSON
                      包，导入后会覆盖当前 Provider 档案、回退链和能力路由。
                    </DialogDescription>
                  </DialogHeader>
                  <form
                    className="space-y-3"
                    data-testid="ai-provider-import-form"
                    onSubmit={event => {
                      event.preventDefault();
                      void handleImportProviderConfigPackage();
                    }}
                  >
                    <div className="flex flex-wrap gap-2">
                      <Button asChild type="button" size="sm" variant="outline">
                        <label htmlFor="ai-provider-import-file">
                          选择 JSON 文件
                          <input
                            id="ai-provider-import-file"
                            className="sr-only"
                            type="file"
                            accept="application/json,.json"
                            onChange={handleImportFileSelect}
                          />
                        </label>
                      </Button>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="ai-provider-import-mode">导入模式</Label>
                      <Select
                        value={importMode}
                        onValueChange={value =>
                          handleImportModeChange(
                            value as AiProviderConfigImportMode
                          )
                        }
                      >
                        <SelectTrigger id="ai-provider-import-mode">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="replace">替换当前配置</SelectItem>
                          <SelectItem value="merge">合并为新档案</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="ai-provider-import-json">配置 JSON</Label>
                      <Textarea
                        id="ai-provider-import-json"
                        value={importJson}
                        onChange={event =>
                          handleImportJsonChange(event.currentTarget.value)
                        }
                        rows={12}
                        placeholder='{"type":"yurritime-ai-provider-config", ...}'
                      />
                    </div>
                    {importError ? (
                      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
                        {importError}
                      </div>
                    ) : null}
                    {importPreview ? (
                      <AiSectionPanel
                        title="导入前摘要"
                        className="rounded-lg border border-border/50 bg-background/30 p-3 text-xs text-muted-foreground"
                      >
                        <div className="space-y-1">
                          <p>档案数：{importPreview.profileCount}</p>
                          <p>
                            主用档案：{importPreview.activeProfileLabel ?? "无"}
                          </p>
                          <p>回退档案：{importPreview.fallbackCount}</p>
                          <p>
                            路由覆盖：{importPreview.routingAssignedCount}/9
                          </p>
                          <p>含密钥档案：{importPreview.secretProfileCount}</p>
                          <p>
                            Provider：{importPreview.providerLabels.join("、")}
                          </p>
                        </div>
                        {importPreview.secretProfileCount > 0 ? (
                          <p className="mt-2 text-amber-600">
                            提示：当前导入包包含已保存 API
                            Key，导入后会一并写入本地配置。
                          </p>
                        ) : null}
                        {importImpact ? (
                          <div className="mt-3 space-y-1">
                            <p>
                              当前 {importImpact.currentProfileCount}{" "}
                              个档案，导入后 {importImpact.importedProfileCount}{" "}
                              个。
                            </p>
                            <p>
                              新增 {importImpact.addedProfileCount} 个，移除{" "}
                              {importImpact.removedProfileCount} 个，共享{" "}
                              {importImpact.sharedProfileCount} 个。
                            </p>
                            <p>
                              主用档案
                              {importImpact.activeProfileChanged
                                ? "将发生变化"
                                : "保持不变"}
                              ，回退档案变化 {importImpact.fallbackCountDelta}{" "}
                              个，路由覆盖变化{" "}
                              {importImpact.routingAssignedDelta} 个。
                            </p>
                          </div>
                        ) : null}
                      </AiSectionPanel>
                    ) : null}
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => handleImportDialogOpenChange(false)}
                      >
                        取消
                      </Button>
                      <Button type="submit" disabled={!importPreview}>
                        导入
                      </Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleCreateNewProviderDraft}
              >
                <Plus size={14} />
                新建档案
              </Button>
            </>
          }
        >
          <div className="space-y-2">
            {profiles.length ? (
              profiles.map(profile => {
                const isEditingProfile = editingProfileId === profile.id;

                return (
                  <div
                    key={profile.id}
                    ref={node => {
                      profileCardRefs.current[profile.id] = node;
                    }}
                    data-highlighted-profile={
                      isEditingProfile ? "true" : "false"
                    }
                  >
                    <AiSectionPanel
                      title={
                        <span className="inline-flex flex-wrap items-center gap-2">
                          <span>
                            {profile.providerLabel || "未命名 Provider"}
                          </span>
                          <Badge variant="outline">
                            {profile.providerType}
                          </Badge>
                          {profile.isActive ? (
                            <Badge variant="secondary">主用</Badge>
                          ) : null}
                          {profile.isFallback ? (
                            <Badge variant="secondary">回退</Badge>
                          ) : null}
                          {profile.hasApiKey ? (
                            <Badge variant="outline">已保存 Key</Badge>
                          ) : null}
                          {(assignedScopeCountByProfileId.get(profile.id) ??
                            0) > 0 ? (
                            <Badge variant="outline">
                              路由{" "}
                              {assignedScopeCountByProfileId.get(profile.id)}
                            </Badge>
                          ) : null}
                        </span>
                      }
                      description={`${profile.model || "未填写模型"} · ${profile.baseUrl || "未填写 Base URL"}`}
                      meta={`最近测试：${formatIsoPreview(profile.latestTestedAt)} · 最近运行：${formatIsoPreview(profile.latestRunAt)}${
                        profile.latestRunStatus
                          ? ` · 状态 ${profile.latestRunStatus}`
                          : ""
                      }`}
                      actions={
                        <>
                          <Button
                            asChild
                            type="button"
                            size="sm"
                            variant="outline"
                          >
                            <a
                              aria-label={`查看 ${
                                profile.providerLabel ||
                                profile.model ||
                                profile.id
                              } 的相关运行`}
                              href={buildAiRunLogHref({
                                providerType: profile.providerType,
                                searchText: [
                                  profile.providerLabel,
                                  profile.model,
                                ]
                                  .filter(Boolean)
                                  .join(" "),
                              })}
                            >
                              查看相关运行
                            </a>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant={isEditingProfile ? "default" : "outline"}
                            onClick={() => handleSelectProviderProfile(profile)}
                          >
                            编辑
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              void handleCloneProviderProfile(profile.id)
                            }
                          >
                            克隆
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              void handleFillUnassignedRouting(profile.id)
                            }
                          >
                            填补空路由
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              void handleClearProfileRouting(profile.id)
                            }
                          >
                            清空其路由
                          </Button>
                          {!profile.isActive ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                void handleSetPrimaryProvider(profile.id)
                              }
                            >
                              <Star size={14} />
                              设为主用
                            </Button>
                          ) : null}
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              void handleToggleFallbackProvider(profile.id)
                            }
                            disabled={profile.isActive}
                          >
                            {profile.isFallback ? "取消回退" : "加入回退"}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              void handleDeleteProviderProfile(profile.id)
                            }
                            disabled={profiles.length <= 1}
                          >
                            <Trash2 size={14} />
                            删除
                          </Button>
                        </>
                      }
                      className={`rounded-lg border p-3 ${
                        isEditingProfile
                          ? "border-cyan-400 bg-cyan-50/70 dark:border-cyan-700 dark:bg-cyan-950/20"
                          : "border-border/50 bg-background/30"
                      }`}
                    >
                      {profile.latestError ? (
                        <p className="text-[11px] text-amber-600">
                          最近错误：{profile.latestError}
                        </p>
                      ) : null}
                    </AiSectionPanel>
                  </div>
                );
              })
            ) : (
              <div className="rounded-lg border border-dashed border-border/50 px-3 py-4 text-sm text-muted-foreground">
                还没有保存任何 Provider 档案。可以先用预设填入本地 Ollama/LM
                Studio，再保存为第一个档案。
              </div>
            )}
          </div>
        </AiSectionPanel>

        <AiSectionPanel
          title="能力路由"
          description="为不同 AI 能力指定首选 Provider。未指定时继续使用主用档案，再按回退链尝试。"
          meta={
            <>
              当前已分配{" "}
              {AI_PROVIDER_ROUTE_SCOPE_OPTIONS.length -
                unassignedRoutingScopes.length}
              /{AI_PROVIDER_ROUTE_SCOPE_OPTIONS.length} 个能力路由
              {unassignedRoutingScopes.length > 0
                ? `，仍未分配：${unassignedRoutingScopes
                    .slice(0, 3)
                    .map(item => item.label)
                    .join(
                      "、"
                    )}${unassignedRoutingScopes.length > 3 ? " 等" : ""}`
                : "，已完成全部能力分配"}
              。
            </>
          }
        >
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() =>
                void handleApplyRoutingPreset(buildSuggestedRoutingPreferences)
              }
            >
              自动建议
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void handleResetRoutingPreferences()}
            >
              清空路由
            </Button>
            {AI_PROVIDER_ROUTING_PRESETS.map(preset => (
              <Button
                key={preset.key}
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleApplyRoutingPreset(preset.resolve)}
              >
                {preset.label}
              </Button>
            ))}
          </div>
          <div className="mt-2 text-xs text-muted-foreground space-y-1">
            {AI_PROVIDER_ROUTING_PRESETS.map(preset => (
              <p key={`${preset.key}-desc`}>
                {preset.label}：{preset.description}
              </p>
            ))}
          </div>
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            {AI_PROVIDER_ROUTE_SCOPE_OPTIONS.map(({ scope, label }) => (
              <div key={scope} className="space-y-2">
                <Label>{label}</Label>
                <Select
                  value={routingPreferences[scope] ?? "__default__"}
                  onValueChange={value =>
                    void handleRoutingPreferenceChange(scope, value)
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__default__">跟随主用/回退链</SelectItem>
                    {profiles.map(profile => (
                      <SelectItem
                        key={`${scope}-${profile.id}`}
                        value={profile.id}
                      >
                        {profile.providerLabel || profile.model || profile.id}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>
          <div className="mt-4 grid gap-2 md:grid-cols-2">
            {routingDiagnostics.map(item => {
              const suggestionText = buildRoutingSuggestionText({
                suggestionReason: item.suggestionReason,
                suggestedProfileLabel: item.suggestedProfileLabel,
              });
              const presetDraft = buildAiRunLogPresetDraftForRouteScope({
                scope: item.scope,
                label: item.label,
                failedOnly: item.recentFailedCount > 0,
              });
              const matchingPreset = findMatchingAiRunLogPreset(
                runLogPresets,
                presetDraft.state
              );

              return (
                <AiSectionPanel
                  key={`diagnostic-${item.scope}`}
                  title={item.label}
                  description={`当前路由：${item.assignedProfileLabel ?? "跟随主用/回退链"}`}
                  meta={`最近运行 ${item.recentRunCount} 次，失败 ${item.recentFailedCount} 次${
                    item.latestStatus ? `，最新状态 ${item.latestStatus}` : ""
                  } · 最近时间：${formatIsoPreview(item.latestRunAt)}`}
                  actions={
                    <>
                      <Button asChild type="button" size="sm" variant="outline">
                        <a
                          aria-label={`查看${item.label}能力运行`}
                          href={item.runLogHref}
                        >
                          查看该能力运行
                        </a>
                      </Button>
                      {item.recentFailedCount > 0 ? (
                        <Button
                          asChild
                          type="button"
                          size="sm"
                          variant="outline"
                        >
                          <a
                            aria-label={`只看${item.label}失败运行`}
                            href={item.failedRunLogHref}
                          >
                            只看失败
                          </a>
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!onSaveRunLogPreset || isSavingRunLogPreset}
                        aria-label={`${matchingPreset ? "更新" : "保存"}${item.label}日志预设`}
                        onClick={() => {
                          if (!onSaveRunLogPreset) return;
                          void onSaveRunLogPreset({
                            label: matchingPreset?.label ?? presetDraft.label,
                            presetId: matchingPreset?.id ?? null,
                            sourceType:
                              matchingPreset?.sourceType ??
                              presetDraft.sourceType,
                            sourceLabel:
                              matchingPreset?.sourceLabel ??
                              presetDraft.sourceLabel,
                            state: presetDraft.state,
                          });
                        }}
                      >
                        {matchingPreset ? "更新预设" : "保存预设"}
                      </Button>
                    </>
                  }
                  className="rounded-lg border border-border/50 bg-background/30 p-2 text-xs text-muted-foreground"
                >
                  {matchingPreset ? (
                    <div>
                      <Badge variant="secondary">
                        已存预设 ·{" "}
                        {formatAiRunLogPresetSourceLabel(
                          matchingPreset.sourceType,
                          matchingPreset.sourceLabel
                        )}
                      </Badge>
                    </div>
                  ) : null}
                  {suggestionText ? (
                    <div className="space-y-2">
                      <p className="text-amber-600">{suggestionText}</p>
                      {item.suggestedProfileId ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            void handleQuickAssignRouting(
                              item.scope,
                              item.suggestedProfileId!
                            )
                          }
                        >
                          分配到 {item.suggestedProfileLabel}
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </AiSectionPanel>
              );
            })}
          </div>
        </AiSectionPanel>

        <div className="flex flex-wrap gap-2">
          {AI_PROVIDER_SETUP_PRESETS.map(preset => (
            <Button
              key={preset.label}
              size="sm"
              variant="outline"
              onClick={() => handleApplyPreset(preset)}
            >
              {preset.label}
            </Button>
          ))}
        </div>

        <form
          className="space-y-4"
          data-testid="ai-provider-config-form"
          onSubmit={event => {
            event.preventDefault();
            void handleConfigSubmit();
          }}
        >
          <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-background/40 px-4 py-3">
            <Checkbox
              id="ai-provider-enabled"
              checked={form.enabled}
              onCheckedChange={checked =>
                setForm(prev => ({ ...prev, enabled: checked === true }))
              }
            />
            <div>
              <Label
                htmlFor="ai-provider-enabled"
                className="text-sm font-medium"
              >
                启用 AI 功能
                {isNewDraft ? " · 正在编辑新档案" : " · 正在编辑已保存档案"}
              </Label>
              <p className="text-xs text-muted-foreground">
                连接测试可以在未启用前执行，但自然语言预览需要启用后使用。
              </p>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="ai-provider-type">接口协议</Label>
              <Select
                value={form.providerType}
                onValueChange={value =>
                  setForm(prev => ({
                    ...prev,
                    providerType: value as AiProviderType,
                  }))
                }
              >
                <SelectTrigger id="ai-provider-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="openai-responses">
                    OpenAI Responses
                  </SelectItem>
                  <SelectItem value="openai-chat-completions">
                    OpenAI Chat Completions
                  </SelectItem>
                  <SelectItem value="openai-completions">
                    OpenAI Completions
                  </SelectItem>
                  <SelectItem value="openai-compatible-chat">
                    OpenAI Compatible Chat
                  </SelectItem>
                  <SelectItem value="anthropic-messages">
                    Anthropic Messages
                  </SelectItem>
                  <SelectItem value="ollama-chat">Ollama Chat</SelectItem>
                  <SelectItem value="ollama-openai-chat">
                    Ollama OpenAI-Compatible Chat
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ai-provider-label">Provider 标签</Label>
              <Input
                id="ai-provider-label"
                value={form.providerLabel}
                onChange={event =>
                  setForm(prev => ({
                    ...prev,
                    providerLabel: event.target.value,
                  }))
                }
                placeholder="例如：Ollama / OpenAI / LM Studio"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ai-provider-model">模型名</Label>
              <Input
                id="ai-provider-model"
                value={form.model}
                onChange={event =>
                  setForm(prev => ({ ...prev, model: event.target.value }))
                }
                placeholder="例如：gpt-4o-mini / qwen2.5:14b-instruct"
              />
            </div>
          </div>

          <AiSectionPanel
            title={`${providerSetupHint.label} 配置提示`}
            className="rounded-xl border border-border/60 bg-background/40 p-4 text-xs text-muted-foreground"
            actions={
              <>
                <Badge variant="outline">
                  API Key：
                  {providerSetupHint.apiKeyRequirement === "required"
                    ? "必填"
                    : providerSetupHint.apiKeyRequirement === "not-needed"
                      ? "通常不需要"
                      : "按网关要求"}
                </Badge>
                <Badge variant="outline">
                  {providerSetupHint.networkScopeLabel}
                </Badge>
                <Badge
                  variant={
                    providerSetupHint.validationStatus === "ready"
                      ? "outline"
                      : "secondary"
                  }
                >
                  校验：{providerValidationSummary.ok} 通过 /{" "}
                  {providerValidationSummary.warning} 提醒 /{" "}
                  {providerValidationSummary.action} 需处理
                </Badge>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleCopyProviderSetupReport()}
                >
                  <Copy size={14} />
                  复制诊断
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleCopyProviderSetupJson()}
                >
                  <Copy size={14} />
                  复制 JSON
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleCopyProviderConnectionTestPlan()}
                >
                  <Copy size={14} />
                  复制测试计划
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => void handleCopyProviderTroubleshootingPrompt()}
                >
                  <Copy size={14} />
                  复制排查提示
                </Button>
              </>
            }
          >
            {providerSetupHint.endpointPreview ? (
              <p className="mt-2 break-all">
                实际请求端点预览：{providerSetupHint.endpointPreview}
              </p>
            ) : null}
            <p className="mt-2">{providerSetupHint.privacyNote}</p>
            <p className="mt-2">
              适用：{providerSetupHint.strengths.join("；")}
            </p>
            <p className="mt-1">
              模型示例：{providerSetupHint.modelExamples.join(" / ")}
            </p>
            <p className="mt-1">
              注意：{providerSetupHint.cautions.join("；")}
            </p>
            <div className="mt-3 grid gap-2 md:grid-cols-2">
              {providerSetupHint.setupChecklist.map(item => (
                <div
                  key={item.key}
                  className="rounded-lg border border-border/50 bg-background/30 p-2"
                >
                  <p className="font-medium text-foreground">{item.label}</p>
                  <p className="mt-1">{item.detail}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 grid gap-2 md:grid-cols-2">
              {providerSetupHint.validationChecks.map(check => (
                <div
                  key={check.key}
                  className="rounded-lg border border-border/50 bg-background/40 p-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-foreground">
                      {check.label}
                    </span>
                    <Badge
                      variant={check.status === "ok" ? "outline" : "secondary"}
                    >
                      {check.status === "ok"
                        ? "通过"
                        : check.status === "warning"
                          ? "提醒"
                          : "需处理"}
                    </Badge>
                  </div>
                  <p className="mt-1">{check.detail}</p>
                </div>
              ))}
            </div>
          </AiSectionPanel>

          <div className="grid gap-4 lg:grid-cols-[1fr_220px]">
            <div className="space-y-2">
              <Label htmlFor="ai-provider-base-url">Base URL</Label>
              <Input
                id="ai-provider-base-url"
                value={form.baseUrl}
                onChange={event =>
                  setForm(prev => ({ ...prev, baseUrl: event.target.value }))
                }
                placeholder="例如：http://127.0.0.1:11434/v1"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ai-provider-temperature">温度</Label>
              <Input
                id="ai-provider-temperature"
                value={form.temperature}
                onChange={event =>
                  setForm(prev => ({
                    ...prev,
                    temperature: event.target.value,
                  }))
                }
                placeholder="0.2"
              />
            </div>
          </div>

          {form.providerType === "anthropic-messages" ? (
            <div className="space-y-2">
              <Label htmlFor="ai-provider-anthropic-version">
                Anthropic Version
              </Label>
              <Input
                id="ai-provider-anthropic-version"
                value={form.anthropicVersion}
                onChange={event =>
                  setForm(prev => ({
                    ...prev,
                    anthropicVersion: event.target.value,
                  }))
                }
                placeholder="2023-06-01"
              />
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="ai-provider-api-key">API Key</Label>
            <Input
              id="ai-provider-api-key"
              type="password"
              value={form.apiKey}
              onChange={event =>
                setForm(prev => ({ ...prev, apiKey: event.target.value }))
              }
              placeholder={
                profiles.some(profile => profile.hasApiKey)
                  ? "已保存，留空则保持不变"
                  : "本地模型通常可以留空"
              }
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="ai-provider-extra-headers">
              额外 Headers JSON（可选）
            </Label>
            <Textarea
              id="ai-provider-extra-headers"
              value={form.extraHeadersJson}
              onChange={event =>
                setForm(prev => ({
                  ...prev,
                  extraHeadersJson: event.target.value,
                }))
              }
              rows={3}
              placeholder='例如：{"HTTP-Referer":"http://localhost:18899","X-Title":"YurriTime"}'
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="ai-provider-system-prompt">附加系统提示词</Label>
            <Textarea
              id="ai-provider-system-prompt"
              value={form.systemPrompt}
              onChange={event =>
                setForm(prev => ({ ...prev, systemPrompt: event.target.value }))
              }
              rows={4}
              placeholder="例如：优先生成中文总结；对不确定字段宁可退化为 custom record。"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={saveConfigPending}>
              <Save />
              {saveConfigPending ? "保存中..." : "保存配置"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleTestConnection()}
              disabled={testConnectionPending}
            >
              <TestTube2 />
              {testConnectionPending ? "测试中..." : "连接测试"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
