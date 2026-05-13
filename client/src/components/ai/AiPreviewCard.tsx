import { useEffect, useState } from "react";
import type { AiPreview, AiRunRecord } from "@shared/ai";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { AiCalloutPanel } from "@/components/ai/AiCalloutPanel";
import { AiSectionPanel } from "@/components/ai/AiSectionPanel";
import { toast } from "sonner";
import { CheckCheck, NotebookPen, Save, SkipForward } from "lucide-react";
import {
  formatFeatureLabel,
  formatOperationKindLabel,
  formatRunStatus,
  getRunStatusTone,
  getTodayDateString,
} from "@/lib/aiDisplay";
import { AiPreviewOperationEditor } from "./AiPreviewOperationEditor";

type AiPreviewCardProps = {
  run: AiRunRecord;
  isUpdating: boolean;
  isConfirming: boolean;
  isSavingRun: boolean;
  isSavingArtifact: boolean;
  isSavingWorkspaceAsset: boolean;
  canSavePromptPreset: boolean;
  canSaveRunRecipe: boolean;
  previewQueuePosition: number;
  previewQueueTotal: number;
  previewQueueRemaining: number;
  nextPreview: AiRunRecord | null;
  hasNextPreview: boolean;
  onUpdatePreview: (input: {
    runId: string;
    preview: AiPreview;
  }) => Promise<unknown>;
  onConfirmRun: (input: {
    runId: string;
    selectedOperationIndexes: number[];
  }) => Promise<unknown>;
  onSaveRun: (runId: string, fallbackTitle: string) => Promise<unknown>;
  onSaveArtifact: (
    run: AiRunRecord,
    title: string,
    content: string
  ) => Promise<unknown>;
  onConfirmAndOpenNext: (input: {
    runId: string;
    selectedOperationIndexes: number[];
  }) => Promise<unknown>;
  onSkipToNext: () => void;
  onSaveRunRecipe: (run: AiRunRecord) => Promise<unknown> | unknown;
  onSavePromptPreset: (run: AiRunRecord) => Promise<unknown> | unknown;
  onSavePreviewTemplate: (input: {
    run: AiRunRecord;
    selectedOperationIndexes: number[];
    preview: AiPreview;
  }) => Promise<unknown> | unknown;
  onHide: () => void;
};

function clonePreviewOperations(operations: AiPreview["operations"]) {
  return JSON.parse(JSON.stringify(operations)) as AiPreview["operations"];
}

function buildEditablePreview(
  run: Pick<
    AiRunRecord,
    "summary" | "warnings" | "followUpQuestions" | "operations"
  >,
  operations = run.operations
): AiPreview {
  return {
    summary: run.summary,
    warnings: run.warnings,
    followUpQuestions: run.followUpQuestions,
    operations,
  };
}

export function AiPreviewCard({
  run,
  isUpdating,
  isConfirming,
  isSavingRun,
  isSavingArtifact,
  isSavingWorkspaceAsset,
  canSavePromptPreset,
  canSaveRunRecipe,
  previewQueuePosition,
  previewQueueTotal,
  previewQueueRemaining,
  nextPreview,
  hasNextPreview,
  onUpdatePreview,
  onConfirmRun,
  onSaveRun,
  onSaveArtifact,
  onConfirmAndOpenNext,
  onSkipToNext,
  onSaveRunRecipe,
  onSavePromptPreset,
  onSavePreviewTemplate,
  onHide,
}: AiPreviewCardProps) {
  const [selectedPreviewIndexes, setSelectedPreviewIndexes] = useState<
    number[]
  >(() => run.operations.map((_operation, index) => index));
  const [expandedPreviewGroups, setExpandedPreviewGroups] = useState<string[]>(
    () => Array.from(new Set(run.operations.map(operation => operation.kind)))
  );
  const [expandedPreviewArtifacts, setExpandedPreviewArtifacts] = useState<
    string[]
  >(() => run.artifacts.map((_artifact, index) => `preview-artifact-${index}`));
  const [previewOperationDrafts, setPreviewOperationDrafts] = useState<
    AiPreview["operations"]
  >(() => clonePreviewOperations(run.operations));
  const [editingPreviewJson, setEditingPreviewJson] = useState(false);
  const [previewEditorText, setPreviewEditorText] = useState("");

  useEffect(() => {
    setSelectedPreviewIndexes(current => {
      const next = current.filter(index => index < run.operations.length);
      return next.length > 0
        ? next
        : run.operations.map((_operation, index) => index);
    });
    setPreviewOperationDrafts(clonePreviewOperations(run.operations));
  }, [run.id, run.updatedAt, run.operations.length]);

  useEffect(() => {
    setExpandedPreviewGroups(
      Array.from(new Set(run.operations.map(operation => operation.kind)))
    );
  }, [run.id, run.updatedAt]);

  useEffect(() => {
    setExpandedPreviewArtifacts(
      run.artifacts.map((_artifact, index) => `preview-artifact-${index}`)
    );
  }, [run.id, run.updatedAt, run.artifacts.length]);

  const hasPendingFieldEdits =
    JSON.stringify(previewOperationDrafts) !== JSON.stringify(run.operations);

  const previewOperationGroups = (() => {
    const groups = new Map<
      string,
      {
        kind: string;
        label: string;
        items: Array<{
          index: number;
          draftOperation: AiPreview["operations"][number];
          isDraftChanged: boolean;
        }>;
      }
    >();

    run.operations.forEach((operation, index) => {
      const draftOperation = previewOperationDrafts[index] ?? operation;
      const group = groups.get(operation.kind) ?? {
        kind: operation.kind,
        label: formatOperationKindLabel(operation.kind),
        items: [],
      };
      group.items.push({
        index,
        draftOperation,
        isDraftChanged:
          JSON.stringify(draftOperation) !== JSON.stringify(operation),
      });
      groups.set(operation.kind, group);
    });

    return Array.from(groups.values());
  })();

  const openPreviewEditor = () => {
    setPreviewEditorText(
      JSON.stringify(buildEditablePreview(run, previewOperationDrafts), null, 2)
    );
    setEditingPreviewJson(true);
  };

  const handleSavePreviewEdit = async () => {
    let parsed: AiPreview;
    try {
      parsed = JSON.parse(previewEditorText) as AiPreview;
    } catch {
      toast.error("草稿 JSON 解析失败");
      return;
    }

    await onUpdatePreview({
      runId: run.id,
      preview: parsed,
    });
    setEditingPreviewJson(false);
  };

  const updateDraftOperation = (
    index: number,
    updater: (
      operation: AiPreview["operations"][number]
    ) => AiPreview["operations"][number]
  ) => {
    setPreviewOperationDrafts(current =>
      current.map((operation, itemIndex) =>
        itemIndex === index ? updater(operation) : operation
      )
    );
  };

  const handleRemovePreviewOperation = async (index: number) => {
    const nextOperations = previewOperationDrafts.filter(
      (_operation, itemIndex) => itemIndex !== index
    );
    await onUpdatePreview({
      runId: run.id,
      preview: buildEditablePreview(run, nextOperations),
    });
  };

  const handleSaveFieldEdits = async () => {
    await onUpdatePreview({
      runId: run.id,
      preview: buildEditablePreview(run, previewOperationDrafts),
    });
  };

  const togglePreviewSelection = (index: number, checked: boolean) => {
    setSelectedPreviewIndexes(current => {
      if (checked) {
        return current.includes(index)
          ? current
          : [...current, index].sort((left, right) => left - right);
      }
      return current.filter(item => item !== index);
    });
  };

  const setPreviewGroupSelection = (indexes: number[], checked: boolean) => {
    setSelectedPreviewIndexes(current => {
      const next = new Set(current);
      for (const index of indexes) {
        if (checked) {
          next.add(index);
        } else {
          next.delete(index);
        }
      }
      return Array.from(next).sort((left, right) => left - right);
    });
  };

  return (
    <Card className="glass-card border-0">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <CheckCheck size={18} className="text-emerald-500" />
              待确认草稿
            </CardTitle>
            <Badge variant="outline">{formatFeatureLabel(run.feature)}</Badge>
          </div>
          <Badge className={getRunStatusTone(run.status)}>
            {formatRunStatus(run.status)}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 pb-5">
        <AiSectionPanel title="AI 总结">
          <p className="text-sm text-muted-foreground">
            {run.summary || "模型返回了草稿，但没有给出额外总结。"}
          </p>
        </AiSectionPanel>

        {previewQueueTotal > 0 ? (
          <AiCalloutPanel
            title={
              <span className="text-sky-900 dark:text-sky-200">审批队列</span>
            }
            description={
              <>
                当前第 {previewQueuePosition} / {previewQueueTotal}{" "}
                份，后面还有 {previewQueueRemaining} 份待处理。
              </>
            }
            actions={
              nextPreview ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={onSkipToNext}
                  disabled={
                    isUpdating ||
                    isConfirming ||
                    isSavingRun ||
                    hasPendingFieldEdits ||
                    editingPreviewJson
                  }
                >
                  <SkipForward />
                  跳过到下一个
                </Button>
              ) : null
            }
            className="rounded-xl border border-sky-200 bg-sky-50/70 p-4 text-xs text-sky-800 dark:border-sky-900/40 dark:bg-sky-950/20 dark:text-sky-300"
          >
            <p className="text-xs text-sky-700 dark:text-sky-400">
              {nextPreview
                ? `下一条：${formatFeatureLabel(nextPreview.feature)}`
                : "当前已经是最后一份待审批草稿。"}
            </p>
          </AiCalloutPanel>
        ) : null}

        {run.artifacts.length > 0 ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-medium">步骤轨迹</p>
              <p className="text-xs text-muted-foreground">
                共 {run.artifacts.length} 段
              </p>
            </div>
            <Accordion
              type="multiple"
              value={expandedPreviewArtifacts}
              onValueChange={value =>
                setExpandedPreviewArtifacts(value as string[])
              }
              className="rounded-xl border border-border/60 bg-background/20 px-4"
            >
              {run.artifacts.map((artifact, index) => (
                <AccordionItem
                  key={`${artifact.title}-${index}`}
                  value={`preview-artifact-${index}`}
                >
                  <AccordionTrigger className="py-3 hover:no-underline">
                    <div className="flex flex-wrap items-center gap-2 text-left">
                      <span>{artifact.title}</span>
                      <Badge variant="outline">步骤 {index + 1}</Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-3 pb-4">
                    <pre className="whitespace-pre-wrap text-xs leading-6 text-muted-foreground">
                      {artifact.content}
                    </pre>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void onSaveArtifact(
                          run,
                          artifact.title,
                          artifact.content
                        )
                      }
                      disabled={isSavingArtifact}
                    >
                      <Save />
                      保存该步骤
                    </Button>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        ) : null}

        {run.warnings.length > 0 ? (
          <AiCalloutPanel
            title={
              <span className="text-amber-800 dark:text-amber-300">警告</span>
            }
          >
            <div className="space-y-2">
              {run.warnings.map((warning, index) => (
                <div
                  key={`${warning}-${index}`}
                  className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300"
                >
                  {warning}
                </div>
              ))}
            </div>
          </AiCalloutPanel>
        ) : null}

        {run.followUpQuestions.length > 0 ? (
          <AiCalloutPanel
            title="建议你补充的信息"
            className="rounded-lg border border-border/60 bg-background/40 p-3 text-sm text-muted-foreground"
          >
            <div className="space-y-2">
              {run.followUpQuestions.map((question, index) => (
                <div
                  key={`${question}-${index}`}
                  className="rounded-lg border border-border/60 bg-background/40 px-3 py-2 text-sm text-muted-foreground"
                >
                  {question}
                </div>
              ))}
            </div>
          </AiCalloutPanel>
        ) : null}

        {hasPendingFieldEdits ? (
          <AiCalloutPanel
            title={
              <span className="text-amber-800 dark:text-amber-300">
                未保存的字段修改
              </span>
            }
            description="当前有未保存的字段修改。请先保存字段修改，再执行确认写入或保存为记录。"
            className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300"
          />
        ) : null}

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium">将要执行的操作</p>
              {run.operations.length > 0 ? (
                <p className="text-xs text-muted-foreground mt-1">
                  已选择 {selectedPreviewIndexes.length} /{" "}
                  {run.operations.length} 条
                </p>
              ) : null}
            </div>
            {run.operations.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setSelectedPreviewIndexes(
                      run.operations.map((_operation, index) => index)
                    )
                  }
                  disabled={isUpdating}
                >
                  全选
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedPreviewIndexes([])}
                  disabled={isUpdating}
                >
                  清空
                </Button>
              </div>
            ) : null}
          </div>

          {run.operations.length === 0 ? (
            <div className="rounded-lg border border-border/60 bg-background/40 px-3 py-3 text-sm text-muted-foreground">
              当前草稿没有生成可写入的结构化操作。
            </div>
          ) : (
            <Accordion
              type="multiple"
              value={expandedPreviewGroups}
              onValueChange={value =>
                setExpandedPreviewGroups(value as string[])
              }
              className="rounded-xl border border-border/60 bg-background/20 px-4"
            >
              {previewOperationGroups.map(group => {
                const selectedCount = group.items.filter(item =>
                  selectedPreviewIndexes.includes(item.index)
                ).length;

                return (
                  <AccordionItem key={group.kind} value={group.kind}>
                    <AccordionTrigger className="py-3 hover:no-underline">
                      <div className="flex flex-wrap items-center gap-2 text-left">
                        <span>{group.label}</span>
                        <Badge variant="outline">{group.items.length} 条</Badge>
                        <span className="text-xs font-normal text-muted-foreground">
                          已选 {selectedCount}/{group.items.length}
                        </span>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="space-y-3 pb-4">
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setPreviewGroupSelection(
                              group.items.map(item => item.index),
                              true
                            )
                          }
                          disabled={isUpdating}
                        >
                          组选
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setPreviewGroupSelection(
                              group.items.map(item => item.index),
                              false
                            )
                          }
                          disabled={isUpdating}
                        >
                          组清空
                        </Button>
                      </div>

                      {group.items.map(item => (
                        <AiPreviewOperationEditor
                          key={`${group.kind}-${item.index}`}
                          index={item.index}
                          operation={item.draftOperation}
                          isSelected={selectedPreviewIndexes.includes(
                            item.index
                          )}
                          isDraftChanged={item.isDraftChanged}
                          isSaving={isUpdating}
                          onToggleSelected={checked =>
                            togglePreviewSelection(item.index, checked)
                          }
                          onRemove={() =>
                            void handleRemovePreviewOperation(item.index)
                          }
                          onUpdateDraft={updater =>
                            updateDraftOperation(item.index, updater)
                          }
                          onSaveFieldEdits={() => void handleSaveFieldEdits()}
                        />
                      ))}
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
            </Accordion>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={openPreviewEditor}
            disabled={isConfirming || isSavingRun || isUpdating}
          >
            <NotebookPen />
            编辑草稿 JSON
          </Button>
          <Button
            onClick={() =>
              void onConfirmRun({
                runId: run.id,
                selectedOperationIndexes: selectedPreviewIndexes,
              })
            }
            disabled={
              isConfirming ||
              isUpdating ||
              hasPendingFieldEdits ||
              selectedPreviewIndexes.length === 0
            }
          >
            <CheckCheck />
            {isConfirming
              ? "写入中..."
              : `确认写入所选项 (${selectedPreviewIndexes.length})`}
          </Button>
          {hasNextPreview ? (
            <Button
              variant="outline"
              onClick={() =>
                void onConfirmAndOpenNext({
                  runId: run.id,
                  selectedOperationIndexes: selectedPreviewIndexes,
                })
              }
              disabled={
                isConfirming ||
                isUpdating ||
                hasPendingFieldEdits ||
                selectedPreviewIndexes.length === 0
              }
            >
              <CheckCheck />
              确认并打开下一个
            </Button>
          ) : null}
          <Button
            variant="outline"
            onClick={() =>
              void onSaveRun(
                run.id,
                `${formatFeatureLabel(run.feature)} ${getTodayDateString()}`
              )
            }
            disabled={isSavingRun || isUpdating}
          >
            <Save />
            保存为记录
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              void onSavePreviewTemplate({
                run,
                selectedOperationIndexes: selectedPreviewIndexes,
                preview: buildEditablePreview(
                  run,
                  selectedPreviewIndexes
                    .map(index => previewOperationDrafts[index])
                    .filter(Boolean)
                ),
              })
            }
            disabled={
              isUpdating ||
              isSavingWorkspaceAsset ||
              selectedPreviewIndexes.length === 0
            }
          >
            <Save />
            保存所选为模板
          </Button>
          <Button
            variant="outline"
            onClick={() => void onSaveRunRecipe(run)}
            disabled={isSavingWorkspaceAsset || !canSaveRunRecipe}
          >
            <Save />
            保存为运行配方
          </Button>
          <Button
            variant="outline"
            onClick={() => void onSavePromptPreset(run)}
            disabled={isSavingWorkspaceAsset || !canSavePromptPreset}
          >
            <NotebookPen />
            保存输入为提示词
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setEditingPreviewJson(false);
              onHide();
            }}
            disabled={isConfirming || isSavingRun || isUpdating}
          >
            暂时收起
          </Button>
        </div>

        {editingPreviewJson ? (
          <AiSectionPanel
            title="编辑草稿 JSON"
            description="支持修改 `summary`、`warnings`、`followUpQuestions` 和 `operations`，保存后再确认写入。"
            className="space-y-3 rounded-xl border border-border/60 bg-background/40 p-4"
            bodyClassName="space-y-3"
          >
            <Textarea
              value={previewEditorText}
              onChange={event => setPreviewEditorText(event.target.value)}
              rows={18}
              className="font-mono text-xs leading-6"
            />
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => void handleSavePreviewEdit()}
                disabled={isUpdating}
              >
                <Save />
                {isUpdating ? "保存中..." : "保存草稿修改"}
              </Button>
              <Button
                variant="outline"
                onClick={() => setEditingPreviewJson(false)}
                disabled={isUpdating}
              >
                取消编辑
              </Button>
            </div>
          </AiSectionPanel>
        ) : null}
      </CardContent>
    </Card>
  );
}
