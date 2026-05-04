import { buildAiAssistantHref } from "./aiAssistantRoute";
import type { CustomRecordTemplate } from "./customRecordTemplates";
import {
  scoreCustomRecordTemplateQuality,
  type CustomRecordTemplateQualityReport,
} from "./customRecordTemplateQuality";

function clampOptimizationDraft(value: string, maxLength = 1400) {
  const trimmed = value.trim();
  if (trimmed.length <= maxLength) return trimmed;
  return `${trimmed.slice(0, Math.max(0, maxLength - 3)).trim()}...`;
}

function formatFieldLine(template: CustomRecordTemplate) {
  if (template.fields.length === 0) return "当前没有字段。";

  return template.fields
    .map(field => {
      const options = field.options.length
        ? `，选项：${field.options.join(" / ")}`
        : "";
      return `${field.label}（${field.key}）：${field.type}，映射 ${field.slot}${field.required ? "，必填" : ""}${options}`;
    })
    .join("；");
}

export function formatCustomRecordTemplateOptimizationDraftText(
  template: CustomRecordTemplate,
  report: CustomRecordTemplateQualityReport = scoreCustomRecordTemplateQuality(
    template
  )
) {
  const issues = report.issues.length
    ? report.issues
        .map(issue => `${issue.label}：${issue.description}`)
        .join("；")
    : "当前没有明显结构问题，请给出进一步增强建议。";

  return clampOptimizationDraft(
    [
      `请帮我优化 YurriTime 自定义记录模板「${template.name}」。`,
      `当前质量评分：${report.score}/100（${report.label}）。`,
      `记录类型：${template.recordType}；默认标题：${template.defaultTitle || "无"}；默认单位：${template.defaultUnit || "无"}；默认标签：${template.defaultTags.join(", ") || "无"}。`,
      `现有字段：${formatFieldLine(template)}`,
      `已发现问题：${issues}`,
      "请输出：1) 建议新增/调整/删除哪些字段；2) 哪些字段应该必填；3) 默认标签和单位如何改；4) 如果需要，给出可导入模板 JSON 片段。不要直接写入设置，等待我审批。",
    ].join("\n")
  );
}

export function buildCustomRecordTemplateOptimizationHref(
  template: CustomRecordTemplate,
  report?: CustomRecordTemplateQualityReport
) {
  return buildAiAssistantHref({
    action: "inbox-preview",
    autoRun: true,
    draftText: formatCustomRecordTemplateOptimizationDraftText(
      template,
      report
    ),
  });
}
