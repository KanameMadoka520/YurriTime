import type { CustomRecordTemplate } from "./customRecordTemplates";

export type CustomRecordTemplateQualityIssueSeverity =
  | "info"
  | "warning"
  | "critical";

export type CustomRecordTemplateQualityIssue = {
  id: string;
  severity: CustomRecordTemplateQualityIssueSeverity;
  label: string;
  description: string;
};

export type CustomRecordTemplateQualityReport = {
  templateId: string;
  score: number;
  label: "稳健" | "可用" | "待增强" | "脆弱";
  tone: "success" | "info" | "warning" | "critical";
  issues: CustomRecordTemplateQualityIssue[];
  strengths: string[];
};

function clampScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function scoreToLabel(
  score: number
): CustomRecordTemplateQualityReport["label"] {
  if (score >= 85) return "稳健";
  if (score >= 70) return "可用";
  if (score >= 50) return "待增强";
  return "脆弱";
}

function scoreToTone(score: number): CustomRecordTemplateQualityReport["tone"] {
  if (score >= 85) return "success";
  if (score >= 70) return "info";
  if (score >= 50) return "warning";
  return "critical";
}

function buildIssue(
  id: string,
  severity: CustomRecordTemplateQualityIssueSeverity,
  label: string,
  description: string
): CustomRecordTemplateQualityIssue {
  return {
    id,
    severity,
    label,
    description,
  };
}

export function scoreCustomRecordTemplateQuality(
  template: CustomRecordTemplate
): CustomRecordTemplateQualityReport {
  const issues: CustomRecordTemplateQualityIssue[] = [];
  const strengths: string[] = [];
  let score = 100;

  if (template.fields.length === 0) {
    score -= 30;
    issues.push(
      buildIssue(
        "no-fields",
        "critical",
        "没有结构化字段",
        "建议至少添加标题字段和一个可复盘的关键信息字段。"
      )
    );
  } else {
    strengths.push(`${template.fields.length} 个结构化字段`);
  }

  const titleFields = template.fields.filter(field => field.slot === "title");
  if (titleFields.length === 0 && !template.defaultTitle.trim()) {
    score -= 18;
    issues.push(
      buildIssue(
        "missing-title-source",
        "critical",
        "缺少标题来源",
        "建议设置默认标题，或添加一个映射到标题的字段。"
      )
    );
  } else {
    strengths.push("标题来源明确");
  }

  const requiredFields = template.fields.filter(field => field.required);
  if (template.fields.length > 0 && requiredFields.length === 0) {
    score -= 10;
    issues.push(
      buildIssue(
        "no-required-fields",
        "warning",
        "没有必填字段",
        "建议把最关键的标题、状态或数值字段设为必填，减少空记录。"
      )
    );
  } else if (requiredFields.length > 0) {
    strengths.push(`${requiredFields.length} 个必填字段`);
  }

  if (template.defaultTags.length === 0) {
    score -= 8;
    issues.push(
      buildIssue(
        "missing-default-tags",
        "warning",
        "缺少默认标签",
        "默认标签能让全局搜索、趋势复盘和 AI 记忆更稳定。"
      )
    );
  } else {
    strengths.push("默认标签可用于检索");
  }

  const selectFieldsWithoutOptions = template.fields.filter(
    field => field.type === "select" && field.options.length === 0
  );
  if (selectFieldsWithoutOptions.length > 0) {
    score -= Math.min(18, selectFieldsWithoutOptions.length * 9);
    issues.push(
      buildIssue(
        "select-without-options",
        "critical",
        "选项字段缺少候选值",
        `请给 ${selectFieldsWithoutOptions
          .map(field => field.label)
          .join("、")} 添加候选项。`
      )
    );
  }

  const fieldsWithoutPrompt = template.fields.filter(
    field => !field.placeholder.trim()
  );
  if (fieldsWithoutPrompt.length > Math.max(2, template.fields.length / 2)) {
    score -= 8;
    issues.push(
      buildIssue(
        "weak-placeholders",
        "info",
        "字段提示偏少",
        "为字段补充占位提示能降低补录时的理解成本。"
      )
    );
  }

  const comparableFields = template.fields.filter(field =>
    ["value", "tags", "meta"].includes(field.slot)
  );
  if (template.fields.length > 0 && comparableFields.length === 0) {
    score -= 10;
    issues.push(
      buildIssue(
        "low-review-value",
        "warning",
        "复盘维度偏少",
        "建议增加数值、状态、标签或元数据字段，让周/月趋势更可比较。"
      )
    );
  } else if (comparableFields.length > 0) {
    strengths.push("包含可复盘字段");
  }

  const normalizedScore = clampScore(score);
  return {
    templateId: template.id,
    score: normalizedScore,
    label: scoreToLabel(normalizedScore),
    tone: scoreToTone(normalizedScore),
    issues,
    strengths,
  };
}

export function summarizeCustomRecordTemplateQuality(
  templates: readonly CustomRecordTemplate[]
) {
  const reports = templates.map(scoreCustomRecordTemplateQuality);
  const averageScore =
    reports.length === 0
      ? 0
      : Math.round(
          reports.reduce((total, report) => total + report.score, 0) /
            reports.length
        );
  const attentionReports = reports.filter(report => report.score < 70);

  return {
    reports,
    averageScore,
    attentionCount: attentionReports.length,
    criticalIssueCount: reports.reduce(
      (total, report) =>
        total +
        report.issues.filter(issue => issue.severity === "critical").length,
      0
    ),
    lowestReport:
      reports.length === 0
        ? null
        : reports.reduce((lowest, report) =>
            report.score < lowest.score ? report : lowest
          ),
  };
}
