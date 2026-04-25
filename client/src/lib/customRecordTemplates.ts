import { z } from "zod";

export const CUSTOM_RECORD_TEMPLATES_KEY = "custom-record-templates-v1";

export const customRecordTemplateFieldTypeSchema = z.enum([
  "text",
  "textarea",
  "number",
  "select",
  "boolean",
  "date",
  "tags",
]);

export type CustomRecordTemplateFieldType = z.infer<
  typeof customRecordTemplateFieldTypeSchema
>;

export const customRecordTemplateFieldSlotSchema = z.enum([
  "title",
  "value",
  "unit",
  "tags",
  "notes",
  "meta",
]);

export type CustomRecordTemplateFieldSlot = z.infer<
  typeof customRecordTemplateFieldSlotSchema
>;

export const customRecordTemplateFieldSchema = z.object({
  id: z.string().min(1).max(64),
  key: z.string().trim().min(1).max(64),
  label: z.string().trim().min(1).max(64),
  type: customRecordTemplateFieldTypeSchema.default("text"),
  slot: customRecordTemplateFieldSlotSchema.default("meta"),
  required: z.boolean().default(false),
  placeholder: z.string().max(160).default(""),
  defaultValue: z.string().max(2000).default(""),
  options: z.array(z.string().trim().min(1).max(64)).max(16).default([]),
});

export type CustomRecordTemplateField = z.infer<
  typeof customRecordTemplateFieldSchema
>;

export const customRecordTemplateSchema = z
  .object({
    id: z.string().min(1).max(64),
    name: z.string().trim().min(1).max(128),
    description: z.string().trim().max(240).default(""),
    recordType: z.string().trim().min(1).max(64),
    defaultTitle: z.string().trim().max(128).default(""),
    defaultUnit: z.string().trim().max(32).default(""),
    defaultTags: z.array(z.string().trim().min(1).max(64)).max(16).default([]),
    fields: z.array(customRecordTemplateFieldSchema).max(16).default([]),
  })
  .superRefine((template, ctx) => {
    const fieldIds = new Set<string>();
    const fieldKeys = new Set<string>();

    template.fields.forEach((field, index) => {
      if (fieldIds.has(field.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["fields", index, "id"],
          message: `模板「${template.name}」包含重复字段 ID：${field.id}`,
        });
      }
      fieldIds.add(field.id);

      if (fieldKeys.has(field.key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["fields", index, "key"],
          message: `模板「${template.name}」包含重复字段 key：${field.key}`,
        });
      }
      fieldKeys.add(field.key);
    });
  });

export type CustomRecordTemplate = z.infer<typeof customRecordTemplateSchema>;

export const customRecordTemplatesSchema = z
  .array(customRecordTemplateSchema)
  .max(32)
  .superRefine((templates, ctx) => {
    const templateIds = new Set<string>();

    templates.forEach((template, index) => {
      if (templateIds.has(template.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [index, "id"],
          message: `模板列表包含重复模板 ID：${template.id}`,
        });
      }
      templateIds.add(template.id);
    });
  });

export type CustomRecordTemplates = z.infer<typeof customRecordTemplatesSchema>;

export const customRecordTemplatePackageSchema = z.object({
  version: z.literal(1),
  source: z.literal("YurriTime").default("YurriTime"),
  exportedAt: z.string().min(1).max(64),
  templates: customRecordTemplatesSchema,
});

export type CustomRecordTemplatePackage = z.infer<
  typeof customRecordTemplatePackageSchema
>;

const customRecordStructuredMetaValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(z.string()),
  z.null(),
]);

export const customRecordStructuredMetaSchema = z.object({
  version: z.literal(1),
  templateId: z.string().min(1).max(64),
  templateName: z.string().trim().min(1).max(128),
  fieldValues: z.record(z.string(), customRecordStructuredMetaValueSchema),
});

export type CustomRecordStructuredMeta = z.infer<
  typeof customRecordStructuredMetaSchema
>;

export type TemplateRecordValue = string | number | boolean | string[] | null;
export type TemplateRecordValues = Record<string, TemplateRecordValue>;

const META_START = "[[YURRITIME_CUSTOM_RECORD_META]]";
const META_END = "[[/YURRITIME_CUSTOM_RECORD_META]]";

function createId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeOptions(value: string) {
  return value
    .split(",")
    .map(item => item.trim())
    .filter(Boolean);
}

function normalizeTags(value: string | string[]) {
  if (Array.isArray(value)) {
    return value.map(tag => tag.trim()).filter(Boolean);
  }
  return value
    .split(",")
    .map(tag => tag.trim())
    .filter(Boolean);
}

function isValueEmpty(value: TemplateRecordValue) {
  if (value == null) return true;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "boolean") return false;
  if (typeof value === "number") return Number.isNaN(value);
  return value.trim().length === 0;
}

function encodeStructuredMeta(meta: CustomRecordStructuredMeta) {
  return `${META_START}${JSON.stringify(meta)}${META_END}`;
}

export function createDefaultTemplate() {
  // The template editor needs an incomplete draft before final validation.
  return {
    id: createId("template"),
    name: "",
    description: "",
    recordType: "",
    defaultTitle: "",
    defaultUnit: "",
    defaultTags: [],
    fields: [],
  };
}

export function createDefaultTemplateField(): CustomRecordTemplateField {
  // Field drafts start blank and are normalized/validated on save.
  return {
    id: createId("field"),
    key: "",
    label: "",
    type: "text",
    slot: "meta",
    required: false,
    placeholder: "",
    defaultValue: "",
    options: [],
  };
}

export function createFieldKeyFromLabel(label: string) {
  const ascii = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return ascii.slice(0, 32) || createId("field");
}

const STARTER_TEMPLATES: CustomRecordTemplates =
  customRecordTemplatesSchema.parse([
    {
      id: "starter_expense",
      name: "开销流水",
      description: "记录日常支出，适合做消费追踪与复盘。",
      recordType: "expense",
      defaultTitle: "支出记录",
      defaultUnit: "yuan",
      defaultTags: ["finance"],
      fields: [
        {
          id: "expense_item",
          key: "item",
          label: "项目",
          type: "text",
          slot: "title",
          required: true,
          placeholder: "例如：午饭 / 车票 / 书",
          defaultValue: "",
          options: [],
        },
        {
          id: "expense_amount",
          key: "amount",
          label: "金额",
          type: "number",
          slot: "value",
          required: true,
          placeholder: "例如：32.5",
          defaultValue: "",
          options: [],
        },
        {
          id: "expense_category",
          key: "category",
          label: "类别",
          type: "select",
          slot: "tags",
          required: false,
          placeholder: "",
          defaultValue: "meal",
          options: ["meal", "transport", "shopping", "learning", "other"],
        },
        {
          id: "expense_comment",
          key: "comment",
          label: "补充说明",
          type: "textarea",
          slot: "notes",
          required: false,
          placeholder: "这笔开销的背景",
          defaultValue: "",
          options: [],
        },
      ],
    },
    {
      id: "starter_workout",
      name: "运动训练",
      description: "记录运动项目、里程、时长和体感。",
      recordType: "workout",
      defaultTitle: "运动记录",
      defaultUnit: "km",
      defaultTags: ["health"],
      fields: [
        {
          id: "workout_name",
          key: "workout_name",
          label: "项目名",
          type: "text",
          slot: "title",
          required: true,
          placeholder: "例如：夜跑 / 骑行 / 核心训练",
          defaultValue: "",
          options: [],
        },
        {
          id: "workout_distance",
          key: "distance",
          label: "距离/数值",
          type: "number",
          slot: "value",
          required: false,
          placeholder: "例如：5",
          defaultValue: "",
          options: [],
        },
        {
          id: "workout_duration",
          key: "duration_minutes",
          label: "时长（分钟）",
          type: "number",
          slot: "meta",
          required: false,
          placeholder: "例如：45",
          defaultValue: "",
          options: [],
        },
        {
          id: "workout_intensity",
          key: "intensity",
          label: "强度",
          type: "select",
          slot: "tags",
          required: false,
          placeholder: "",
          defaultValue: "medium",
          options: ["low", "medium", "high"],
        },
      ],
    },
    {
      id: "starter_project",
      name: "项目节点",
      description: "记录项目阶段、状态、影响和下一步。",
      recordType: "project",
      defaultTitle: "项目节点",
      defaultUnit: "",
      defaultTags: ["project"],
      fields: [
        {
          id: "project_title",
          key: "milestone",
          label: "节点标题",
          type: "text",
          slot: "title",
          required: true,
          placeholder: "例如：完成 AI 面板重构",
          defaultValue: "",
          options: [],
        },
        {
          id: "project_status",
          key: "status",
          label: "状态",
          type: "select",
          slot: "tags",
          required: true,
          placeholder: "",
          defaultValue: "doing",
          options: ["todo", "doing", "done", "blocked"],
        },
        {
          id: "project_impact",
          key: "impact",
          label: "影响说明",
          type: "textarea",
          slot: "notes",
          required: false,
          placeholder: "这次节点带来了什么变化",
          defaultValue: "",
          options: [],
        },
        {
          id: "project_next",
          key: "next_step",
          label: "下一步",
          type: "textarea",
          slot: "meta",
          required: false,
          placeholder: "下一步准备做什么",
          defaultValue: "",
          options: [],
        },
      ],
    },
    {
      id: "starter_ai_weekly_review",
      name: "AI 周复盘",
      description: "保存 AI 生成的周复盘，便于后续统一检索和趋势回看。",
      recordType: "ai-weekly-review",
      defaultTitle: "AI 周复盘",
      defaultUnit: "",
      defaultTags: ["ai", "review", "week"],
      fields: [
        {
          id: "ai_weekly_focus",
          key: "focus",
          label: "关注点",
          type: "text",
          slot: "tags",
          required: false,
          placeholder: "例如：睡眠波动 / 算法效率 / 节奏稳定性",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_weekly_source",
          key: "source_run_id",
          label: "来源 Run",
          type: "text",
          slot: "meta",
          required: false,
          placeholder: "",
          defaultValue: "",
          options: [],
        },
      ],
    },
    {
      id: "starter_ai_monthly_review",
      name: "AI 月复盘",
      description: "保存 AI 生成的月复盘，便于长期趋势和阶段总结。",
      recordType: "ai-monthly-review",
      defaultTitle: "AI 月复盘",
      defaultUnit: "",
      defaultTags: ["ai", "review", "month"],
      fields: [
        {
          id: "ai_monthly_focus",
          key: "focus",
          label: "关注点",
          type: "text",
          slot: "tags",
          required: false,
          placeholder: "例如：执行稳定性 / 项目推进 / 健康节律",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_monthly_source",
          key: "source_run_id",
          label: "来源 Run",
          type: "text",
          slot: "meta",
          required: false,
          placeholder: "",
          defaultValue: "",
          options: [],
        },
      ],
    },
    {
      id: "starter_ai_daily_plan",
      name: "AI 日计划",
      description: "沉淀 AI 生成的日计划，方便后续回顾执行与偏差。",
      recordType: "ai-daily-plan",
      defaultTitle: "AI 日计划",
      defaultUnit: "",
      defaultTags: ["ai", "plan", "day"],
      fields: [
        {
          id: "ai_daily_goal",
          key: "goal",
          label: "目标",
          type: "text",
          slot: "tags",
          required: false,
          placeholder: "这份计划想解决什么",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_daily_source",
          key: "source_run_id",
          label: "来源 Run",
          type: "text",
          slot: "meta",
          required: false,
          placeholder: "",
          defaultValue: "",
          options: [],
        },
      ],
    },
    {
      id: "starter_ai_weekly_plan",
      name: "AI 周计划",
      description: "沉淀 AI 生成的周计划，方便后续复盘执行率和调整策略。",
      recordType: "ai-weekly-plan",
      defaultTitle: "AI 周计划",
      defaultUnit: "",
      defaultTags: ["ai", "plan", "week"],
      fields: [
        {
          id: "ai_weekly_goal",
          key: "goal",
          label: "目标",
          type: "text",
          slot: "tags",
          required: false,
          placeholder: "这份计划想解决什么",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_weekly_plan_source",
          key: "source_run_id",
          label: "来源 Run",
          type: "text",
          slot: "meta",
          required: false,
          placeholder: "",
          defaultValue: "",
          options: [],
        },
      ],
    },
  ]);

export function getStarterCustomRecordTemplates() {
  return STARTER_TEMPLATES;
}

function mergeStarterTemplates(templates: CustomRecordTemplates) {
  const existingIds = new Set(templates.map(template => template.id));
  const missingStarters = STARTER_TEMPLATES.filter(
    template => !existingIds.has(template.id)
  );
  return customRecordTemplatesSchema.parse([...templates, ...missingStarters]);
}

export function parseCustomRecordTemplates(raw: string | null | undefined) {
  if (!raw) return STARTER_TEMPLATES;
  try {
    return mergeStarterTemplates(
      customRecordTemplatesSchema.parse(JSON.parse(raw))
    );
  } catch {
    return STARTER_TEMPLATES;
  }
}

export function serializeCustomRecordTemplates(value: CustomRecordTemplates) {
  return JSON.stringify(customRecordTemplatesSchema.parse(value));
}

export function buildCustomRecordTemplatePackage(
  templates: CustomRecordTemplates,
  exportedAt = new Date().toISOString()
) {
  return customRecordTemplatePackageSchema.parse({
    version: 1,
    source: "YurriTime",
    exportedAt,
    templates: customRecordTemplatesSchema.parse(templates),
  });
}

export function parseCustomRecordTemplatePackage(
  raw: string | null | undefined
) {
  if (!raw) {
    throw new Error("模板包内容为空");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("模板包不是合法 JSON");
  }

  if (Array.isArray(parsed)) {
    return buildCustomRecordTemplatePackage(
      customRecordTemplatesSchema.parse(parsed)
    );
  }

  const templatePackage = customRecordTemplatePackageSchema.parse(parsed);
  return customRecordTemplatePackageSchema.parse(templatePackage);
}

export function mergeImportedCustomRecordTemplates(input: {
  currentTemplates: CustomRecordTemplates;
  importedTemplates: CustomRecordTemplates;
  mode?: "merge" | "replace";
}) {
  const mode = input.mode ?? "merge";
  if (mode === "replace") {
    return mergeStarterTemplates(input.importedTemplates);
  }

  const importedIds = new Set(input.importedTemplates.map(template => template.id));
  return mergeStarterTemplates([
    ...input.importedTemplates,
    ...input.currentTemplates.filter(template => !importedIds.has(template.id)),
  ]);
}

export function parseTemplateFieldOptions(value: string) {
  return normalizeOptions(value);
}

export function parseTemplateDefaultValue(
  field: Pick<CustomRecordTemplateField, "type">,
  rawValue: unknown
): TemplateRecordValue {
  if (field.type === "boolean") {
    if (typeof rawValue === "boolean") return rawValue;
    if (typeof rawValue === "string") {
      return rawValue === "true" || rawValue === "1";
    }
    return false;
  }

  if (field.type === "number") {
    if (typeof rawValue === "number") {
      return Number.isFinite(rawValue) ? rawValue : null;
    }
    const parsed = Number(String(rawValue ?? "").trim());
    return Number.isFinite(parsed) ? parsed : null;
  }

  if (field.type === "tags") {
    if (Array.isArray(rawValue)) {
      return normalizeTags(
        rawValue.filter((item): item is string => typeof item === "string")
      );
    }
    return normalizeTags(String(rawValue ?? ""));
  }

  return String(rawValue ?? "");
}

export function parseStructuredCustomRecordNotes(
  notes: string | null | undefined
) {
  const raw = notes ?? "";
  if (!raw.startsWith(META_START)) {
    return {
      plainNotes: raw,
      meta: null as CustomRecordStructuredMeta | null,
    };
  }

  const endIndex = raw.indexOf(META_END);
  if (endIndex < 0) {
    return {
      plainNotes: raw,
      meta: null as CustomRecordStructuredMeta | null,
    };
  }

  const metaRaw = raw.slice(META_START.length, endIndex);
  const remainder = raw.slice(endIndex + META_END.length).replace(/^\n+/, "");

  try {
    const meta = customRecordStructuredMetaSchema.parse(JSON.parse(metaRaw));
    return {
      plainNotes: remainder,
      meta,
    };
  } catch {
    return {
      plainNotes: raw,
      meta: null as CustomRecordStructuredMeta | null,
    };
  }
}

export function buildStructuredCustomRecordNotes(
  template: CustomRecordTemplate,
  values: TemplateRecordValues,
  userNotes: string
) {
  const meta = customRecordStructuredMetaSchema.parse({
    version: 1,
    templateId: template.id,
    templateName: template.name,
    fieldValues: values,
  });

  const visibleNotes = userNotes.trim();
  return `${encodeStructuredMeta(meta)}${visibleNotes ? `\n${visibleNotes}` : ""}`;
}

export function createTemplateInitialValues(
  template: CustomRecordTemplate,
  overrides?: Partial<TemplateRecordValues>
): TemplateRecordValues {
  const values = Object.fromEntries(
    template.fields.map(field => [
      field.key,
      parseTemplateDefaultValue(field, field.defaultValue),
    ])
  ) as TemplateRecordValues;

  for (const [key, value] of Object.entries(overrides ?? {})) {
    if (value === undefined) continue;
    values[key] = value;
  }

  return values;
}

export function createTemplateValuesFromRecord(
  template: CustomRecordTemplate,
  record: {
    title: string;
    value: number | null;
    unit: string;
    tags: string[];
    notes: string;
  }
) {
  const parsed = parseStructuredCustomRecordNotes(record.notes);

  if (parsed.meta?.templateId === template.id) {
    return {
      values: createTemplateInitialValues(template, parsed.meta.fieldValues),
      plainNotes: parsed.plainNotes,
    };
  }

  const fallbackValues = createTemplateInitialValues(template);

  for (const field of template.fields) {
    switch (field.slot) {
      case "title":
        fallbackValues[field.key] = record.title;
        break;
      case "value":
        fallbackValues[field.key] = record.value;
        break;
      case "unit":
        fallbackValues[field.key] = record.unit;
        break;
      case "tags":
        fallbackValues[field.key] =
          field.type === "tags" ? record.tags : (record.tags[0] ?? "");
        break;
      default:
        break;
    }
  }

  return {
    values: fallbackValues,
    plainNotes: parsed.plainNotes,
  };
}

export function summarizeStructuredTemplateFields(
  template: CustomRecordTemplate | null | undefined,
  values: TemplateRecordValues | null | undefined
) {
  if (!template || !values) return [];

  return template.fields
    .map(field => ({
      key: field.key,
      label: field.label,
      value: values[field.key] ?? null,
    }))
    .filter(item => !isValueEmpty(item.value))
    .map(item => ({
      key: item.key,
      label: item.label,
      text: Array.isArray(item.value)
        ? item.value.join(", ")
        : typeof item.value === "boolean"
          ? item.value
            ? "是"
            : "否"
          : String(item.value),
    }));
}

export function buildCustomRecordPayloadFromTemplate(input: {
  template: CustomRecordTemplate;
  date: string;
  values: TemplateRecordValues;
  userNotes: string;
}) {
  let title = input.template.defaultTitle.trim() || input.template.name;
  let value: number | null = null;
  let unit = input.template.defaultUnit.trim() || undefined;
  const tags = [...input.template.defaultTags];

  for (const field of input.template.fields) {
    const rawValue = input.values[field.key] ?? null;

    if (field.required && isValueEmpty(rawValue)) {
      throw new Error(`请先填写「${field.label}」`);
    }

    if (isValueEmpty(rawValue)) continue;

    switch (field.slot) {
      case "title":
        title = Array.isArray(rawValue)
          ? rawValue.join(", ")
          : String(rawValue);
        break;
      case "value":
        if (typeof rawValue === "number") {
          value = rawValue;
        } else {
          const parsed = Number(rawValue);
          if (!Number.isNaN(parsed)) {
            value = parsed;
          }
        }
        break;
      case "unit":
        unit = Array.isArray(rawValue) ? rawValue.join(", ") : String(rawValue);
        break;
      case "tags":
        if (Array.isArray(rawValue)) {
          tags.push(...normalizeTags(rawValue));
        } else {
          tags.push(...normalizeTags(String(rawValue)));
        }
        break;
      default:
        break;
    }
  }

  return {
    date: input.date,
    recordType: input.template.recordType,
    title: title.trim() || input.template.name,
    value,
    unit,
    tags: Array.from(new Set(tags.filter(Boolean))),
    notes: buildStructuredCustomRecordNotes(
      input.template,
      input.values,
      input.userNotes
    ),
  };
}
