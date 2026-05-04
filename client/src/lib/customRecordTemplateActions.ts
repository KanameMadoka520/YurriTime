import { buildAiAssistantHref } from "./aiAssistantRoute";
import type { CustomRecordTemplate } from "./customRecordTemplates";
import { buildCustomRecordsHref } from "./recordsRoute";

function clampTemplateActionText(value: string, maxLength = 900) {
  const trimmed = value.trim();
  if (trimmed.length <= maxLength) return trimmed;
  return `${trimmed.slice(0, Math.max(0, maxLength - 3)).trim()}...`;
}

function formatTemplateFieldPrompt(template: CustomRecordTemplate) {
  if (template.fields.length === 0) {
    return "该模板暂时没有结构化字段，请根据记录类型生成标题、标签和备注。";
  }

  return template.fields
    .map(field => {
      const parts = [
        `${field.label}（${field.key}）`,
        `类型：${field.type}`,
        `用途：${field.slot}`,
        field.required ? "必填" : "",
        field.options.length > 0 ? `选项：${field.options.join(" / ")}` : "",
        field.placeholder ? `提示：${field.placeholder}` : "",
      ].filter(Boolean);
      return parts.join("，");
    })
    .join("；");
}

export function buildCustomRecordTemplateEntryHref(
  template: Pick<CustomRecordTemplate, "id">
) {
  return buildCustomRecordsHref({
    templateId: template.id,
  });
}

export function formatCustomRecordTemplateAiDraftText(
  template: CustomRecordTemplate
) {
  const tags = template.defaultTags.length
    ? template.defaultTags.join(", ")
    : "无默认标签";
  const fieldPrompt = formatTemplateFieldPrompt(template);

  return clampTemplateActionText(
    [
      `请根据 YurriTime 记录模板「${template.name}」生成一条可编辑的自定义记录草稿。`,
      `记录类型：${template.recordType}。`,
      template.description ? `模板用途：${template.description}。` : "",
      template.defaultTitle ? `默认标题参考：${template.defaultTitle}。` : "",
      template.defaultUnit ? `默认单位：${template.defaultUnit}。` : "",
      `默认标签：${tags}。`,
      `请优先填写这些字段：${fieldPrompt}。`,
      "如果信息不足，请保留待确认问题，不要虚构敏感事实；生成后仍需我审批确认再写入。",
    ]
      .filter(Boolean)
      .join("\n")
  );
}

export function buildCustomRecordTemplateAiDraftHref(
  template: CustomRecordTemplate
) {
  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText: formatCustomRecordTemplateAiDraftText(template),
  });
}
