import * as React from "react";
import type { AiPlaybookAction } from "@/lib/aiActionRegistry";
import {
  AI_PLAYBOOK_CUSTOM_RECOMMENDATION_RULE_TEMPLATES,
  formatAiPlaybookCustomRecommendationRuleConditions,
  previewAiPlaybookCustomRecommendationRulesImport,
  serializeAiPlaybookCustomRecommendationRules,
  type AiPlaybookCustomRecommendationRule,
  type AiPlaybookCustomRecommendationRuleEvaluation,
  type AiPlaybookCustomRecommendationRuleInput,
} from "@/lib/aiRecommendationCustomRules";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type AiCustomRecommendationRulesPanelProps = {
  actions: AiPlaybookAction[];
  rules?: readonly AiPlaybookCustomRecommendationRule[];
  ruleEvaluations?: readonly AiPlaybookCustomRecommendationRuleEvaluation[];
  onUpsertRule?: (input: AiPlaybookCustomRecommendationRuleInput) => void;
  onToggleRule?: (ruleId: string) => void;
  onDeleteRule?: (ruleId: string) => void;
  onReplaceRules?: (rules: readonly AiPlaybookCustomRecommendationRule[]) => void;
  onMergeRules?: (rules: readonly AiPlaybookCustomRecommendationRule[]) => void;
};

const WEEKDAY_PRESETS = [
  { value: "all", label: "每天", weekdays: undefined },
  { value: "1", label: "仅周一", weekdays: [1] },
  { value: "5", label: "仅周五", weekdays: [5] },
  { value: "weekday", label: "工作日", weekdays: [1, 2, 3, 4, 5] },
  { value: "weekend", label: "周末", weekdays: [0, 6] },
] satisfies Array<{
  value: string;
  label: string;
  weekdays?: number[];
}>;

function splitRecordTypes(value: string) {
  return value
    .split(/[,，\n]/)
    .map(item => item.trim())
    .filter(Boolean);
}

function getWeekdayPreset(value: string) {
  return WEEKDAY_PRESETS.find(preset => preset.value === value);
}

function getEvaluationForRule(
  ruleId: string,
  evaluations: readonly AiPlaybookCustomRecommendationRuleEvaluation[]
) {
  return evaluations.find(evaluation => evaluation.ruleId === ruleId);
}

export function AiCustomRecommendationRulesPanel({
  actions,
  rules = [],
  ruleEvaluations = [],
  onUpsertRule,
  onToggleRule,
  onDeleteRule,
  onReplaceRules,
  onMergeRules,
}: AiCustomRecommendationRulesPanelProps) {
  const [customRuleActionId, setCustomRuleActionId] = React.useState("");
  const [customRuleLabel, setCustomRuleLabel] = React.useState("");
  const [customRuleScore, setCustomRuleScore] = React.useState("24");
  const [customRuleWeekdayPreset, setCustomRuleWeekdayPreset] =
    React.useState("all");
  const [customRuleRecordTypes, setCustomRuleRecordTypes] = React.useState("");
  const [customRuleMinRecentRecords, setCustomRuleMinRecentRecords] =
    React.useState("");
  const [importJson, setImportJson] = React.useState("");

  const actionOptions = actions.filter(action => !action.fallback);
  const validActionIds = actionOptions.map(action => action.id);
  const selectedActionId =
    customRuleActionId &&
    actionOptions.some(action => action.id === customRuleActionId)
      ? customRuleActionId
      : (actionOptions[0]?.id ?? "");
  const exportJson = React.useMemo(
    () =>
      serializeAiPlaybookCustomRecommendationRules(rules, {
        validIds: validActionIds,
      }),
    [rules, validActionIds]
  );
  const importPreview = React.useMemo(
    () =>
      previewAiPlaybookCustomRecommendationRulesImport(importJson, {
        validIds: validActionIds,
      }),
    [importJson, validActionIds]
  );
  const availableTemplates =
    AI_PLAYBOOK_CUSTOM_RECOMMENDATION_RULE_TEMPLATES.filter(template =>
      validActionIds.includes(template.input.actionId)
    );

  const buildRuleInput = (): AiPlaybookCustomRecommendationRuleInput => {
    const weekdayPreset = getWeekdayPreset(customRuleWeekdayPreset);
    const recordTypes = splitRecordTypes(customRuleRecordTypes);
    const minRecentRecords = customRuleMinRecentRecords.trim();
    const conditions = {
      ...(weekdayPreset?.weekdays
        ? { weekdays: weekdayPreset.weekdays }
        : {}),
      ...(recordTypes.length > 0 ? { recordTypes } : {}),
      ...(minRecentRecords ? { minRecentRecords: Number(minRecentRecords) } : {}),
    };

    return {
      actionId: selectedActionId,
      label: customRuleLabel,
      score: customRuleScore,
      enabled: true,
      ...(Object.keys(conditions).length > 0 ? { conditions } : {}),
    };
  };

  const handleAddRule = () => {
    if (!selectedActionId || !onUpsertRule) return;
    onUpsertRule(buildRuleInput());
    setCustomRuleLabel("");
    setCustomRuleScore("24");
    setCustomRuleWeekdayPreset("all");
    setCustomRuleRecordTypes("");
    setCustomRuleMinRecentRecords("");
  };

  const canImport = importPreview.status === "valid";

  return (
    <section
      className="space-y-4 rounded-xl border border-dashed border-border/70 bg-background/25 p-4"
      data-testid="ai-playbook-custom-recommendation-rules"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">自定义推荐规则</h2>
          <p className="text-xs text-muted-foreground">
            只增加推荐信号，不改变动作链接、自动运行或 AI 写入确认流程。
          </p>
        </div>
        <Badge variant="outline">{rules.length} 条规则</Badge>
      </div>

      {onUpsertRule ? (
        <div className="space-y-3 rounded-lg border border-border/50 bg-background/30 p-3">
          <div className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7rem_auto]">
            <label className="grid gap-1 text-xs">
              <span className="font-medium text-muted-foreground">推荐动作</span>
              <select
                aria-label="自定义推荐动作"
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                value={selectedActionId}
                onChange={event => setCustomRuleActionId(event.currentTarget.value)}
              >
                {actionOptions.map(action => (
                  <option key={action.id} value={action.id}>
                    {action.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs">
              <span className="font-medium text-muted-foreground">规则名称</span>
              <Input
                aria-label="自定义推荐规则名称"
                value={customRuleLabel}
                onChange={event => setCustomRuleLabel(event.currentTarget.value)}
                placeholder="例如：每天先问趋势"
              />
            </label>
            <label className="grid gap-1 text-xs">
              <span className="font-medium text-muted-foreground">分数</span>
              <Input
                aria-label="自定义推荐规则分数"
                type="number"
                min={1}
                max={120}
                value={customRuleScore}
                onChange={event => setCustomRuleScore(event.currentTarget.value)}
              />
            </label>
            <div className="flex items-end">
              <Button
                type="button"
                size="sm"
                onClick={handleAddRule}
                disabled={!selectedActionId}
              >
                添加规则
              </Button>
            </div>
          </div>

          <div className="grid gap-2 md:grid-cols-3">
            <label className="grid gap-1 text-xs">
              <span className="font-medium text-muted-foreground">星期条件</span>
              <select
                aria-label="自定义推荐规则星期条件"
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                value={customRuleWeekdayPreset}
                onChange={event =>
                  setCustomRuleWeekdayPreset(event.currentTarget.value)
                }
              >
                {WEEKDAY_PRESETS.map(preset => (
                  <option key={preset.value} value={preset.value}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs">
              <span className="font-medium text-muted-foreground">
                记录类型条件
              </span>
              <Input
                aria-label="自定义推荐规则记录类型条件"
                value={customRuleRecordTypes}
                onChange={event =>
                  setCustomRuleRecordTypes(event.currentTarget.value)
                }
                placeholder="project, health"
              />
            </label>
            <label className="grid gap-1 text-xs">
              <span className="font-medium text-muted-foreground">
                最近记录下限
              </span>
              <Input
                aria-label="自定义推荐规则最近记录下限"
                type="number"
                min={1}
                max={50}
                value={customRuleMinRecentRecords}
                onChange={event =>
                  setCustomRuleMinRecentRecords(event.currentTarget.value)
                }
                placeholder="留空则按记录类型至少 1 条"
              />
            </label>
          </div>
        </div>
      ) : null}

      {availableTemplates.length > 0 && onUpsertRule ? (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">规则模板</p>
          <div className="flex flex-wrap gap-2">
            {availableTemplates.map(template => (
              <Button
                key={template.id}
                type="button"
                size="sm"
                variant="outline"
                title={template.description}
                onClick={() => onUpsertRule(template.input)}
              >
                {template.label}
              </Button>
            ))}
          </div>
        </div>
      ) : null}

      {rules.length > 0 ? (
        <div className="grid gap-2 md:grid-cols-2">
          {rules.map(rule => {
            const action = actions.find(item => item.id === rule.actionId);
            const evaluation = getEvaluationForRule(rule.id, ruleEvaluations);
            return (
              <div
                key={rule.id}
                className="rounded-lg border border-border/60 bg-background/40 p-3 text-xs"
                data-testid={`ai-playbook-custom-rule-${rule.id}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium text-foreground">{rule.label}</p>
                    <p className="mt-1 text-muted-foreground">
                      {action?.label ?? rule.actionId} · +{rule.score}
                    </p>
                    <p className="mt-1 text-muted-foreground">
                      条件：
                      {formatAiPlaybookCustomRecommendationRuleConditions(
                        rule.conditions
                      )}
                    </p>
                    <p className="mt-1 text-muted-foreground">
                      预览：
                      {evaluation
                        ? evaluation.reason
                        : rule.enabled
                          ? "当前上下文下会增加推荐分。"
                          : "规则已停用。"}
                    </p>
                  </div>
                  <Badge
                    variant={
                      (evaluation?.active ?? rule.enabled)
                        ? "secondary"
                        : "outline"
                    }
                  >
                    {evaluation?.active
                      ? "当前生效"
                      : rule.enabled
                        ? "待触发"
                        : "停用"}
                  </Badge>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {onToggleRule ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onToggleRule(rule.id)}
                    >
                      {rule.enabled ? "停用" : "启用"}
                    </Button>
                  ) : null}
                  {onDeleteRule ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => onDeleteRule(rule.id)}
                    >
                      删除
                    </Button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          还没有自定义规则。可以先给最常用的 AI 动作增加一个安全的推荐加分。
        </p>
      )}

      {onReplaceRules || onMergeRules ? (
        <div className="grid gap-3 rounded-lg border border-border/50 bg-background/30 p-3 lg:grid-cols-2">
          <label className="grid gap-1 text-xs">
            <span className="font-medium text-muted-foreground">导出 JSON</span>
            <Textarea
              aria-label="导出的自定义推荐规则 JSON"
              readOnly
              value={exportJson}
              className="min-h-28 font-mono text-[11px]"
            />
          </label>
          <div className="space-y-2">
            <label className="grid gap-1 text-xs">
              <span className="font-medium text-muted-foreground">
                导入 JSON
              </span>
              <Textarea
                aria-label="导入自定义推荐规则 JSON"
                value={importJson}
                onChange={event => setImportJson(event.currentTarget.value)}
                placeholder="粘贴从 YurriTime 导出的规则数组 JSON"
                className="min-h-28 font-mono text-[11px]"
              />
            </label>
            <p
              className={
                importPreview.status === "invalid"
                  ? "text-xs text-destructive"
                  : "text-xs text-muted-foreground"
              }
              data-testid="ai-playbook-custom-rule-import-preview"
            >
              {importPreview.message}
            </p>
            <div className="flex flex-wrap gap-2">
              {onMergeRules ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!canImport}
                  onClick={() => onMergeRules(importPreview.rules)}
                >
                  合并导入
                </Button>
              ) : null}
              {onReplaceRules ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!canImport}
                  onClick={() => onReplaceRules(importPreview.rules)}
                >
                  替换导入
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
