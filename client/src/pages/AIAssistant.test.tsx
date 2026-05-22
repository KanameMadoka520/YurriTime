import * as React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { AI_PLAYBOOK_FAVORITES_KEY } from "@/lib/aiPlaybookFavorites";
import { AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_KEY } from "@/lib/aiRecommendationFeedbacks";
import { AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY } from "@/lib/aiRecommendationDismissals";
import { LEARNING_OBSERVABILITY_LOCAL_STATE_KEY } from "@/lib/learningObservabilityRouteState";
import {
  AI_RUN_LOG_PRESETS_KEY,
  serializeAiRunLogPresets,
} from "@/lib/aiRunLogPresets";
import {
  AI_ASSISTANT_DRAFTS_KEY,
  getDefaultAiWorkspaceAssets,
} from "@/lib/aiWorkspace";
import { serializeNotificationCenterState } from "@/lib/notificationCenter";
import AIAssistant from "./AIAssistant";

const mocks = vi.hoisted(() => {
  const aiAutomationPanel = vi.fn((props: any) => (
    <div data-testid="ai-automation-panel">
      <div id="ai-automation-operations">operations</div>
      <div id="ai-automation-rules">rules</div>
      <div id="ai-automation-evaluations">evaluations</div>
      <div id="ai-automation-jobs">jobs</div>
      <div data-route-seed={JSON.stringify(props.routeSeed ?? null)} />
    </div>
  ));
  const aiProviderConfigPanel = vi.fn((props: any) => (
    <div
      data-testid="provider-config-panel"
      data-editing-profile-id={props.editingProfileId ?? ""}
      data-is-new-draft={props.isNewDraft ? "true" : "false"}
    >
      <button type="button" onClick={() => void props.handleTestConnection?.()}>
        trigger-provider-test-connection
      </button>
      <button
        type="button"
        onClick={() => props.handleCreateNewProviderDraft?.()}
      >
        trigger-create-provider-draft
      </button>
      <button
        type="button"
        onClick={() =>
          props.setForm?.((prev: any) => ({
            ...prev,
            enabled: true,
            providerType: "openai-compatible-chat",
            providerLabel: "Fresh Provider",
            baseUrl: "https://api.example.test/v1",
            model: "gpt-4o-mini",
            anthropicVersion: "2023-06-01",
            extraHeadersJson: "",
            systemPrompt: "",
            temperature: "0.2",
          }))
        }
      >
        apply-valid-provider-form
      </button>
      <button type="button" onClick={() => void props.handleConfigSubmit?.()}>
        trigger-provider-config-submit
      </button>
      <button
        type="button"
        onClick={() => void props.handleCloneProviderProfile?.("profile-1")}
      >
        trigger-clone-provider-profile
      </button>
      <button
        type="button"
        onClick={() => void props.handleSetPrimaryProvider?.("profile-2")}
      >
        trigger-set-primary-provider
      </button>
      <button
        type="button"
        onClick={() =>
          props.handleImportJsonChange?.(
            JSON.stringify({
              type: "yurritime-ai-provider-config",
              version: 1,
              exportedAt: "2026-05-10T12:00:00.000Z",
              activeProfileId: "profile_imported_1",
              fallbackProfileIds: [],
              routingPreferences: {},
              profiles: [
                {
                  id: "profile_imported_1",
                  enabled: true,
                  providerType: "openai-compatible-chat",
                  providerLabel: "Imported Provider",
                  baseUrl: "https://api.imported.test/v1",
                  model: "gpt-4.1-mini",
                  apiKey: "",
                  anthropicVersion: "2023-06-01",
                  extraHeadersJson: "",
                  systemPrompt: "",
                  temperature: 0.2,
                },
              ],
            })
          )
        }
      >
        apply-import-provider-config-json
      </button>
      <button
        type="button"
        onClick={() => void props.handleImportProviderConfigPackage?.()}
      >
        trigger-import-provider-config
      </button>
      provider-config-panel
    </div>
  ));

  const createMutation = () => ({
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    isPending: false,
  });

  const createMutationWithAsyncSpy = (
    mutateAsyncSpy: ReturnType<typeof vi.fn>,
    options?: {
      onSuccess?: (...args: any[]) => void | Promise<void>;
      onError?: (...args: any[]) => void | Promise<void>;
    }
  ) => ({
    mutate: vi.fn(),
    mutateAsync: vi.fn(async (...args: unknown[]) => {
      try {
        const result = await mutateAsyncSpy(...args);
        await options?.onSuccess?.(result, ...args);
        return result;
      } catch (error) {
        await options?.onError?.(error, ...args);
        throw error;
      }
    }),
    isPending: false,
  });

  const createQuery = (data: unknown = undefined) => ({
    data,
    isSuccess: false,
    isPending: false,
    isFetching: false,
    refetch: vi.fn(async () => ({ data })),
  });

  return {
    aiAutomationPanel,
    aiProviderConfigPanel,
    setLocation: vi.fn(),
    scrollIntoView: vi.fn(),
    scrolledElementIds: [] as string[],
    createMutation,
    createMutationWithAsyncSpy,
    createQuery,
    runs: [] as unknown[],
    learningCenterState: null as unknown,
    files: [] as unknown[],
    customRecords: [] as unknown[],
    aiConfigData: null as unknown,
    notificationStateRaw: null as string | null,
    settingsValuesByKey: {} as Record<string, string | null | undefined>,
    settingsSuccessByKey: {} as Record<string, boolean | undefined>,
    settingsGetSetData: vi.fn(),
    settingsSetMutate: vi.fn(),
    streamAiText: vi.fn(),
    previewInboxMutateAsync: vi.fn(),
    previewFileRecordsMutateAsync: vi.fn(),
    runFileWorkflowMutateAsync: vi.fn(),
    generatePlanMutateAsync: vi.fn(),
    runWorkflowMutateAsync: vi.fn(),
    updatePreviewRunMutateAsync: vi.fn(),
    confirmRunMutateAsync: vi.fn(),
    confirmRunsBatchMutateAsync: vi.fn(),
    saveConfigMutateAsync: vi.fn(),
    importConfigPackageMutateAsync: vi.fn(),
    testConnectionMutateAsync: vi.fn(),
    approveLearningPlanDraftMutateAsync: vi.fn(),
    activateLearningPlanDraftMutateAsync: vi.fn(),
    resolveLearningGovernanceActionMutateAsync: vi.fn(),
    applyLearningAutomationRecommendationMutateAsync: vi.fn(),
    runAutomationRuleNowMutateAsync: vi.fn(),
    saveRunAsRecordMutateAsync: vi.fn(),
    batchSaveRunsAsRecordsMutateAsync: vi.fn(),
    fileUploadMutateAsync: vi.fn(),
    customRecordAddMutateAsync: vi.fn(),
    toast: {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
    },
  };
});

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ loading: false }),
}));

vi.mock("wouter", () => ({
  useLocation: () => ["/ai", mocks.setLocation] as const,
  useSearch: () => window.location.search,
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("framer-motion", () => ({
  motion: {
    div: ({
      children,
      ...props
    }: React.HTMLAttributes<HTMLDivElement> & {
      children: React.ReactNode;
    }) => <div {...props}>{children}</div>,
  },
}));

vi.mock("sonner", () => ({
  toast: mocks.toast,
}));

vi.mock("@/components/DeferredSection", () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/ai/AiAutomationPanel", () => ({
  AiAutomationPanel: (props: any) => mocks.aiAutomationPanel(props),
}));

vi.mock("@/components/ai/AiProviderConfigPanel", () => ({
  AiProviderConfigPanel: (props: any) => mocks.aiProviderConfigPanel(props),
}));

vi.mock("@/components/ai/AiPreviewCard", () => ({
  AiPreviewCard: (props: {
    run?: any;
    onSaveRun?: (runId: string, fallbackTitle: string) => void;
    onSaveArtifact?: (run: any, title: string, content: string) => void;
    onUpdatePreview?: (input: { runId: string; preview: Record<string, unknown> }) => void;
    onConfirmRun?: (input: {
      runId: string;
      selectedOperationIndexes: number[];
    }) => void;
    onConfirmAndOpenNext?: (input: {
      runId: string;
      selectedOperationIndexes: number[];
    }) => void;
  }) => (
    <div>
      {props.run ? (
        <>
          <button
            type="button"
            onClick={() =>
              props.onConfirmRun?.({
                runId: props.run.id,
                selectedOperationIndexes: [0],
              })
            }
          >
            confirm-preview-run
          </button>
          <button
            type="button"
            onClick={() =>
              props.onConfirmAndOpenNext?.({
                runId: props.run.id,
                selectedOperationIndexes: [0],
              })
            }
          >
            confirm-preview-and-open-next
          </button>
          <button
            type="button"
            onClick={() =>
              props.onUpdatePreview?.({
                runId: props.run.id,
                preview: { title: "updated" },
              })
            }
          >
            update-preview-run
          </button>
          <button
            type="button"
            onClick={() => props.onSaveRun?.(props.run.id, "AI 草稿存档")}
          >
            save-preview-run
          </button>
          <button
            type="button"
            onClick={() =>
              props.onSaveArtifact?.(props.run, "步骤草稿", "整理步骤内容")
            }
          >
            save-preview-artifact
          </button>
        </>
      ) : null}
      preview-card
    </div>
  ),
}));

vi.mock("@/components/ai/AiRunLogPanel", () => ({
  AiRunLogPanel: (props: {
    activeRunId?: string | null;
    initialFilters?: {
      searchText?: string;
      feature?: string;
      status?: string;
      providerType?: string;
      routeScope?: string;
      scope?: string;
    };
    onCleanupStaleRunLogPresets?: () => void;
    onMergeDuplicateRunLogPresets?: () => void;
    onSaveArtifactFile?: (run: any, title: string, content: string) => void;
  }) => (
    <div
      id="ai-run-log"
      data-active-run-id={props.activeRunId ?? ""}
      data-run-log-search={props.initialFilters?.searchText ?? ""}
      data-run-log-feature={props.initialFilters?.feature ?? ""}
      data-run-log-status={props.initialFilters?.status ?? ""}
      data-run-log-provider-type={props.initialFilters?.providerType ?? ""}
      data-run-log-route-scope={props.initialFilters?.routeScope ?? ""}
      data-run-log-scope={props.initialFilters?.scope ?? ""}
    >
      <button
        type="button"
        onClick={() => props.onCleanupStaleRunLogPresets?.()}
      >
        cleanup-stale-run-log-presets
      </button>
      <button
        type="button"
        onClick={() => props.onMergeDuplicateRunLogPresets?.()}
      >
        merge-duplicate-run-log-presets
      </button>
      <button
        type="button"
        onClick={() =>
          props.onSaveArtifactFile?.(
            {
              id: "run_log_artifact_1",
              feature: "workflow",
              inputText: "week:整理工作流",
              provider: {
                providerType: "openai-responses",
                providerLabel: "OpenAI",
                baseUrl: "https://api.openai.com/v1",
                model: "gpt-4o-mini",
              },
            },
            "步骤草稿",
            "整理步骤内容"
          )
        }
      >
        save-run-log-artifact-file
      </button>
      run-log
    </div>
  ),
}));

vi.mock("@/components/ai/AiMemoryFilePanels", () => ({
  AiMemoryFilePanels: (props: {
    memoryQuestion?: string;
    selectedFileId?: string | null;
    filePrompt?: string | null;
    fileQuestion?: string | null;
    latestMemoryRun?: { id: string } | null;
    onSaveStructuredRecord?: (run: { id: string }) => void;
    onAskMemory?: () => void;
    onAnalyzeFile?: () => void;
    onPreviewFileRecords?: () => void;
    onRunFileWorkflow?: () => void;
    onAskFileQuestion?: () => void;
  }) => (
    <div
      id="ai-memory-file"
      data-memory-question={props.memoryQuestion ?? ""}
      data-selected-file-id={props.selectedFileId ?? ""}
      data-file-prompt={props.filePrompt ?? ""}
      data-file-question={props.fileQuestion ?? ""}
    >
      {props.latestMemoryRun ? (
        <button
          type="button"
          onClick={() => props.onSaveStructuredRecord?.(props.latestMemoryRun!)}
        >
          save-structured-memory-run
        </button>
      ) : null}
      <button type="button" onClick={() => props.onAskMemory?.()}>
        ask-memory-question
      </button>
      <button type="button" onClick={() => props.onAnalyzeFile?.()}>
        analyze-file
      </button>
      <button type="button" onClick={() => props.onPreviewFileRecords?.()}>
        preview-file-records
      </button>
      <button type="button" onClick={() => props.onRunFileWorkflow?.()}>
        run-file-workflow
      </button>
      <button type="button" onClick={() => props.onAskFileQuestion?.()}>
        ask-file-question
      </button>
      memory-file
    </div>
  ),
}));

vi.mock("@/components/ai/AiAlertsWorkflowPanels", () => ({
  AiAlertsWorkflowPanels: (props: {
    onGenerateAlerts?: () => void;
    onRunWorkflow?: () => void;
    workflowObjective?: string;
  }) => (
    <div data-workflow-objective={props.workflowObjective ?? ""}>
      <button type="button" onClick={() => props.onGenerateAlerts?.()}>
        generate-alerts
      </button>
      <button type="button" onClick={() => props.onRunWorkflow?.()}>
        run-agent-workflow
      </button>
      alerts-workflow
    </div>
  ),
}));

vi.mock("@/components/ai/AiReviewPlanningPanels", () => ({
  AiReviewPlanningPanels: (props: {
    onGenerateReview?: () => void;
    onGeneratePlan?: () => void;
    planGoal?: string;
  }) => (
    <div data-plan-goal={props.planGoal ?? ""}>
      <button type="button" onClick={() => props.onGenerateReview?.()}>
        generate-review-draft
      </button>
      <button type="button" onClick={() => props.onGeneratePlan?.()}>
        generate-plan-draft
      </button>
      review-planning
    </div>
  ),
}));

vi.mock("@/components/ai/AiLearningPlanCenter", () => ({
  AiLearningPlanCenter: (props: {
    routeSeed?: unknown;
    onClearRouteSeed?: () => void;
  }) => (
    <div data-testid="learning-plan-center">
      <div data-route-seed={JSON.stringify(props.routeSeed ?? null)} />
      <button type="button" onClick={() => props.onClearRouteSeed?.()}>
        clear-learning-route-seed
      </button>
      learning-plan-center
    </div>
  ),
}));

vi.mock("@/components/ai/AiWorkspacePanel", () => ({
  AiWorkspacePanel: (props: {
    onApplyMemoryCard?: (card: {
      title: string;
      summary: string;
      content: string;
    }) => void;
    onReviewMemoryCard?: (card: {
      id?: string;
      title: string;
      summary: string;
      content: string;
      lastReviewedAt?: string | null;
    }) => void;
    onApplyMemoryToPlanning?: (card: {
      id: string;
      title: string;
      summary: string;
    }) => void;
    onApplyMemoryToWorkflow?: (card: {
      id: string;
      title: string;
      summary: string;
      tags?: string[];
    }) => void;
    onCreateMemoryAutomationRule?: (input: {
      cardId: string;
      rule: { id: string; label: string };
    }) => void;
    onImportWorkspaceAssets?: (input: {
      assets: ReturnType<typeof getDefaultAiWorkspaceAssets>;
      selectedKinds: string[];
      mode: "merge" | "replace";
      fileName?: string;
      source?: "workspace-bundle" | "workspace-assets" | "data-safety-export";
    }) => void;
    onSaveWorkspaceImportProfile?: (input: {
      title: string;
      selectedKinds: string[];
      mode: "merge" | "replace";
      profileId?: string;
    }) => void;
  }) => (
    <div>
      <button
        type="button"
        onClick={() =>
          props.onApplyMemoryCard?.({
            title: "睡眠恢复",
            summary: "先稳定作息，再推进本周计划。",
            content: "记忆内容",
          })
        }
      >
        apply-memory-card
      </button>
      <button
        type="button"
        onClick={() =>
          props.onReviewMemoryCard?.({
            id: "memory_card_1",
            title: "睡眠恢复",
            summary: "先稳定作息，再推进本周计划。",
            content: "记忆内容",
            lastReviewedAt: "2026-05-01T08:00:00.000Z",
          })
        }
      >
        review-memory-card
      </button>
      <button
        type="button"
        onClick={() =>
          props.onApplyMemoryToPlanning?.({
            id: "memory_card_1",
            title: "睡眠恢复",
            summary: "先稳定作息，再推进本周计划。",
          })
        }
      >
        apply-memory-to-planning
      </button>
      <button
        type="button"
        onClick={() =>
          props.onApplyMemoryToWorkflow?.({
            id: "memory_card_1",
            title: "睡眠恢复",
            summary: "先稳定作息，再推进本周计划。",
            tags: ["workflow"],
          })
        }
      >
        apply-memory-to-workflow
      </button>
      <button
        type="button"
        onClick={() =>
          props.onCreateMemoryAutomationRule?.({
            cardId: "memory_card_1",
            rule: {
              id: "memory_rule_1",
              label: "记忆卡片自动化规则",
            },
          })
        }
      >
        create-memory-automation-rule
      </button>
      <button
        type="button"
        onClick={() =>
          props.onImportWorkspaceAssets?.({
            assets: {
              ...getDefaultAiWorkspaceAssets(),
              runRecipes: [
                {
                  id: "run_recipe_1",
                  title: "每周复盘配方",
                  feature: "workflow",
                  inputText: "week:整理工作流",
                  createdAt: "2026-04-15T08:00:00.000Z",
                },
              ],
            },
            selectedKinds: ["runRecipes"],
            mode: "merge",
            fileName: "workspace-import.json",
            source: "workspace-assets",
          })
        }
      >
        import-workspace-assets
      </button>
      <button
        type="button"
        onClick={() =>
          props.onSaveWorkspaceImportProfile?.({
            title: "运行配方方案",
            selectedKinds: ["runRecipes"],
            mode: "merge",
          })
        }
      >
        save-workspace-import-profile
      </button>
      workspace-panel
    </div>
  ),
}));

vi.mock("@/components/ai/AiWorkbenchPanel", () => ({
  AiWorkbenchPanel: () => <div>workbench-panel</div>,
}));

vi.mock("@/components/ai/AiApprovalInboxPanel", () => ({
  AiApprovalInboxPanel: (props: {
    activeRunId?: string | null;
    onSaveRunsAsRecords?: (runIds: string[]) => Promise<unknown>;
    onConfirmRuns?: (runIds: string[]) => Promise<unknown>;
    onApproveLearningDraft?: (draftId: string) => Promise<unknown>;
    onActivateLearningDraft?: (draftId: string) => Promise<unknown>;
    onResolveLearningGovernanceAction?: (
      actionId: string,
      outcome: "approved" | "rejected"
    ) => Promise<unknown>;
    onApplyLearningAutomationRecommendation?: (
      recommendationId: string
    ) => Promise<unknown>;
  }) => (
    <div
      data-testid="approval-inbox"
      data-active-run-id={props.activeRunId ?? ""}
    >
      <button
        type="button"
        onClick={() =>
          void props.onSaveRunsAsRecords?.(["run_preview_1", "run_job_1"])
        }
      >
        save-batch-runs-as-records
      </button>
      <button
        type="button"
        onClick={() => void props.onConfirmRuns?.(["run_preview_1"])}
      >
        confirm-batch-runs
      </button>
      <button
        type="button"
        onClick={() => void props.onApproveLearningDraft?.("draft_approve_1")}
      >
        approve-learning-draft
      </button>
      <button
        type="button"
        onClick={() => void props.onActivateLearningDraft?.("draft_activate_1")}
      >
        activate-learning-draft
      </button>
      <button
        type="button"
        onClick={() =>
          void props.onResolveLearningGovernanceAction?.(
            "gov_resolve_1",
            "approved"
          )
        }
      >
        resolve-learning-governance
      </button>
      <button
        type="button"
        onClick={() =>
          void props.onApplyLearningAutomationRecommendation?.("rec_apply_1")
        }
      >
        apply-learning-automation
      </button>
      approval-inbox
    </div>
  ),
}));

vi.mock("@/lib/aiStream", () => ({
  streamAiText: (...args: Parameters<typeof mocks.streamAiText>) =>
    mocks.streamAiText(...args),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      contest: { list: { invalidate: vi.fn() } },
      problem: { list: { invalidate: vi.fn() } },
      customRecord: { list: { invalidate: vi.fn() } },
      pomodoro: { list: { invalidate: vi.fn() } },
      sleep: { list: { invalidate: vi.fn() } },
      schedule: { list: { invalidate: vi.fn() } },
      dailyGoal: { list: { invalidate: vi.fn() } },
      ai: {
        listRuns: { invalidate: vi.fn() },
        getConfig: { invalidate: vi.fn() },
        getLearningCenter: { invalidate: vi.fn() },
      },
      automation: {
        listRules: { invalidate: vi.fn() },
        listJobs: { invalidate: vi.fn() },
        listEvaluations: { invalidate: vi.fn() },
        getDiagnostics: { invalidate: vi.fn() },
      },
      settings: {
        get: {
          setData: mocks.settingsGetSetData,
        },
      },
      file: {
        list: { invalidate: vi.fn() },
      },
    }),
    ai: {
      getConfig: { useQuery: () => mocks.createQuery(mocks.aiConfigData) },
      getLearningCenter: {
        useQuery: () => mocks.createQuery(mocks.learningCenterState),
      },
      listRuns: {
        useQuery: () => mocks.createQuery(mocks.runs),
      },
      setConfig: {
        useMutation: (
          options?: Parameters<typeof mocks.createMutationWithAsyncSpy>[1]
        ) =>
          mocks.createMutationWithAsyncSpy(
            mocks.saveConfigMutateAsync,
            options
          ),
      },
      testConnection: {
        useMutation: (
          options?: Parameters<typeof mocks.createMutationWithAsyncSpy>[1]
        ) =>
          mocks.createMutationWithAsyncSpy(
            mocks.testConnectionMutateAsync,
            options
          ),
      },
      exportConfigPackage: { useMutation: () => mocks.createMutation() },
      importConfigPackage: {
        useMutation: (
          options?: Parameters<typeof mocks.createMutationWithAsyncSpy>[1]
        ) =>
          mocks.createMutationWithAsyncSpy(
            mocks.importConfigPackageMutateAsync,
            options
          ),
      },
      previewInbox: {
        useMutation: (
          options?: Parameters<typeof mocks.createMutationWithAsyncSpy>[1]
        ) =>
          mocks.createMutationWithAsyncSpy(
            mocks.previewInboxMutateAsync,
            options
          ),
      },
      previewFileRecords: {
        useMutation: (
          options?: Parameters<typeof mocks.createMutationWithAsyncSpy>[1]
        ) =>
          mocks.createMutationWithAsyncSpy(
            mocks.previewFileRecordsMutateAsync,
            options
          ),
      },
      runFileWorkflow: {
        useMutation: (
          options?: Parameters<typeof mocks.createMutationWithAsyncSpy>[1]
        ) =>
          mocks.createMutationWithAsyncSpy(
            mocks.runFileWorkflowMutateAsync,
            options
          ),
      },
      generatePlan: {
        useMutation: (
          options?: Parameters<typeof mocks.createMutationWithAsyncSpy>[1]
        ) =>
          mocks.createMutationWithAsyncSpy(
            mocks.generatePlanMutateAsync,
            options
          ),
      },
      runWorkflow: {
        useMutation: (
          options?: Parameters<typeof mocks.createMutationWithAsyncSpy>[1]
        ) =>
          mocks.createMutationWithAsyncSpy(
            mocks.runWorkflowMutateAsync,
            options
          ),
      },
      updatePreviewRun: {
        useMutation: (
          options?: Parameters<typeof mocks.createMutationWithAsyncSpy>[1]
        ) =>
          mocks.createMutationWithAsyncSpy(
            mocks.updatePreviewRunMutateAsync,
            options
          ),
      },
      approveLearningPlanDraft: {
        useMutation: (
          options?: Parameters<typeof mocks.createMutationWithAsyncSpy>[1]
        ) =>
          mocks.createMutationWithAsyncSpy(
            mocks.approveLearningPlanDraftMutateAsync,
            options
          ),
      },
      activateLearningPlanDraft: {
        useMutation: (
          options?: Parameters<typeof mocks.createMutationWithAsyncSpy>[1]
        ) =>
          mocks.createMutationWithAsyncSpy(
            mocks.activateLearningPlanDraftMutateAsync,
            options
          ),
      },
      resolveLearningGovernanceAction: {
        useMutation: (
          options?: Parameters<typeof mocks.createMutationWithAsyncSpy>[1]
        ) =>
          mocks.createMutationWithAsyncSpy(
            mocks.resolveLearningGovernanceActionMutateAsync,
            options
          ),
      },
      applyLearningAutomationRecommendation: {
        useMutation: (
          options?: Parameters<typeof mocks.createMutationWithAsyncSpy>[1]
        ) =>
          mocks.createMutationWithAsyncSpy(
            mocks.applyLearningAutomationRecommendationMutateAsync,
            options
          ),
      },
      undoLearningAutomationRecommendation: {
        useMutation: () => mocks.createMutation(),
      },
      saveRunAsRecord: {
        useMutation: (
          options?: Parameters<typeof mocks.createMutationWithAsyncSpy>[1]
        ) =>
          mocks.createMutationWithAsyncSpy(
            mocks.saveRunAsRecordMutateAsync,
            options
          ),
      },
      saveRunsAsRecordsBatch: {
        useMutation: (
          options?: Parameters<typeof mocks.createMutationWithAsyncSpy>[1]
        ) =>
          mocks.createMutationWithAsyncSpy(
            mocks.batchSaveRunsAsRecordsMutateAsync,
            options
          ),
      },
      confirmRun: {
        useMutation: (
          options?: Parameters<typeof mocks.createMutationWithAsyncSpy>[1]
        ) =>
          mocks.createMutationWithAsyncSpy(
            mocks.confirmRunMutateAsync,
            options
          ),
      },
      confirmRunsBatch: {
        useMutation: (
          options?: Parameters<typeof mocks.createMutationWithAsyncSpy>[1]
        ) =>
          mocks.createMutationWithAsyncSpy(
            mocks.confirmRunsBatchMutateAsync,
            options
          ),
      },
      updatePreviewRun: { useMutation: () => mocks.createMutation() },
      undoRun: { useMutation: () => mocks.createMutation() },
    },
    automation: {
      listRules: { useQuery: () => mocks.createQuery([]) },
      listJobs: { useQuery: () => mocks.createQuery([]) },
      getDiagnostics: { useQuery: () => mocks.createQuery(null) },
      listEvaluations: { useQuery: () => mocks.createQuery([]) },
      saveRules: { useMutation: () => mocks.createMutation() },
      runRuleNow: {
        useMutation: (
          options?: Parameters<typeof mocks.createMutationWithAsyncSpy>[1]
        ) =>
          mocks.createMutationWithAsyncSpy(
            mocks.runAutomationRuleNowMutateAsync,
            options
          ),
      },
      tickNow: { useMutation: () => mocks.createMutation() },
    },
    settings: {
      get: {
        useQuery: (input?: { key?: string }) => {
          const key = input?.key ?? "";
          const data =
            key in mocks.settingsValuesByKey
              ? mocks.settingsValuesByKey[key]
              : key === "notification-center-state-v1"
                ? mocks.notificationStateRaw
                : null;
          return {
            ...mocks.createQuery(data),
            isSuccess: mocks.settingsSuccessByKey[key] ?? true,
          };
        },
      },
      set: {
        useMutation: () => ({
          ...mocks.createMutation(),
          mutate: mocks.settingsSetMutate,
        }),
      },
    },
    file: {
      list: { useQuery: () => mocks.createQuery(mocks.files) },
      upload: {
        useMutation: (
          options?: Parameters<typeof mocks.createMutationWithAsyncSpy>[1]
        ) =>
          mocks.createMutationWithAsyncSpy(mocks.fileUploadMutateAsync, options),
      },
    },
    customRecord: {
      list: {
        useQuery: () => mocks.createQuery(mocks.customRecords),
      },
      add: {
        useMutation: (
          options?: Parameters<typeof mocks.createMutationWithAsyncSpy>[1]
        ) =>
          mocks.createMutationWithAsyncSpy(
            mocks.customRecordAddMutateAsync,
            options
          ),
      },
    },
  },
}));

const ROUTE_AUTO_RUN_SETTLE_MS = 500;

async function advancePastRouteAutoRunDelay() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ROUTE_AUTO_RUN_SETTLE_MS);
  });
}

describe("AIAssistant route hydration", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/ai");
    window.localStorage.clear();
    mocks.aiAutomationPanel.mockClear();
    mocks.aiProviderConfigPanel.mockClear();
    mocks.setLocation.mockClear();
    mocks.scrollIntoView.mockReset();
    mocks.scrolledElementIds = [];
    mocks.aiConfigData = {
      config: {
        enabled: true,
        providerType: "openai-compatible-chat",
        providerLabel: "OpenAI Compatible",
        baseUrl: "https://api.example.test/v1",
        model: "gpt-4o-mini",
        anthropicVersion: "2023-06-01",
        extraHeadersJson: "",
        systemPrompt: "",
        temperature: 0.2,
      },
      profiles: [],
      fallbackProfileIds: [],
      routingPreferences: {},
    };
    mocks.learningCenterState = null;
    mocks.settingsGetSetData.mockReset();
    mocks.settingsSetMutate.mockReset();
    mocks.streamAiText.mockReset();
    mocks.files = [];
    mocks.settingsValuesByKey = {};
    mocks.settingsSuccessByKey = {};
    mocks.previewInboxMutateAsync.mockReset();
    mocks.previewFileRecordsMutateAsync.mockReset();
    mocks.runFileWorkflowMutateAsync.mockReset();
    mocks.generatePlanMutateAsync.mockReset();
    mocks.runWorkflowMutateAsync.mockReset();
    mocks.updatePreviewRunMutateAsync.mockReset();
    mocks.confirmRunMutateAsync.mockReset();
    mocks.confirmRunsBatchMutateAsync.mockReset();
    mocks.saveConfigMutateAsync.mockReset();
    mocks.importConfigPackageMutateAsync.mockReset();
    mocks.testConnectionMutateAsync.mockReset();
    mocks.approveLearningPlanDraftMutateAsync.mockReset();
    mocks.activateLearningPlanDraftMutateAsync.mockReset();
    mocks.resolveLearningGovernanceActionMutateAsync.mockReset();
    mocks.applyLearningAutomationRecommendationMutateAsync.mockReset();
    mocks.runAutomationRuleNowMutateAsync.mockReset();
    mocks.streamAiText.mockImplementation(
      async (
        _input: unknown,
        callbacks?: {
          onDone?: (payload: { runId: string; summary: string }) => void;
        }
      ) => {
        callbacks?.onDone?.({
          runId: "run_file_analysis_1",
          summary: "done",
        });
      }
    );
    mocks.previewInboxMutateAsync.mockResolvedValue({
      id: "run_inbox_preview_1",
    });
    mocks.previewFileRecordsMutateAsync.mockResolvedValue({
      id: "run_file_records_1",
    });
    mocks.runFileWorkflowMutateAsync.mockResolvedValue({
      id: "run_file_workflow_1",
    });
    mocks.generatePlanMutateAsync.mockResolvedValue({
      id: "run_planning_1",
    });
    mocks.runWorkflowMutateAsync.mockResolvedValue({
      id: "run_workflow_1",
    });
    mocks.updatePreviewRunMutateAsync.mockResolvedValue({
      id: "run_preview_1",
    });
    mocks.confirmRunMutateAsync.mockResolvedValue({
      id: "run_preview_1",
      appliedOperations: [
        {
          kind: "addCustomRecord",
          entityId: 123,
          label: "保存项目节点",
          undoSnapshot: null,
        },
      ],
    });
    mocks.confirmRunsBatchMutateAsync.mockResolvedValue({
      confirmedCount: 1,
      totalAppliedOperations: 1,
      confirmedRuns: [
        {
          runId: "run_preview_1",
          appliedOperations: 1,
          firstAppliedOperation: {
            kind: "addCustomRecord",
            entityId: 123,
            label: "保存项目节点",
            undoSnapshot: null,
          },
        },
      ],
    });
    mocks.saveConfigMutateAsync.mockResolvedValue({
      activeProfileId: "profile_created_1",
      profiles: [],
      fallbackProfileIds: [],
      routingPreferences: {},
      config: {
        enabled: true,
        providerType: "openai-compatible-chat",
        providerLabel: "Fresh Provider",
        baseUrl: "https://api.example.test/v1",
        model: "gpt-4o-mini",
        anthropicVersion: "2023-06-01",
        extraHeadersJson: "",
        systemPrompt: "",
        temperature: 0.2,
      },
    });
    mocks.testConnectionMutateAsync.mockResolvedValue({
      ok: true,
      message: "READY",
      run: {
        id: "run_config_test_1",
      },
    });
    mocks.importConfigPackageMutateAsync.mockResolvedValue({
      activeProfileId: "profile_imported_1",
      profiles: [],
      fallbackProfileIds: [],
      routingPreferences: {},
      config: (mocks.aiConfigData as any)?.config ?? null,
    });
    mocks.approveLearningPlanDraftMutateAsync.mockResolvedValue({
      draft: { id: "draft_approve_1" },
      governanceAction: { id: "gov_approve_1" },
    });
    mocks.activateLearningPlanDraftMutateAsync.mockResolvedValue({
      draft: { id: "draft_activate_1" },
      governanceAction: { id: "gov_activate_1" },
      plan: { id: "plan_activate_1" },
    });
    mocks.resolveLearningGovernanceActionMutateAsync.mockResolvedValue({
      governanceAction: { id: "gov_resolve_1" },
    });
    mocks.applyLearningAutomationRecommendationMutateAsync.mockResolvedValue({
      automationRuleId: "rule_applied_1",
      recommendation: { id: "rec_apply_1" },
      governanceAction: { id: "gov_apply_1" },
    });
    mocks.runAutomationRuleNowMutateAsync.mockResolvedValue({
      id: "job_manual_rule_1",
      ruleId: "manual-rule-1",
    });
    mocks.fileUploadMutateAsync.mockReset();
    mocks.fileUploadMutateAsync.mockResolvedValue({
      id: 91,
      url: "https://example.test/files/91",
      fileKey: "1-files/91.txt",
    });
    mocks.saveRunAsRecordMutateAsync.mockReset();
    mocks.saveRunAsRecordMutateAsync.mockResolvedValue({
      id: 78,
      title: "AI 草稿存档",
    });
    mocks.batchSaveRunsAsRecordsMutateAsync.mockReset();
    mocks.batchSaveRunsAsRecordsMutateAsync.mockResolvedValue({
      savedCount: 2,
      savedRecords: [
        { runId: "run_preview_1", id: 91, title: "批量记录 1" },
        { runId: "run_job_1", id: 92, title: "批量记录 2" },
      ],
    });
    mocks.customRecordAddMutateAsync.mockReset();
    mocks.customRecordAddMutateAsync.mockResolvedValue({ id: 77 });
    mocks.notificationStateRaw = null;
    mocks.runs = [
      {
        id: "run_job_1",
        feature: "workflow",
        status: "completed",
        createdAt: "2026-04-18T00:00:00.000Z",
        updatedAt: "2026-04-18T00:00:00.000Z",
        provider: {
          providerType: "openai-responses",
          providerLabel: "OpenAI",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
        },
      },
      {
        id: "run_job_2",
        feature: "memory",
        status: "completed",
        createdAt: "2026-04-18T01:00:00.000Z",
        updatedAt: "2026-04-18T01:00:00.000Z",
        provider: {
          providerType: "openai-responses",
          providerLabel: "OpenAI",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
        },
      },
    ];
    mocks.customRecords = [
      {
        id: 21,
        title: "项目目标页",
        recordType: "project",
      },
    ];

    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: function scrollIntoView(this: HTMLElement) {
        mocks.scrolledElementIds.push(
          this.id || this.getAttribute("data-testid") || ""
        );
        mocks.scrollIntoView();
      },
    });

    Object.defineProperty(window, "requestAnimationFrame", {
      configurable: true,
      value: (callback: FrameRequestCallback) => {
        callback(performance.now());
        return 0;
      },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("hydrates automation drill-down params, scrolls to the requested subsection, and clears the URL", async () => {
    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-automation-jobs&runId=run_job_1&automationRuleId=rule_job_1&automationJobId=job_job_1&automationJobStatus=failed&automationSearch=%E9%A1%B9%E7%9B%AE"
    );

    render(<AIAssistant />);

    await waitFor(
      () => {
        expect(mocks.aiAutomationPanel).toHaveBeenCalled();
      },
      { timeout: 3000 }
    );

    await act(async () => {
      await new Promise(resolve => window.setTimeout(resolve, 250));
    });

    const latestProps = mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;

    expect(latestProps).toMatchObject({
      routeSeed: expect.objectContaining({
        sectionId: "ai-automation-jobs",
        ruleId: "rule_job_1",
        jobId: "job_job_1",
        runId: "run_job_1",
        evaluationId: undefined,
        jobStatusScope: "failed",
        searchQuery: "项目",
      }),
    });
    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
    expect(mocks.scrolledElementIds).toContain("ai-automation-panel");
  }, 10000);

  it("hydrates rule-only automation deep links for the rules section", async () => {
    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-automation-rules&automationRuleId=rule_list_1&automationRuleView=list"
    );

    render(<AIAssistant />);

    await waitFor(() => {
      expect(mocks.aiAutomationPanel).toHaveBeenCalled();
    });

    await act(async () => {
      await new Promise(resolve => window.setTimeout(resolve, 250));
    });

    const latestProps = mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;

    expect(latestProps).toMatchObject({
      routeSeed: expect.objectContaining({
        sectionId: "ai-automation-rules",
        ruleId: "rule_list_1",
        ruleView: "list",
        jobId: undefined,
        evaluationId: undefined,
      }),
    });
    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
    expect(mocks.scrolledElementIds).toContain("ai-automation-panel");
  }, 10000);

  it("hydrates evaluation deep links for the evaluations section", async () => {
    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-automation-evaluations&automationRuleId=rule_eval_1&automationEvaluationId=eval_1&automationEvaluationScope=enqueued"
    );

    render(<AIAssistant />);

    await waitFor(() => {
      expect(mocks.aiAutomationPanel).toHaveBeenCalled();
    });

    await act(async () => {
      await new Promise(resolve => window.setTimeout(resolve, 250));
    });

    const latestProps = mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;

    expect(latestProps).toMatchObject({
      routeSeed: expect.objectContaining({
        sectionId: "ai-automation-evaluations",
        ruleId: "rule_eval_1",
        evaluationId: "eval_1",
        evaluationScope: "enqueued",
      }),
    });
    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
    expect(mocks.scrolledElementIds).toContain("ai-automation-panel");
  }, 10000);

  it("hydrates project-scoped automation filters for the automation panel", async () => {
    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-automation-panel&automationSourceKind=project&automationSourceRecordId=21&automationSourceRuleKind=workflow"
    );

    render(<AIAssistant />);

    await waitFor(() => {
      const latestProps =
        mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;
      expect(latestProps?.routeSeed).toMatchObject({
        sectionId: "ai-automation-panel",
        sourceRecordId: 21,
        sourceRuleKind: "workflow",
      });
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
  });

  it("focuses the queued automation job after running a rule manually", async () => {
    render(<AIAssistant />);

    await waitFor(() => {
      expect(mocks.aiAutomationPanel).toHaveBeenCalled();
    });

    const latestAutomationProps =
      mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;

    await act(async () => {
      await latestAutomationProps?.onRunNow("manual-rule-1");
    });

    expect(mocks.runAutomationRuleNowMutateAsync).toHaveBeenCalledWith({
      ruleId: "manual-rule-1",
    });
    await waitFor(() => {
      const nextAutomationProps =
        mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;
      expect(nextAutomationProps?.routeSeed).toMatchObject({
        sectionId: "ai-automation-jobs",
        ruleId: "manual-rule-1",
        jobId: "job_manual_rule_1",
      });
    });
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "自动化任务已加入执行队列，正在打开任务"
    );
    expect(mocks.scrolledElementIds).toContain("ai-automation-panel");
  });

  it("focuses the learning governance result after activating a learning draft", async () => {
    render(<AIAssistant />);

    fireEvent.click(
      screen.getByRole("button", { name: "activate-learning-draft" })
    );

    expect(mocks.activateLearningPlanDraftMutateAsync).toHaveBeenCalledWith({
      draftId: "draft_activate_1",
      idempotencyKey: expect.stringMatching(/^learning-activate-/),
    });
    await waitFor(() => {
      const routeSeedPayload = screen
        .getByTestId("learning-plan-center")
        .querySelector("[data-route-seed]")
        ?.getAttribute("data-route-seed");
      expect(JSON.parse(routeSeedPayload ?? "null")).toMatchObject({
        view: "governance",
        draftId: "draft_activate_1",
        governanceActionId: "gov_activate_1",
      });
    });
    expect(mocks.scrolledElementIds).toContain("ai-learning-plan-center");
  });

  it("focuses the learning governance result after approving a learning draft", async () => {
    render(<AIAssistant />);

    fireEvent.click(
      screen.getByRole("button", { name: "approve-learning-draft" })
    );

    expect(mocks.approveLearningPlanDraftMutateAsync).toHaveBeenCalledWith({
      draftId: "draft_approve_1",
      idempotencyKey: expect.stringMatching(/^learning-approve-/),
    });
    await waitFor(() => {
      const routeSeedPayload = screen
        .getByTestId("learning-plan-center")
        .querySelector("[data-route-seed]")
        ?.getAttribute("data-route-seed");
      expect(JSON.parse(routeSeedPayload ?? "null")).toMatchObject({
        view: "governance",
        draftId: "draft_approve_1",
        governanceActionId: "gov_approve_1",
      });
    });
    expect(mocks.scrolledElementIds).toContain("ai-learning-plan-center");
  });

  it("focuses the updated governance action after resolving it", async () => {
    render(<AIAssistant />);

    fireEvent.click(
      screen.getByRole("button", { name: "resolve-learning-governance" })
    );

    expect(
      mocks.resolveLearningGovernanceActionMutateAsync
    ).toHaveBeenCalledWith({
      actionId: "gov_resolve_1",
      outcome: "approved",
      idempotencyKey: expect.stringMatching(/^learning-governance-/),
    });
    await waitFor(() => {
      const routeSeedPayload = screen
        .getByTestId("learning-plan-center")
        .querySelector("[data-route-seed]")
        ?.getAttribute("data-route-seed");
      expect(JSON.parse(routeSeedPayload ?? "null")).toMatchObject({
        view: "governance",
        governanceActionId: "gov_resolve_1",
      });
    });
    expect(mocks.scrolledElementIds).toContain("ai-learning-plan-center");
  });

  it("opens the run log after a successful provider connection test", async () => {
    render(<AIAssistant />);

    fireEvent.click(
      screen.getByRole("button", { name: "trigger-provider-test-connection" })
    );

    expect(mocks.testConnectionMutateAsync).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(
        screen.getByText("run-log").getAttribute("data-active-run-id")
      ).toBe("run_config_test_1");
    });
    expect(mocks.scrolledElementIds).toContain("ai-run-log");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "连接测试成功，正在打开运行日志"
    );
  });

  it("opens the run log after a failed provider connection test", async () => {
    mocks.testConnectionMutateAsync.mockResolvedValueOnce({
      ok: false,
      message: "连接超时",
      run: {
        id: "run_config_test_fail_1",
      },
    });

    render(<AIAssistant />);

    fireEvent.click(
      screen.getByRole("button", { name: "trigger-provider-test-connection" })
    );

    await waitFor(() => {
      expect(
        screen.getByText("run-log").getAttribute("data-active-run-id")
      ).toBe("run_config_test_fail_1");
    });
    expect(mocks.scrolledElementIds).toContain("ai-run-log");
    expect(mocks.toast.error).toHaveBeenCalledWith(
      "连接超时，正在打开运行日志"
    );
  });

  it("leaves new-provider draft mode after a successful provider save", async () => {
    render(<AIAssistant />);

    fireEvent.click(
      screen.getByRole("button", { name: "trigger-create-provider-draft" })
    );

    expect(
      screen
        .getByTestId("provider-config-panel")
        .getAttribute("data-is-new-draft")
    ).toBe("true");

    fireEvent.click(
      screen.getByRole("button", { name: "apply-valid-provider-form" })
    );
    fireEvent.click(
      screen.getByRole("button", { name: "trigger-provider-config-submit" })
    );

    await waitFor(() => {
      expect(mocks.saveConfigMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "upsert",
          providerLabel: "Fresh Provider",
          baseUrl: "https://api.example.test/v1",
          model: "gpt-4o-mini",
        })
      );
    });

    await waitFor(() => {
      expect(
        screen
          .getByTestId("provider-config-panel")
          .getAttribute("data-editing-profile-id")
      ).toBe("profile_created_1");
      expect(
        screen
          .getByTestId("provider-config-panel")
          .getAttribute("data-is-new-draft")
      ).toBe("false");
    });
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "AI 配置已保存，已定位到当前档案"
    );
  });

  it("switches the edited provider to the new clone after cloning a profile", async () => {
    mocks.aiConfigData = {
      ...mocks.aiConfigData,
      activeProfileId: "profile-1",
      profiles: [
        {
          id: "profile-1",
          enabled: true,
          providerType: "openai-compatible-chat",
          providerLabel: "Primary",
          baseUrl: "https://api.example.test/v1",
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
    };
    mocks.saveConfigMutateAsync.mockResolvedValueOnce({
      activeProfileId: "profile_clone_1",
      profiles: [],
      fallbackProfileIds: [],
      routingPreferences: {},
      config: (mocks.aiConfigData as any).config,
    });

    render(<AIAssistant />);

    fireEvent.click(
      screen.getByRole("button", { name: "trigger-clone-provider-profile" })
    );

    expect(mocks.saveConfigMutateAsync).toHaveBeenCalledWith({
      action: "clone-profile",
      profileId: "profile-1",
    });
    await waitFor(() => {
      expect(
        screen
          .getByTestId("provider-config-panel")
          .getAttribute("data-editing-profile-id")
      ).toBe("profile_clone_1");
    });
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "AI 配置已保存，已定位到当前档案"
    );
  });

  it("switches the edited provider to the new primary after setting it", async () => {
    mocks.aiConfigData = {
      ...mocks.aiConfigData,
      activeProfileId: "profile-1",
      profiles: [
        {
          id: "profile-1",
          enabled: true,
          providerType: "openai-compatible-chat",
          providerLabel: "Primary",
          baseUrl: "https://api.example.test/v1",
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
        {
          id: "profile-2",
          enabled: true,
          providerType: "openai-compatible-chat",
          providerLabel: "Secondary",
          baseUrl: "https://api.backup.test/v1",
          model: "gpt-4.1-mini",
          anthropicVersion: "2023-06-01",
          extraHeadersJson: "",
          systemPrompt: "",
          temperature: 0.2,
          createdAt: "2026-05-09T12:05:00.000Z",
          updatedAt: "2026-05-09T12:05:00.000Z",
          hasApiKey: false,
          isActive: false,
          isFallback: false,
          latestTestedAt: null,
          latestRunAt: null,
          latestRunStatus: null,
          latestError: null,
        },
      ],
    };
    mocks.saveConfigMutateAsync.mockResolvedValueOnce({
      activeProfileId: "profile-2",
      profiles: [],
      fallbackProfileIds: [],
      routingPreferences: {},
      config: (mocks.aiConfigData as any).config,
    });

    render(<AIAssistant />);

    fireEvent.click(
      screen.getByRole("button", { name: "trigger-set-primary-provider" })
    );

    expect(mocks.saveConfigMutateAsync).toHaveBeenCalledWith({
      action: "set-primary",
      profileId: "profile-2",
    });
    await waitFor(() => {
      expect(
        screen
          .getByTestId("provider-config-panel")
          .getAttribute("data-editing-profile-id")
      ).toBe("profile-2");
    });
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "AI 配置已保存，已定位到当前档案"
    );
  });

  it("focuses the imported provider profile after importing a config package", async () => {
    render(<AIAssistant />);

    fireEvent.click(
      screen.getByRole("button", { name: "apply-import-provider-config-json" })
    );
    fireEvent.click(
      screen.getByRole("button", { name: "trigger-import-provider-config" })
    );

    await waitFor(() => {
      expect(mocks.importConfigPackageMutateAsync).toHaveBeenCalledWith({
        payload: expect.objectContaining({
          type: "yurritime-ai-provider-config",
          activeProfileId: "profile_imported_1",
        }),
        mode: "merge",
      });
    });

    await waitFor(() => {
      expect(
        screen
          .getByTestId("provider-config-panel")
          .getAttribute("data-editing-profile-id")
      ).toBe("profile_imported_1");
    });
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "AI Provider 配置已导入，已定位到当前档案"
    );
  });

  it("opens the pending preview after generating an AI plan draft", async () => {
    render(<AIAssistant />);

    fireEvent.click(screen.getByRole("button", { name: "generate-plan-draft" }));

    await waitFor(() => {
      expect(mocks.generatePlanMutateAsync).toHaveBeenCalledTimes(1);
      expect(
        screen.getByText("run-log").getAttribute("data-active-run-id")
      ).toBe("run_planning_1");
    });
    expect(mocks.scrolledElementIds).toContain("ai-pending-preview");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "AI 计划草稿已生成，正在打开草稿"
    );
  });

  it("opens the pending preview after generating a file workflow draft", async () => {
    render(<AIAssistant />);

    fireEvent.click(screen.getByRole("button", { name: "run-file-workflow" }));

    await waitFor(() => {
      expect(mocks.runFileWorkflowMutateAsync).toHaveBeenCalledTimes(1);
      expect(
        screen.getByText("run-log").getAttribute("data-active-run-id")
      ).toBe("run_file_workflow_1");
    });
    expect(mocks.scrolledElementIds).toContain("ai-pending-preview");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "文件工作流草稿已生成，正在打开草稿"
    );
  });

  it("opens the run log after generating an AI review", async () => {
    mocks.streamAiText.mockImplementationOnce(
      async (
        _input: unknown,
        callbacks?: {
          onDone?: (payload: { runId: string; summary: string }) => void;
        }
      ) => {
        callbacks?.onDone?.({
          runId: "run_review_generated_1",
          summary: "review done",
        });
      }
    );

    render(<AIAssistant />);

    fireEvent.click(
      screen.getByRole("button", { name: "generate-review-draft" })
    );

    await waitFor(() => {
      expect(
        screen.getByText("run-log").getAttribute("data-active-run-id")
      ).toBe("run_review_generated_1");
    });
    expect(mocks.scrolledElementIds).toContain("ai-run-log");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "AI 复盘已生成，正在打开运行日志"
    );
  });

  it("opens the run log after generating AI alerts", async () => {
    mocks.streamAiText.mockImplementationOnce(
      async (
        _input: unknown,
        callbacks?: {
          onDone?: (payload: { runId: string; summary: string }) => void;
        }
      ) => {
        callbacks?.onDone?.({
          runId: "run_alerts_generated_1",
          summary: "alerts done",
        });
      }
    );

    render(<AIAssistant />);

    fireEvent.click(screen.getByRole("button", { name: "generate-alerts" }));

    await waitFor(() => {
      expect(
        screen.getByText("run-log").getAttribute("data-active-run-id")
      ).toBe("run_alerts_generated_1");
    });
    expect(mocks.scrolledElementIds).toContain("ai-run-log");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "AI Alerts 已生成，正在打开运行日志"
    );
  });

  it("focuses the applied automation rule after accepting a learning recommendation", async () => {
    render(<AIAssistant />);

    fireEvent.click(
      screen.getByRole("button", { name: "apply-learning-automation" })
    );

    expect(
      mocks.applyLearningAutomationRecommendationMutateAsync
    ).toHaveBeenCalledWith({
      recommendationId: "rec_apply_1",
      idempotencyKey: expect.stringMatching(/^learning-apply-automation-/),
    });
    await waitFor(() => {
      const latestAutomationProps =
        mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;
      expect(latestAutomationProps?.routeSeed).toMatchObject({
        sectionId: "ai-automation-rules",
        ruleView: "list",
        ruleId: "rule_applied_1",
      });
    });
    expect(mocks.scrolledElementIds).toContain("ai-automation-panel");
  });

  it("focuses the created automation rule after generating it from a memory card", async () => {
    render(<AIAssistant />);

    fireEvent.click(
      screen.getByRole("button", { name: "create-memory-automation-rule" })
    );

    await waitFor(() => {
      const latestAutomationProps =
        mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;
      expect(latestAutomationProps?.routeSeed).toMatchObject({
        sectionId: "ai-automation-rules",
        ruleView: "list",
        ruleId: "memory_rule_1",
      });
    });
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "已根据记忆卡片生成自动化规则，已定位到规则"
    );
    expect(mocks.scrolledElementIds).toContain("ai-automation-panel");
  });

  it("clarifies that the latest workspace import entry is focused after import", async () => {
    render(<AIAssistant />);

    fireEvent.click(
      screen.getByRole("button", { name: "import-workspace-assets" })
    );

    await waitFor(() => {
      expect(mocks.toast.success).toHaveBeenCalledWith(
        "AI 工作区已合并，共 1 项资产，已定位到最近导入"
      );
    });
    expect(mocks.toast.info).toHaveBeenCalledWith(
      "最近导入：合并 · 运行配方 · 导入 1 项 · 当前共 1 项"
    );
  });

  it("clarifies that the saved workspace import profile is focused", async () => {
    render(<AIAssistant />);

    fireEvent.click(
      screen.getByRole("button", { name: "save-workspace-import-profile" })
    );

    await waitFor(() => {
      expect(mocks.toast.success).toHaveBeenCalledWith(
        "导入方案已保存，已定位到方案"
      );
    });
  });

  it("moves memory card content into planning and focuses the planning section", async () => {
    render(<AIAssistant />);

    fireEvent.click(
      screen.getByRole("button", { name: "apply-memory-to-planning" })
    );

    expect(
      screen.getByText("review-planning").getAttribute("data-plan-goal")
    ).toContain("围绕记忆卡片「睡眠恢复」的最新复查结论制定下一周计划");
    expect(mocks.scrolledElementIds).toContain("ai-review-planning");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "已把记忆卡片转成规划目标：睡眠恢复，已定位到规划区"
    );
  });

  it("moves memory card content into workflow and focuses the workflow section", async () => {
    render(<AIAssistant />);

    fireEvent.click(
      screen.getByRole("button", { name: "apply-memory-to-workflow" })
    );

    expect(
      screen.getByText("alerts-workflow").getAttribute("data-workflow-objective")
    ).toContain("围绕记忆卡片「睡眠恢复」执行下一步动作");
    expect(mocks.scrolledElementIds).toContain("ai-alerts-workflow");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "已把记忆卡片转成工作流目标：睡眠恢复，已定位到工作流区"
    );
  });

  it("loads a memory card into the Q&A section and focuses it", async () => {
    render(<AIAssistant />);

    fireEvent.click(screen.getByRole("button", { name: "apply-memory-card" }));

    expect(
      screen.getByText("memory-file").getAttribute("data-memory-question")
    ).toContain("围绕记忆卡片「睡眠恢复」继续分析");
    expect(mocks.scrolledElementIds).toContain("ai-memory-file");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "已载入记忆卡片：睡眠恢复，已定位到问答区"
    );
  });

  it("loads a memory review question into the Q&A section and focuses it", async () => {
    render(<AIAssistant />);

    fireEvent.click(screen.getByRole("button", { name: "review-memory-card" }));

    expect(
      screen.getByText("memory-file").getAttribute("data-memory-question")
    ).toContain("请复查记忆卡片「睡眠恢复」");
    expect(mocks.scrolledElementIds).toContain("ai-memory-file");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "已载入复查问题：睡眠恢复，已定位到问答区"
    );
  });

  it("hydrates run log filter params into the run log panel and clears the URL", async () => {
    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-run-log&runLogSearch=timeout&runLogProviderType=openai-responses&runLogStatus=failed&runLogRouteScope=planning&runLogScope=has-error"
    );

    render(<AIAssistant />);

    expect(screen.getByText("run-log")).toBeTruthy();
    const runLog = screen.getByText("run-log");
    expect(runLog?.getAttribute("data-run-log-search")).toBe("timeout");
    expect(runLog?.getAttribute("data-run-log-provider-type")).toBe(
      "openai-responses"
    );
    expect(runLog?.getAttribute("data-run-log-status")).toBe("failed");
    expect(runLog?.getAttribute("data-run-log-route-scope")).toBe("planning");
    expect(runLog?.getAttribute("data-run-log-scope")).toBe("has-error");
    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
  });

  it("re-consumes project-scoped automation filters when switching between projects on the same page", async () => {
    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-automation-panel&automationSourceKind=project&automationSourceRecordId=21&automationSourceRuleKind=workflow"
    );

    const view = render(<AIAssistant />);

    await waitFor(() => {
      const latestProps =
        mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;
      expect(latestProps?.routeSeed).toMatchObject({
        sectionId: "ai-automation-panel",
        sourceRecordId: 21,
        sourceRuleKind: "workflow",
      });
    });

    const callCountBeforeRouteChange =
      mocks.aiAutomationPanel.mock.calls.length;
    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-automation-panel&automationSourceKind=project&automationSourceRecordId=22&automationSourceRuleKind=planning"
    );
    view.rerender(<AIAssistant />);

    await waitFor(() => {
      expect(mocks.aiAutomationPanel.mock.calls.length).toBeGreaterThan(
        callCountBeforeRouteChange
      );
      const latestProps =
        mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;
      expect(latestProps?.routeSeed).toMatchObject({
        sectionId: "ai-automation-panel",
        sourceRecordId: 22,
        sourceRuleKind: "planning",
      });
      expect(latestProps?.routeSeed?.jobId).toBeUndefined();
      expect(latestProps?.routeSeed?.evaluationId).toBeUndefined();
    });
  });

  it("clears project-scoped automation filters when switching away from automation routes", async () => {
    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-automation-panel&automationSourceKind=project&automationSourceRecordId=21&automationSourceRuleKind=workflow"
    );

    const view = render(<AIAssistant />);

    await waitFor(() => {
      const latestProps =
        mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;
      expect(latestProps?.routeSeed).toMatchObject({
        sourceRecordId: 21,
        sourceRuleKind: "workflow",
      });
    });

    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-approval-inbox&runId=run_job_1"
    );
    view.rerender(<AIAssistant />);

    await waitFor(() => {
      const latestProps =
        mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;
      expect(latestProps?.routeSeed).toBeNull();
    });
  });

  it("switches from a project automation deep link to the approval inbox without keeping stale automation state", async () => {
    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-automation-panel&automationSourceKind=project&automationSourceRecordId=21&automationSourceRuleKind=workflow"
    );

    const view = render(<AIAssistant />);

    await waitFor(() => {
      const latestProps =
        mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;
      expect(latestProps?.routeSeed).toMatchObject({
        sourceRecordId: 21,
        sourceRuleKind: "workflow",
      });
    });

    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-approval-inbox&runId=run_job_1"
    );
    view.rerender(<AIAssistant />);

    await waitFor(() => {
      const latestProps =
        mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;
      expect(latestProps?.routeSeed).toBeNull();
      expect(
        screen.getByTestId("approval-inbox").getAttribute("data-active-run-id")
      ).toBe("run_job_1");
    });
  });

  it("hydrates learning center deep links into a focused route seed and clears the URL", async () => {
    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-learning-plan-center&learningView=governance&learningDraftId=draft_1&learningGovernanceActionId=gov_1&learningReceiptKey=learning-generate-1&learningDraftStateFilter=approved&learningGovernanceStatusFilter=pending"
    );

    render(<AIAssistant />);

    await waitFor(() => {
      expect(screen.getByTestId("learning-plan-center")).toBeTruthy();
    });

    const routeSeedPayload = screen
      .getByTestId("learning-plan-center")
      .querySelector("[data-route-seed]")
      ?.getAttribute("data-route-seed");

    expect(JSON.parse(routeSeedPayload ?? "null")).toMatchObject({
      view: "governance",
      draftId: "draft_1",
      governanceActionId: "gov_1",
      receiptKey: "learning-generate-1",
      draftStateFilter: "approved",
      governanceStatusFilter: "pending",
    });
    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
    await waitFor(() => {
      expect(mocks.scrolledElementIds).toContain("ai-learning-plan-center");
    });

    fireEvent.click(
      screen.getByRole("button", { name: "clear-learning-route-seed" })
    );
    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
  });

  it("scrolls to the learning center section without creating an empty focus seed", async () => {
    window.history.replaceState({}, "", "/ai?section=ai-learning-plan-center");

    render(<AIAssistant />);

    await waitFor(() => {
      expect(screen.getByTestId("learning-plan-center")).toBeTruthy();
    });

    const routeSeedPayload = screen
      .getByTestId("learning-plan-center")
      .querySelector("[data-route-seed]")
      ?.getAttribute("data-route-seed");

    expect(JSON.parse(routeSeedPayload ?? "null")).toBeNull();
    await waitFor(() => {
      expect(mocks.scrolledElementIds).toContain("ai-learning-plan-center");
    });
    expect(screen.queryByTestId("learning-plan-resume-banner")).toBeNull();
  });

  it("restores a persisted learning observability route on /ai and allows clearing it", async () => {
    window.localStorage.setItem(
      LEARNING_OBSERVABILITY_LOCAL_STATE_KEY,
      JSON.stringify({
        key: "persisted-learning-seed",
        learningView: "receipts",
        learningReceiptKey: "learning-generate-1",
        learningObservabilitySearch: "draft",
        learningDraftStateFilter: "approved",
        learningGovernanceStatusFilter: "pending",
      })
    );

    render(<AIAssistant />);

    const banner = await screen.findByTestId("learning-plan-resume-banner");
    expect(banner.textContent).toContain("继续上次学习闭环诊断");
    expect(banner.textContent).toContain("回执 learning-generate-1 · receipts");
    expect(banner.textContent).toContain("搜索 draft");
    expect(banner.textContent).toContain("草稿 approved");
    expect(banner.textContent).toContain("治理 pending");
    const resumeHref = new URL(
      String(
        within(banner)
          .getByRole("link", { name: "继续查看" })
          .getAttribute("href") ?? ""
      ),
      "https://example.test"
    );
    expect(resumeHref.pathname).toBe("/ai");
    expect(resumeHref.searchParams.get("section")).toBe(
      "ai-learning-plan-center"
    );
    expect(resumeHref.searchParams.get("learningView")).toBe("receipts");
    expect(resumeHref.searchParams.get("learningReceiptKey")).toBe(
      "learning-generate-1"
    );

    const routeSeedPayload = screen
      .getByTestId("learning-plan-center")
      .querySelector("[data-route-seed]")
      ?.getAttribute("data-route-seed");
    expect(JSON.parse(routeSeedPayload ?? "null")).toMatchObject({
      view: "receipts",
      receiptKey: "learning-generate-1",
      observabilitySearch: "draft",
      draftStateFilter: "approved",
      governanceStatusFilter: "pending",
    });

    fireEvent.click(
      within(banner).getByRole("button", { name: "清除已保存诊断" })
    );

    await waitFor(() => {
      expect(
        window.localStorage.getItem(LEARNING_OBSERVABILITY_LOCAL_STATE_KEY)
      ).toBeNull();
    });
    expect(screen.queryByTestId("learning-plan-resume-banner")).toBeNull();
  });

  it("shows a readable filter summary for filter-only persisted observability state", async () => {
    window.localStorage.setItem(
      LEARNING_OBSERVABILITY_LOCAL_STATE_KEY,
      JSON.stringify({
        key: "persisted-learning-filters",
        learningObservabilitySearch: "planner",
        learningDraftStateFilter: "approved",
        learningGovernanceStatusFilter: "pending",
      })
    );

    render(<AIAssistant />);

    const banner = await screen.findByTestId("learning-plan-resume-banner");
    expect(banner.textContent).toContain("学习闭环观测");
    expect(banner.textContent).toContain("搜索 planner");
    expect(banner.textContent).toContain("草稿 approved");
    expect(banner.textContent).toContain("治理 pending");

    const routeSeedPayload = screen
      .getByTestId("learning-plan-center")
      .querySelector("[data-route-seed]")
      ?.getAttribute("data-route-seed");
    expect(JSON.parse(routeSeedPayload ?? "null")).toMatchObject({
      observabilitySearch: "planner",
      draftStateFilter: "approved",
      governanceStatusFilter: "pending",
    });
  });

  it("ignores blank persisted observability state on /ai", async () => {
    window.localStorage.setItem(
      LEARNING_OBSERVABILITY_LOCAL_STATE_KEY,
      JSON.stringify({
        key: "blank-default",
        learningView: "audit",
      })
    );

    render(<AIAssistant />);

    await waitFor(() => {
      expect(screen.getByTestId("learning-plan-center")).toBeTruthy();
    });

    const routeSeedPayload = screen
      .getByTestId("learning-plan-center")
      .querySelector("[data-route-seed]")
      ?.getAttribute("data-route-seed");
    expect(JSON.parse(routeSeedPayload ?? "null")).toBeNull();
    expect(screen.queryByTestId("learning-plan-resume-banner")).toBeNull();
  });

  it("switches from a project automation deep link to the run log and updates the active run", async () => {
    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-automation-panel&automationSourceKind=project&automationSourceRecordId=21&automationSourceRuleKind=workflow"
    );

    const view = render(<AIAssistant />);

    await waitFor(() => {
      const latestProps =
        mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;
      expect(latestProps?.routeSeed).toMatchObject({
        sourceRecordId: 21,
        sourceRuleKind: "workflow",
      });
    });

    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-run-log&runId=run_job_1"
    );
    view.rerender(<AIAssistant />);

    await waitFor(() => {
      const latestProps =
        mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;
      expect(latestProps?.routeSeed).toBeNull();
      expect(
        screen.getByText("run-log").getAttribute("data-active-run-id")
      ).toBe("run_job_1");
    });
  });

  it("switches from a project automation deep link back to automation overview without keeping stale project filters", async () => {
    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-automation-panel&automationSourceKind=project&automationSourceRecordId=21&automationSourceRuleKind=workflow"
    );

    const view = render(<AIAssistant />);

    await waitFor(() => {
      const latestProps =
        mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;
      expect(latestProps?.routeSeed).toMatchObject({
        sourceRecordId: 21,
        sourceRuleKind: "workflow",
      });
    });

    window.history.replaceState({}, "", "/ai?section=ai-automation-operations");
    view.rerender(<AIAssistant />);

    await waitFor(() => {
      const latestProps =
        mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;
      expect(latestProps?.routeSeed).toBeNull();
    });
  });

  it("re-consumes same-page query changes and clears stale automation drill-down state", async () => {
    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-automation-jobs&automationRuleId=rule_job_1&automationJobId=job_job_1&automationJobStatus=failed&automationSearch=%E9%A1%B9%E7%9B%AE"
    );

    const view = render(<AIAssistant />);

    await waitFor(() => {
      const latestProps =
        mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;
      expect(latestProps?.routeSeed).toMatchObject({
        sectionId: "ai-automation-jobs",
        ruleId: "rule_job_1",
        jobId: "job_job_1",
        jobStatusScope: "failed",
        searchQuery: "项目",
      });
    });

    const callCountBeforeRouteChange =
      mocks.aiAutomationPanel.mock.calls.length;
    window.history.replaceState({}, "", "/ai?section=ai-automation-rules");
    view.rerender(<AIAssistant />);

    await waitFor(() => {
      expect(mocks.aiAutomationPanel.mock.calls.length).toBeGreaterThan(
        callCountBeforeRouteChange
      );
      const latestProps =
        mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;
      expect(latestProps?.routeSeed).toBeNull();
    });

    expect(mocks.setLocation).toHaveBeenLastCalledWith("/ai", {
      replace: true,
    });
  });

  it("opens project source records in the projects automation center", async () => {
    render(<AIAssistant />);

    await waitFor(() => {
      expect(mocks.aiAutomationPanel).toHaveBeenCalled();
    });

    mocks.setLocation.mockClear();
    const latestProps = mocks.aiAutomationPanel.mock.calls.at(-1)?.[0] ?? null;
    expect(typeof latestProps?.onOpenSourceRecord).toBe("function");

    latestProps?.onOpenSourceRecord?.(21);

    expect(mocks.setLocation).toHaveBeenCalledWith(
      "/projects?projectId=21&section=automation"
    );
  });

  it("renders the AI playbook action center and routes no-file actions to upload", () => {
    render(<AIAssistant />);

    expect(screen.getByTestId("ai-playbook-center").textContent).toContain(
      "智能行动中心"
    );

    const fileAction = screen.getByTestId("ai-playbook-action-quick-ai-file");
    fireEvent.click(
      within(fileAction).getByRole("button", {
        name: /去上传 打开文件智能/,
      })
    );

    expect(mocks.setLocation).toHaveBeenCalledWith("/files?upload=1");
  });

  it("routes AI playbook latest-file analysis through the auto-run contract", () => {
    mocks.files = [
      {
        id: 7,
        filename: "older-note.md",
        createdAt: "2026-04-20T08:00:00.000Z",
      },
      {
        id: 12,
        filename: "latest-brief.pdf",
        createdAt: "2026-04-21T09:30:00.000Z",
      },
    ];

    render(<AIAssistant />);

    const fileAction = screen.getByTestId("ai-playbook-action-quick-ai-file");
    fireEvent.click(
      within(fileAction).getByRole("button", {
        name: /运行 打开文件智能/,
      })
    );

    const href = new URL(
      String(mocks.setLocation.mock.calls.at(-1)?.[0] ?? ""),
      "https://example.test"
    );
    expect(href.pathname).toBe("/ai");
    expect(href.searchParams.get("section")).toBe("ai-memory-file");
    expect(href.searchParams.get("fileId")).toBe("12");
    expect(href.searchParams.get("action")).toBe("file-analysis");
    expect(href.searchParams.get("autoRun")).toBe("1");
    expect(href.searchParams.get("filePrompt")?.trim()).toBeTruthy();
  });

  it("persists AI playbook favorite actions and renders them first", async () => {
    render(<AIAssistant />);

    fireEvent.click(
      within(
        screen.getByTestId(
          "ai-playbook-action-quick-ai-governance-active-actions"
        )
      ).getByRole("button", {
        name: /收藏 查找可执行治理行动/,
      })
    );

    const serialized = JSON.stringify(["quick-ai-governance-active-actions"]);
    expect(mocks.settingsGetSetData).toHaveBeenCalledWith(
      { key: AI_PLAYBOOK_FAVORITES_KEY },
      serialized
    );
    expect(mocks.settingsSetMutate).toHaveBeenCalledWith({
      key: AI_PLAYBOOK_FAVORITES_KEY,
      value: serialized,
    });

    await waitFor(() => {
      expect(screen.getByTestId("ai-playbook-favorites").textContent).toContain(
        "查找可执行治理行动"
      );
    });
  });

  it("hydrates saved AI playbook favorites", async () => {
    mocks.settingsValuesByKey[AI_PLAYBOOK_FAVORITES_KEY] = JSON.stringify([
      "quick-ai-memory",
      "missing-action",
    ]);

    render(<AIAssistant />);

    await waitFor(() => {
      const favorites = screen.getByTestId("ai-playbook-favorites");
      expect(favorites.textContent).toContain("AI 趋势问答");
      expect(favorites.textContent).not.toContain("missing-action");
    });
  });

  it("snoozes AI playbook recommendations in per-user settings and can restore them", async () => {
    mocks.runs = [
      {
        id: "run_preview_1",
        feature: "inbox",
        status: "preview_ready",
        inputText: "preview draft",
        createdAt: "2026-04-21T08:00:00.000Z",
        updatedAt: "2026-04-21T08:00:00.000Z",
      },
    ];

    render(<AIAssistant />);

    expect(
      screen.getByTestId("ai-playbook-recommendation-quick-ai-approvals")
    ).toBeTruthy();
    expect(
      screen.getByTestId("ai-playbook-recommendation-diagnostics").textContent
    ).toContain("推荐调试");
    expect(
      screen.getByTestId("ai-playbook-recommendation-diagnostics").textContent
    ).toContain("基础分：110");
    expect(
      screen.getByTestId("ai-playbook-recommendation-diagnostics").textContent
    ).toContain("分数组成：待审批草稿 +110");

    fireEvent.click(
      within(
        screen.getByTestId("ai-playbook-recommendation-quick-ai-approvals")
      ).getByRole("button", {
        name: /不再推荐 打开待审批/,
      })
    );

    expect(mocks.settingsGetSetData).toHaveBeenCalledWith(
      { key: AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY },
      expect.stringContaining("quick-ai-approvals")
    );
    expect(mocks.settingsSetMutate).toHaveBeenCalledWith({
      key: AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY,
      value: expect.stringContaining("9999-12-31T23:59:59.999Z"),
    });
    expect(
      screen.queryByTestId("ai-playbook-recommendation-quick-ai-approvals")
    ).toBeNull();
    expect(
      screen.getByTestId("ai-playbook-recommendations").textContent
    ).toContain("已隐藏 1 个");

    fireEvent.click(screen.getByRole("button", { name: "恢复推荐" }));

    expect(mocks.settingsSetMutate).toHaveBeenCalledWith({
      key: AI_PLAYBOOK_RECOMMENDATION_DISMISSALS_KEY,
      value: "[]",
    });
    expect(
      screen.getByTestId("ai-playbook-recommendation-quick-ai-approvals")
    ).toBeTruthy();
  });

  it("records AI recommendation feedback in per-user settings and can reset it", async () => {
    mocks.runs = [
      {
        id: "run_preview_1",
        feature: "inbox",
        status: "preview_ready",
        inputText: "preview draft",
        createdAt: "2026-04-21T08:00:00.000Z",
        updatedAt: "2026-04-21T08:00:00.000Z",
      },
    ];

    render(<AIAssistant />);

    const card = screen.getByTestId(
      "ai-playbook-recommendation-quick-ai-approvals"
    );

    fireEvent.click(
      within(card).getByRole("button", {
        name: /已完成 打开待审批/,
      })
    );

    expect(mocks.settingsGetSetData).toHaveBeenCalledWith(
      { key: AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_KEY },
      expect.stringContaining("quick-ai-approvals")
    );
    expect(mocks.settingsSetMutate).toHaveBeenCalledWith({
      key: AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_KEY,
      value: expect.stringContaining('"done"'),
    });
    expect(
      screen.getByTestId("ai-playbook-recommendations").textContent
    ).toContain("已反馈 1 个");

    fireEvent.click(screen.getByRole("button", { name: "重置反馈" }));

    expect(mocks.settingsSetMutate).toHaveBeenCalledWith({
      key: AI_PLAYBOOK_RECOMMENDATION_FEEDBACK_KEY,
      value: "[]",
    });
  });

  it("surfaces live governance status recommendations without saved snapshots", async () => {
    mocks.runs = [
      {
        id: "run-review-1",
        feature: "review",
        status: "failed",
        inputText: "",
        createdAt: "2026-05-08T08:00:00.000Z",
        updatedAt: "2026-05-08T08:00:00.000Z",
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
        },
      },
      {
        id: "run-review-2",
        feature: "review",
        status: "failed",
        inputText: "",
        createdAt: "2026-05-08T09:00:00.000Z",
        updatedAt: "2026-05-08T09:00:00.000Z",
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
        },
      },
    ];
    mocks.customRecords = [];

    render(<AIAssistant />);

    await waitFor(() => {
      expect(
        screen.getByTestId(
          "ai-playbook-recommendation-quick-ai-governance-active-actions"
        )
      ).toBeTruthy();
    });
    expect(
      screen.getByTestId("ai-playbook-recommendations").textContent
    ).toContain("1 项可执行行动");
  });

  it("keeps route file handoff state when saved drafts hydrate later", async () => {
    mocks.settingsSuccessByKey[AI_ASSISTANT_DRAFTS_KEY] = false;
    mocks.settingsValuesByKey[AI_ASSISTANT_DRAFTS_KEY] = JSON.stringify({
      selectedFileId: "99",
      filePrompt: "旧文件提示",
      fileQuestion: "旧文件问题",
    });
    window.history.replaceState(
      {},
      "",
      "/ai?fileId=12&filePrompt=%E8%B7%AF%E7%94%B1%E6%96%87%E4%BB%B6%E6%8F%90%E7%A4%BA&fileQuestion=%E8%B7%AF%E7%94%B1%E6%96%87%E4%BB%B6%E9%97%AE%E9%A2%98"
    );

    const view = render(<AIAssistant />);

    await waitFor(() => {
      expect(
        screen.getByText("memory-file").getAttribute("data-selected-file-id")
      ).toBe("12");
      expect(
        screen.getByText("memory-file").getAttribute("data-file-prompt")
      ).toBe("路由文件提示");
      expect(
        screen.getByText("memory-file").getAttribute("data-file-question")
      ).toBe("路由文件问题");
    });

    mocks.settingsSuccessByKey[AI_ASSISTANT_DRAFTS_KEY] = true;
    view.rerender(<AIAssistant />);

    await waitFor(() => {
      expect(
        screen.getByText("memory-file").getAttribute("data-selected-file-id")
      ).toBe("12");
      expect(
        screen.getByText("memory-file").getAttribute("data-file-prompt")
      ).toBe("路由文件提示");
      expect(
        screen.getByText("memory-file").getAttribute("data-file-question")
      ).toBe("路由文件问题");
    });
  });

  it("executes only the latest queued route auto-run when deep links change quickly", async () => {
    vi.useFakeTimers();
    window.history.replaceState(
      {},
      "",
      "/ai?action=memory-query&autoRun=1&memoryQuestion=%E7%AC%AC%E4%B8%80%E4%B8%AA%E9%97%AE%E9%A2%98"
    );

    const view = render(<AIAssistant />);

    window.history.replaceState(
      {},
      "",
      "/ai?action=memory-query&autoRun=1&memoryQuestion=%E7%AC%AC%E4%BA%8C%E4%B8%AA%E9%97%AE%E9%A2%98"
    );
    view.rerender(<AIAssistant />);

    await advancePastRouteAutoRunDelay();

    expect(mocks.streamAiText).toHaveBeenCalledTimes(1);
    expect(mocks.streamAiText).toHaveBeenCalledWith(
      expect.objectContaining({
        feature: "memory-query",
        question: "第二个问题",
      }),
      expect.any(Object)
    );
  });

  it("cancels a queued route auto-run when the route changes to plain ai before execution", async () => {
    vi.useFakeTimers();
    window.history.replaceState(
      {},
      "",
      "/ai?action=memory-query&autoRun=1&memoryQuestion=%E5%BA%94%E8%AF%A5%E5%8F%96%E6%B6%88"
    );

    const view = render(<AIAssistant />);

    window.history.replaceState({}, "", "/ai");
    view.rerender(<AIAssistant />);

    await advancePastRouteAutoRunDelay();

    expect(mocks.streamAiText).not.toHaveBeenCalled();
  });

  it("cancels an older queued route auto-run when replaced by an invalid auto-run", async () => {
    vi.useFakeTimers();
    window.history.replaceState(
      {},
      "",
      "/ai?action=memory-query&autoRun=1&memoryQuestion=%E6%97%A7%E9%97%AE%E9%A2%98"
    );

    const view = render(<AIAssistant />);

    window.history.replaceState({}, "", "/ai?action=memory-query&autoRun=1");
    view.rerender(<AIAssistant />);

    await advancePastRouteAutoRunDelay();

    expect(mocks.streamAiText).not.toHaveBeenCalled();
  });

  it("hydrates file workflow handoff params and re-consumes same-page file query changes", async () => {
    window.history.replaceState({}, "", "/ai?runId=run_job_1&fileId=12");

    const view = render(<AIAssistant />);

    await waitFor(() => {
      expect(
        screen.getByText("run-log").getAttribute("data-active-run-id")
      ).toBe("run_job_1");
      expect(
        screen.getByText("memory-file").getAttribute("data-selected-file-id")
      ).toBe("12");
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });

    window.history.replaceState({}, "", "/ai?runId=run_job_2&fileId=21");
    view.rerender(<AIAssistant />);

    await waitFor(() => {
      expect(
        screen.getByText("run-log").getAttribute("data-active-run-id")
      ).toBe("run_job_2");
      expect(
        screen.getByText("memory-file").getAttribute("data-selected-file-id")
      ).toBe("21");
    });
  });

  it("clears stale run and file route state when switching to an unrelated ai deep link", async () => {
    window.history.replaceState(
      {},
      "",
      "/ai?runId=run_job_1&fileId=12&filePrompt=%E6%80%BB%E7%BB%93%E9%99%84%E4%BB%B6&fileQuestion=%E8%BF%99%E4%BB%BD%E8%B5%84%E6%96%99%E8%A6%81%E5%81%9A%E4%BB%80%E4%B9%88"
    );

    const view = render(<AIAssistant />);

    await waitFor(() => {
      expect(
        screen.getByText("run-log").getAttribute("data-active-run-id")
      ).toBe("run_job_1");
      expect(
        screen.getByText("memory-file").getAttribute("data-selected-file-id")
      ).toBe("12");
      expect(
        screen.getByText("memory-file").getAttribute("data-file-prompt")
      ).toBe("总结附件");
      expect(
        screen.getByText("memory-file").getAttribute("data-file-question")
      ).toBe("这份资料要做什么");
    });

    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-automation-rules&automationRuleId=rule_list_1&automationRuleView=list"
    );
    view.rerender(<AIAssistant />);

    await waitFor(() => {
      expect(
        screen.getByText("run-log").getAttribute("data-active-run-id")
      ).toBe("");
      expect(
        screen.getByText("memory-file").getAttribute("data-selected-file-id")
      ).toBe("");
      expect(
        screen.getByText("memory-file").getAttribute("data-file-prompt")
      ).toBe("");
      expect(
        screen.getByText("memory-file").getAttribute("data-file-question")
      ).toBe("");
    });
  });

  it("auto-runs file analysis when the route uses the supported action and autoRun contract", async () => {
    window.history.replaceState(
      {},
      "",
      "/ai?fileId=12&action=file-analysis&autoRun=1&filePrompt=%20%E6%80%BB%E7%BB%93%E9%99%84%E4%BB%B6%20"
    );

    render(<AIAssistant />);

    await waitFor(() => {
      expect(
        screen.getByText("memory-file").getAttribute("data-selected-file-id")
      ).toBe("12");
    });

    await waitFor(() => {
      expect(mocks.streamAiText).toHaveBeenCalledWith(
        expect.objectContaining({
          feature: "file-analysis",
          fileId: 12,
          prompt: "总结附件",
        }),
        expect.any(Object)
      );
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
  });

  it("auto-runs reviews from supported quick-action deep links", async () => {
    mocks.streamAiText.mockImplementation(
      async (
        _input: unknown,
        callbacks?: {
          onDone?: (payload: { runId: string; summary: string }) => void;
        }
      ) => {
        callbacks?.onDone?.({
          runId: "run_review_1",
          summary: "review done",
        });
      }
    );
    window.history.replaceState(
      {},
      "",
      "/ai?action=review&autoRun=1&reviewPeriod=month&reviewFocus=%20%E7%9D%A1%E7%9C%A0%E6%81%A2%E5%A4%8D%20"
    );

    render(<AIAssistant />);

    await waitFor(() => {
      expect(mocks.streamAiText).toHaveBeenCalledWith(
        expect.objectContaining({
          feature: "review",
          period: "month",
          focus: "睡眠恢复",
        }),
        expect.any(Object)
      );
    });
    await waitFor(() => {
      expect(
        screen.getByText("run-log").getAttribute("data-active-run-id")
      ).toBe("run_review_1");
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
  });

  it("auto-runs review deep links with the default week period and no empty focus payload", async () => {
    window.history.replaceState({}, "", "/ai?action=review&autoRun=1");

    render(<AIAssistant />);

    await waitFor(() => {
      expect(mocks.streamAiText).toHaveBeenCalledWith(
        expect.objectContaining({
          feature: "review",
          period: "week",
        }),
        expect.any(Object)
      );
    });
    expect(mocks.streamAiText.mock.calls[0]?.[0]).not.toMatchObject({
      focus: "",
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
  });

  it("auto-runs inbox previews from supported quick-action deep links", async () => {
    window.history.replaceState(
      {},
      "",
      "/ai?action=inbox-preview&autoRun=1&draftText=%20%E4%BB%8A%E5%A4%A9%E5%AE%8C%E6%88%90%E4%BA%86%E5%A4%8D%E7%9B%98%20"
    );

    render(<AIAssistant />);

    await waitFor(() => {
      expect(mocks.previewInboxMutateAsync).toHaveBeenCalledWith({
        text: "今天完成了复盘",
      });
    });
    await waitFor(() => {
      expect(
        screen.getByText("run-log").getAttribute("data-active-run-id")
      ).toBe("run_inbox_preview_1");
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
  });

  it("auto-runs planning previews from supported quick-action deep links", async () => {
    window.history.replaceState(
      {},
      "",
      "/ai?action=planning&autoRun=1&planHorizon=week&planGoal=%20%E6%A2%B3%E7%90%86%E9%A1%B9%E7%9B%AE%20"
    );

    render(<AIAssistant />);

    await waitFor(() => {
      expect(mocks.generatePlanMutateAsync).toHaveBeenCalledWith({
        goal: "梳理项目",
        horizon: "week",
      });
    });
    await waitFor(() => {
      expect(
        screen.getByText("run-log").getAttribute("data-active-run-id")
      ).toBe("run_planning_1");
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
  });

  it("auto-runs memory queries from supported quick-action deep links", async () => {
    window.history.replaceState(
      {},
      "",
      "/ai?action=memory-query&autoRun=1&memoryQuestion=%20%E6%88%91%E6%9C%80%E8%BF%91%E7%9A%84%E5%8F%98%E5%8C%96%3F%20"
    );

    render(<AIAssistant />);

    await waitFor(() => {
      expect(mocks.streamAiText).toHaveBeenCalledWith(
        expect.objectContaining({
          feature: "memory-query",
          question: "我最近的变化?",
        }),
        expect.any(Object)
      );
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
  });

  it("auto-runs AI alerts from supported quick-action deep links", async () => {
    window.history.replaceState({}, "", "/ai?action=alerts&autoRun=1");

    render(<AIAssistant />);

    await waitFor(() => {
      expect(mocks.streamAiText).toHaveBeenCalledWith(
        expect.objectContaining({
          feature: "alerts",
        }),
        expect.any(Object)
      );
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
  });

  it("auto-runs workflow previews from supported quick-action deep links", async () => {
    window.history.replaceState(
      {},
      "",
      "/ai?action=workflow&autoRun=1&workflowPeriod=week&workflowHorizon=week&workflowObjective=%20%E6%81%A2%E5%A4%8D%E8%8A%82%E5%A5%8F%20"
    );

    render(<AIAssistant />);

    await waitFor(() => {
      expect(mocks.runWorkflowMutateAsync).toHaveBeenCalledWith({
        objective: "恢复节奏",
        period: "week",
        horizon: "week",
      });
    });
    await waitFor(() => {
      expect(
        screen.getByText("run-log").getAttribute("data-active-run-id")
      ).toBe("run_workflow_1");
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
  });

  it("auto-runs file record previews from supported quick-action deep links", async () => {
    window.history.replaceState(
      {},
      "",
      "/ai?fileId=12&action=file-record-preview&autoRun=1&filePrompt=%20%E7%94%9F%E6%88%90%E9%A1%B9%E7%9B%AE%E8%AE%B0%E5%BD%95%20"
    );

    render(<AIAssistant />);

    await waitFor(() => {
      expect(
        screen.getByText("memory-file").getAttribute("data-selected-file-id")
      ).toBe("12");
    });

    await waitFor(() => {
      expect(mocks.previewFileRecordsMutateAsync).toHaveBeenCalledWith({
        fileId: 12,
        prompt: "生成项目记录",
      });
    });
    await waitFor(() => {
      expect(
        screen.getByText("run-log").getAttribute("data-active-run-id")
      ).toBe("run_file_records_1");
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
  });

  it("auto-runs file queries from supported quick-action deep links", async () => {
    window.history.replaceState(
      {},
      "",
      "/ai?fileId=12&action=file-query&autoRun=1&fileQuestion=%20%E8%BF%99%E4%BB%BD%E8%B5%84%E6%96%99%E8%A6%81%E5%81%9A%E4%BB%80%E4%B9%88%3F%20"
    );

    render(<AIAssistant />);

    await waitFor(() => {
      expect(
        screen.getByText("memory-file").getAttribute("data-selected-file-id")
      ).toBe("12");
    });

    await waitFor(() => {
      expect(mocks.streamAiText).toHaveBeenCalledWith(
        expect.objectContaining({
          feature: "file-query",
          fileId: 12,
          question: "这份资料要做什么?",
        }),
        expect.any(Object)
      );
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
  });

  it("auto-runs file workflows from supported quick-action deep links", async () => {
    window.history.replaceState(
      {},
      "",
      "/ai?fileId=12&action=file-workflow&autoRun=1&filePrompt=%20%E7%94%9F%E6%88%90%E6%89%A7%E8%A1%8C%E8%AE%A1%E5%88%92%20"
    );

    render(<AIAssistant />);

    await waitFor(() => {
      expect(
        screen.getByText("memory-file").getAttribute("data-selected-file-id")
      ).toBe("12");
    });

    await waitFor(() => {
      expect(mocks.runFileWorkflowMutateAsync).toHaveBeenCalledWith({
        fileId: 12,
        prompt: "生成执行计划",
      });
    });
    await waitFor(() => {
      expect(
        screen.getByText("run-log").getAttribute("data-active-run-id")
      ).toBe("run_file_workflow_1");
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
  });

  it("does not auto-run planning when the route omits a goal", async () => {
    vi.useFakeTimers();
    window.history.replaceState(
      {},
      "",
      "/ai?action=planning&autoRun=1&planHorizon=week"
    );

    render(<AIAssistant />);

    await advancePastRouteAutoRunDelay();

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
    expect(mocks.generatePlanMutateAsync).not.toHaveBeenCalled();
  });

  it("does not auto-run memory query when the route omits a question", async () => {
    vi.useFakeTimers();
    window.history.replaceState({}, "", "/ai?action=memory-query&autoRun=1");

    render(<AIAssistant />);

    await advancePastRouteAutoRunDelay();

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
    expect(mocks.streamAiText).not.toHaveBeenCalled();
  });

  it("does not auto-run workflow when the route omits an objective", async () => {
    vi.useFakeTimers();
    window.history.replaceState(
      {},
      "",
      "/ai?action=workflow&autoRun=1&workflowPeriod=week&workflowHorizon=week"
    );

    render(<AIAssistant />);

    await advancePastRouteAutoRunDelay();

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
    expect(mocks.runWorkflowMutateAsync).not.toHaveBeenCalled();
  });

  it("does not auto-run inbox previews when the route omits draft text", async () => {
    vi.useFakeTimers();
    window.history.replaceState({}, "", "/ai?action=inbox-preview&autoRun=1");

    render(<AIAssistant />);

    await advancePastRouteAutoRunDelay();

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
    expect(mocks.previewInboxMutateAsync).not.toHaveBeenCalled();
  });

  it("does not auto-run file record previews when the route omits a file id", async () => {
    vi.useFakeTimers();
    window.history.replaceState(
      {},
      "",
      "/ai?action=file-record-preview&autoRun=1&filePrompt=%E7%94%9F%E6%88%90%E8%AE%B0%E5%BD%95"
    );

    render(<AIAssistant />);

    await advancePastRouteAutoRunDelay();

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
    expect(mocks.previewFileRecordsMutateAsync).not.toHaveBeenCalled();
  });

  it("does not auto-run file queries when the route omits a question", async () => {
    vi.useFakeTimers();
    window.history.replaceState(
      {},
      "",
      "/ai?fileId=12&action=file-query&autoRun=1"
    );

    render(<AIAssistant />);

    expect(
      screen.getByText("memory-file").getAttribute("data-selected-file-id")
    ).toBe("12");
    await advancePastRouteAutoRunDelay();

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
    expect(mocks.streamAiText).not.toHaveBeenCalled();
  });

  it("does not auto-run file workflows when the route omits a file id", async () => {
    vi.useFakeTimers();
    window.history.replaceState(
      {},
      "",
      "/ai?action=file-workflow&autoRun=1&filePrompt=%E7%94%9F%E6%88%90%E6%89%A7%E8%A1%8C%E8%AE%A1%E5%88%92"
    );

    render(<AIAssistant />);

    await advancePastRouteAutoRunDelay();

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
    expect(mocks.runFileWorkflowMutateAsync).not.toHaveBeenCalled();
  });

  it("does not auto-run file analysis when autoRun incorrectly carries the action name", async () => {
    vi.useFakeTimers();
    window.history.replaceState({}, "", "/ai?fileId=12&autoRun=file-analysis");

    render(<AIAssistant />);

    expect(
      screen.getByText("memory-file").getAttribute("data-selected-file-id")
    ).toBe("12");
    await advancePastRouteAutoRunDelay();

    expect(mocks.setLocation).toHaveBeenCalledWith("/ai", { replace: true });
    expect(mocks.streamAiText).not.toHaveBeenCalled();
  });

  it("marks the active approval preview notification as read when opening the inbox", async () => {
    mocks.runs = [
      {
        id: "run_preview_1",
        feature: "planning",
        status: "preview_ready",
        createdAt: "2026-04-18T02:00:00.000Z",
        updatedAt: "2026-04-18T02:00:00.000Z",
        confirmedAt: null,
        undoneAt: null,
        inputText: "",
        summary: "待审批项目规划",
        warnings: [],
        followUpQuestions: [],
        artifacts: [],
        operations: [],
        appliedOperations: [],
        responseText: "",
        error: null,
        provider: {
          providerType: "openai-responses",
          providerLabel: "OpenAI",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
        },
      },
    ];
    mocks.notificationStateRaw = serializeNotificationCenterState({
      readIds: [],
    });
    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-approval-inbox&runId=run_preview_1"
    );

    render(<AIAssistant />);

    await waitFor(() => {
      expect(mocks.settingsGetSetData).toHaveBeenCalledWith(
        { key: "notification-center-state-v1" },
        serializeNotificationCenterState({
          readIds: ["approval:run_preview_1"],
        })
      );
      expect(mocks.settingsSetMutate).toHaveBeenCalledWith({
        key: "notification-center-state-v1",
        value: serializeNotificationCenterState({
          readIds: ["approval:run_preview_1"],
        }),
      });
    });
  });

  it("cleans stale run-log presets through the assistant settings workflow", async () => {
    mocks.settingsValuesByKey[AI_RUN_LOG_PRESETS_KEY] =
      serializeAiRunLogPresets([
        {
          id: "preset-stale",
          label: "旧规划失败",
          sourceLabel: "计划生成",
          sourceType: "route-scope",
          pinned: false,
          usageCount: 1,
          lastOpenedAt: "2026-04-01T00:00:00.000Z",
          searchText: "timeout",
          feature: "planning",
          status: "failed",
          providerType: "openai-responses",
          routeScope: "planning",
          scope: "has-error",
          createdAt: "2026-04-01T00:00:00.000Z",
          updatedAt: "2026-04-01T00:00:00.000Z",
        },
        {
          id: "preset-provider",
          label: "Provider 失败 · OpenAI",
          sourceLabel: "OpenAI",
          sourceType: "provider-health",
          pinned: true,
          usageCount: 5,
          lastOpenedAt: "2026-05-04T08:05:00.000Z",
          searchText: "供应商超时",
          feature: "all",
          status: "failed",
          providerType: "openai-responses",
          routeScope: "all",
          scope: "all",
          createdAt: "2026-05-04T08:00:00.000Z",
          updatedAt: "2026-05-04T08:00:00.000Z",
        },
      ]);

    render(<AIAssistant />);

    fireEvent.click(
      screen.getByRole("button", { name: "cleanup-stale-run-log-presets" })
    );

    expect(mocks.settingsGetSetData).toHaveBeenLastCalledWith(
      { key: AI_RUN_LOG_PRESETS_KEY },
      expect.not.stringContaining("旧规划失败")
    );
    expect(mocks.settingsSetMutate).toHaveBeenLastCalledWith({
      key: AI_RUN_LOG_PRESETS_KEY,
      value: expect.not.stringContaining("旧规划失败"),
    });
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "已清理 1 个长期未用的运行日志预设，已定位到维护结果"
    );
  });

  it("merges duplicate run-log presets through the assistant settings workflow", async () => {
    mocks.settingsValuesByKey[AI_RUN_LOG_PRESETS_KEY] =
      serializeAiRunLogPresets([
        {
          id: "preset-provider",
          label: "Provider 失败 · OpenAI",
          sourceLabel: "OpenAI",
          sourceType: "provider-health",
          pinned: true,
          usageCount: 5,
          lastOpenedAt: "2026-05-04T08:05:00.000Z",
          searchText: "供应商超时",
          feature: "all",
          status: "failed",
          providerType: "openai-responses",
          routeScope: "all",
          scope: "all",
          createdAt: "2026-05-04T08:00:00.000Z",
          updatedAt: "2026-05-04T08:00:00.000Z",
        },
        {
          id: "preset-provider-copy",
          label: "OpenAI 失败副本",
          sourceLabel: null,
          sourceType: "manual",
          pinned: false,
          usageCount: 2,
          lastOpenedAt: "2026-05-03T08:05:00.000Z",
          searchText: "供应商超时",
          feature: "all",
          status: "failed",
          providerType: "openai-responses",
          routeScope: "all",
          scope: "all",
          createdAt: "2026-05-03T08:00:00.000Z",
          updatedAt: "2026-05-03T08:00:00.000Z",
        },
      ]);

    render(<AIAssistant />);

    fireEvent.click(
      screen.getByRole("button", { name: "merge-duplicate-run-log-presets" })
    );

    expect(mocks.settingsGetSetData).toHaveBeenLastCalledWith(
      { key: AI_RUN_LOG_PRESETS_KEY },
      expect.stringContaining('"usageCount":7')
    );
    expect(mocks.settingsSetMutate).toHaveBeenLastCalledWith({
      key: AI_RUN_LOG_PRESETS_KEY,
      value: expect.stringContaining('"usageCount":7'),
    });
    const lastSerialized = String(
      mocks.settingsSetMutate.mock.calls.at(-1)?.[0]?.value ?? ""
    );
    expect(lastSerialized).not.toContain("OpenAI 失败副本");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "已合并 1 个重复运行日志预设，已定位到维护结果"
    );
  });

  it("does not rewrite notification state when the active approval preview is already read", async () => {
    mocks.runs = [
      {
        id: "run_preview_1",
        feature: "planning",
        status: "preview_ready",
        createdAt: "2026-04-18T02:00:00.000Z",
        updatedAt: "2026-04-18T02:00:00.000Z",
        confirmedAt: null,
        undoneAt: null,
        inputText: "",
        summary: "待审批项目规划",
        warnings: [],
        followUpQuestions: [],
        artifacts: [],
        operations: [],
        appliedOperations: [],
        responseText: "",
        error: null,
        provider: {
          providerType: "openai-responses",
          providerLabel: "OpenAI",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
        },
      },
    ];
    mocks.notificationStateRaw = serializeNotificationCenterState({
      readIds: ["approval:run_preview_1"],
    });
    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-approval-inbox&runId=run_preview_1"
    );

    render(<AIAssistant />);

    await waitFor(() => {
      expect(
        screen.getByTestId("approval-inbox").getAttribute("data-active-run-id")
      ).toBe("run_preview_1");
    });

    expect(mocks.settingsGetSetData).not.toHaveBeenCalled();
    expect(mocks.settingsSetMutate).not.toHaveBeenCalled();
  });

  it("opens the saved custom record after persisting a structured AI memory run", async () => {
    mocks.runs = [
      {
        id: "run_memory_followup_1",
        feature: "memory-query",
        status: "completed",
        createdAt: "2026-05-01T09:30:00.000Z",
        updatedAt: "2026-05-01T09:31:00.000Z",
        confirmedAt: null,
        undoneAt: null,
        inputText: [
          "请复查我最近 AI 计划的执行证据，判断计划是否真的被推进，并给出下一步修正建议。",
          "计划：AI 周计划（2026-05-01）",
          "执行状态：active",
          "证据质量：partial，评分 70，对齐率 50%。",
          "后续记录：2 条，其中对齐 1 条，未匹配 1 条。",
          "计划信号：project、backend",
          "匹配信号：project",
        ].join("\n"),
        summary: "计划执行证据部分对齐。",
        warnings: [],
        followUpQuestions: [],
        artifacts: [],
        operations: [],
        appliedOperations: [],
        responseText: "今天先补一条后端验证记录。",
        error: null,
        provider: {
          providerType: "openai-responses",
          providerLabel: "OpenAI",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
        },
      },
    ];

    render(<AIAssistant />);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "save-structured-memory-run" })
      ).toBeTruthy();
    });

    fireEvent.click(
      screen.getByRole("button", { name: "save-structured-memory-run" })
    );

    await waitFor(() => {
      expect(mocks.customRecordAddMutateAsync).toHaveBeenCalledTimes(1);
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/records?recordId=77");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "已保存结构化记录：AI 计划复查 2026-05-01，正在打开记录"
    );
  });

  it("opens the saved custom record after saving a preview run as a plain record", async () => {
    mocks.runs = [
      {
        id: "run_preview_1",
        feature: "planning",
        status: "preview_ready",
        createdAt: "2026-05-02T10:00:00.000Z",
        updatedAt: "2026-05-02T10:00:00.000Z",
        confirmedAt: null,
        undoneAt: null,
        inputText: "规划目标：推进项目目标页",
        summary: "待审批项目规划",
        warnings: [],
        followUpQuestions: [],
        artifacts: [],
        operations: [],
        appliedOperations: [],
        responseText: "整理本周目标页收口动作。",
        error: null,
        provider: {
          providerType: "openai-responses",
          providerLabel: "OpenAI",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
        },
      },
    ];
    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-approval-inbox&runId=run_preview_1"
    );

    render(<AIAssistant />);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "save-preview-run" })
      ).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "save-preview-run" }));

    await waitFor(() => {
      expect(mocks.saveRunAsRecordMutateAsync).toHaveBeenCalledTimes(1);
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/records?recordId=78");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "已保存到自定义记录：AI 草稿存档，正在打开记录"
    );
  });

  it("opens the saved custom record after saving preview artifact content", async () => {
    mocks.customRecordAddMutateAsync.mockResolvedValueOnce({ id: 88 });
    mocks.runs = [
      {
        id: "run_preview_1",
        feature: "planning",
        status: "preview_ready",
        createdAt: "2026-05-02T10:00:00.000Z",
        updatedAt: "2026-05-02T10:00:00.000Z",
        confirmedAt: null,
        undoneAt: null,
        inputText: "规划目标：推进项目目标页",
        summary: "待审批项目规划",
        warnings: [],
        followUpQuestions: [],
        artifacts: [],
        operations: [],
        appliedOperations: [],
        responseText: "整理本周目标页收口动作。",
        error: null,
        provider: {
          providerType: "openai-responses",
          providerLabel: "OpenAI",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
        },
      },
    ];
    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-approval-inbox&runId=run_preview_1"
    );

    render(<AIAssistant />);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "save-preview-artifact" })
      ).toBeTruthy();
    });

    fireEvent.click(
      screen.getByRole("button", { name: "save-preview-artifact" })
    );

    await waitFor(() => {
      expect(mocks.customRecordAddMutateAsync).toHaveBeenCalledTimes(1);
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/records?recordId=88");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "步骤内容已保存到自定义记录：AI 规划 · 步骤草稿，正在打开记录"
    );
  });

  it("keeps the pending preview in view after updating a draft", async () => {
    mocks.runs = [
      {
        id: "run_preview_1",
        feature: "planning",
        status: "preview_ready",
        createdAt: "2026-05-02T10:00:00.000Z",
        updatedAt: "2026-05-02T10:00:00.000Z",
        confirmedAt: null,
        undoneAt: null,
        inputText: "规划目标：推进项目目标页",
        summary: "待审批项目规划",
        warnings: [],
        followUpQuestions: [],
        artifacts: [],
        operations: [],
        appliedOperations: [],
        responseText: "整理本周目标页收口动作。",
        error: null,
        provider: {
          providerType: "openai-responses",
          providerLabel: "OpenAI",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
        },
      },
    ];
    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-approval-inbox&runId=run_preview_1"
    );

    render(<AIAssistant />);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "update-preview-run" })
      ).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "update-preview-run" }));

    await waitFor(() => {
      expect(mocks.updatePreviewRunMutateAsync).toHaveBeenCalledTimes(1);
      expect(
        screen.getByText("run-log").getAttribute("data-active-run-id")
      ).toBe("run_preview_1");
    });
    expect(mocks.scrolledElementIds).toContain("ai-pending-preview");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "草稿已更新，已定位到草稿"
    );
  });

  it("opens the written result after confirming a preview draft", async () => {
    mocks.runs = [
      {
        id: "run_preview_1",
        feature: "planning",
        status: "preview_ready",
        createdAt: "2026-05-02T10:00:00.000Z",
        updatedAt: "2026-05-02T10:00:00.000Z",
        confirmedAt: null,
        undoneAt: null,
        inputText: "规划目标：推进项目目标页",
        summary: "待审批项目规划",
        warnings: [],
        followUpQuestions: [],
        artifacts: [],
        operations: [],
        appliedOperations: [],
        responseText: "整理本周目标页收口动作。",
        error: null,
        provider: {
          providerType: "openai-responses",
          providerLabel: "OpenAI",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
        },
      },
    ];
    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-approval-inbox&runId=run_preview_1"
    );

    render(<AIAssistant />);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "confirm-preview-run" })
      ).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "confirm-preview-run" }));

    await waitFor(() => {
      expect(mocks.confirmRunMutateAsync).toHaveBeenCalledWith({
        runId: "run_preview_1",
        selectedOperationIndexes: [0],
      });
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/records?recordId=123");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "AI 草稿已写入系统，正在打开结果"
    );
  });

  it("keeps the next preview in view when confirming and opening the next draft", async () => {
    mocks.runs = [
      {
        id: "run_preview_1",
        feature: "planning",
        status: "preview_ready",
        createdAt: "2026-05-02T10:00:00.000Z",
        updatedAt: "2026-05-02T10:00:00.000Z",
        confirmedAt: null,
        undoneAt: null,
        inputText: "规划目标：推进项目目标页",
        summary: "待审批项目规划",
        warnings: [],
        followUpQuestions: [],
        artifacts: [],
        operations: [],
        appliedOperations: [],
        responseText: "整理本周目标页收口动作。",
        error: null,
        provider: {
          providerType: "openai-responses",
          providerLabel: "OpenAI",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
        },
      },
      {
        id: "run_preview_2",
        feature: "planning",
        status: "preview_ready",
        createdAt: "2026-05-02T10:01:00.000Z",
        updatedAt: "2026-05-02T10:01:00.000Z",
        confirmedAt: null,
        undoneAt: null,
        inputText: "规划目标：补测试",
        summary: "第二份待审批草稿",
        warnings: [],
        followUpQuestions: [],
        artifacts: [],
        operations: [],
        appliedOperations: [],
        responseText: "继续整理后续测试。",
        error: null,
        provider: {
          providerType: "openai-responses",
          providerLabel: "OpenAI",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
        },
      },
    ];
    window.history.replaceState(
      {},
      "",
      "/ai?section=ai-approval-inbox&runId=run_preview_1"
    );

    render(<AIAssistant />);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "confirm-preview-and-open-next" })
      ).toBeTruthy();
    });

    mocks.setLocation.mockClear();
    fireEvent.click(
      screen.getByRole("button", { name: "confirm-preview-and-open-next" })
    );

    await waitFor(() => {
      expect(mocks.confirmRunMutateAsync).toHaveBeenCalledWith({
        runId: "run_preview_1",
        selectedOperationIndexes: [0],
      });
      expect(
        screen.getByTestId("approval-inbox").getAttribute("data-active-run-id")
      ).toBe("run_preview_2");
    });

    expect(mocks.setLocation).not.toHaveBeenCalled();
    expect(mocks.scrolledElementIds).toContain("ai-pending-preview");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "AI 草稿已写入系统，已打开下一份草稿"
    );
  });

  it("opens the written result after batch-confirming a single preview draft", async () => {
    render(<AIAssistant />);

    fireEvent.click(screen.getByRole("button", { name: "confirm-batch-runs" }));

    await waitFor(() => {
      expect(mocks.confirmRunsBatchMutateAsync).toHaveBeenCalledWith({
        runIds: ["run_preview_1"],
      });
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/records?recordId=123");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "已批量写入 1 份草稿，共 1 条操作，正在打开结果"
    );
  });

  it("opens the saved file after saving run log artifact content as an attachment", async () => {
    render(<AIAssistant />);

    fireEvent.click(
      screen.getByRole("button", { name: "save-run-log-artifact-file" })
    );

    await waitFor(() => {
      expect(mocks.fileUploadMutateAsync).toHaveBeenCalledTimes(1);
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/files?fileId=91");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "步骤内容已保存为文件附件，正在打开文件"
    );
  });

  it("opens the records list after batch-saving assistant runs as records", async () => {
    render(<AIAssistant />);

    fireEvent.click(
      screen.getByRole("button", { name: "save-batch-runs-as-records" })
    );

    await waitFor(() => {
      expect(mocks.batchSaveRunsAsRecordsMutateAsync).toHaveBeenCalledTimes(1);
    });

    expect(mocks.setLocation).toHaveBeenCalledWith("/records");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "已批量保存 2 份记录，正在打开记录列表"
    );
  });
});
