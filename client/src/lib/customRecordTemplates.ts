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

export const CUSTOM_RECORD_TEMPLATE_CATEGORIES = [
  "ai",
  "project",
  "learning",
  "health",
  "finance",
  "work",
  "life",
  "other",
] as const;

export type CustomRecordTemplateCategory =
  (typeof CUSTOM_RECORD_TEMPLATE_CATEGORIES)[number];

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

export type TemplateFieldPresetKind =
  | "title"
  | "number"
  | "status"
  | "notes"
  | "tags";

export function createUniqueTemplateFieldKey(
  fields: Array<Pick<CustomRecordTemplateField, "key">>,
  baseKey: string
) {
  const trimmedBase = baseKey.trim() || "field";
  const normalizedBase = trimmedBase.slice(0, 56);
  const existingKeys = new Set(
    fields.map(field => field.key.trim()).filter(Boolean)
  );
  if (!existingKeys.has(normalizedBase)) return normalizedBase;

  let index = 2;
  while (existingKeys.has(`${normalizedBase}_${index}`)) {
    index += 1;
  }
  return `${normalizedBase}_${index}`;
}

export function createTemplateFieldPreset(
  kind: TemplateFieldPresetKind,
  existingFields: CustomRecordTemplateField[] = []
): CustomRecordTemplateField {
  const presets: Record<
    TemplateFieldPresetKind,
    Omit<CustomRecordTemplateField, "id">
  > = {
    title: {
      key: "title",
      label: "标题",
      type: "text",
      slot: "title",
      required: true,
      placeholder: "例如：项目节点 / 睡眠记录",
      defaultValue: "",
      options: [],
    },
    number: {
      key: "value",
      label: "数值",
      type: "number",
      slot: "value",
      required: false,
      placeholder: "例如：10",
      defaultValue: "",
      options: [],
    },
    status: {
      key: "status",
      label: "状态",
      type: "select",
      slot: "tags",
      required: false,
      placeholder: "",
      defaultValue: "todo",
      options: ["todo", "doing", "done", "blocked"],
    },
    notes: {
      key: "notes",
      label: "说明",
      type: "textarea",
      slot: "notes",
      required: false,
      placeholder: "补充背景、过程或复盘结论",
      defaultValue: "",
      options: [],
    },
    tags: {
      key: "tags",
      label: "标签",
      type: "tags",
      slot: "tags",
      required: false,
      placeholder: "例如：health, review",
      defaultValue: "",
      options: [],
    },
  };
  const preset = presets[kind];

  return {
    id: createId("field"),
    ...preset,
    key: createUniqueTemplateFieldKey(existingFields, preset.key),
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
      id: "starter_reading_note",
      name: "阅读笔记",
      description: "记录书籍、论文、文章的阅读页数、主题和摘录。",
      recordType: "reading",
      defaultTitle: "阅读笔记",
      defaultUnit: "pages",
      defaultTags: ["reading"],
      fields: [
        {
          id: "reading_title",
          key: "title",
          label: "书名/文章",
          type: "text",
          slot: "title",
          required: true,
          placeholder: "例如：Designing Data-Intensive Applications",
          defaultValue: "",
          options: [],
        },
        {
          id: "reading_pages",
          key: "pages",
          label: "页数/进度",
          type: "number",
          slot: "value",
          required: false,
          placeholder: "例如：28",
          defaultValue: "",
          options: [],
        },
        {
          id: "reading_topic",
          key: "topic",
          label: "主题",
          type: "text",
          slot: "tags",
          required: false,
          placeholder: "例如：database / ai / writing",
          defaultValue: "",
          options: [],
        },
        {
          id: "reading_excerpt",
          key: "excerpt",
          label: "摘录/启发",
          type: "textarea",
          slot: "notes",
          required: false,
          placeholder: "最值得保留的一段理解",
          defaultValue: "",
          options: [],
        },
      ],
    },
    {
      id: "starter_mood_checkin",
      name: "情绪追踪",
      description: "记录情绪分数、触发因素和恢复动作。",
      recordType: "mood",
      defaultTitle: "情绪记录",
      defaultUnit: "score",
      defaultTags: ["health", "mood"],
      fields: [
        {
          id: "mood_label",
          key: "mood",
          label: "情绪状态",
          type: "select",
          slot: "title",
          required: true,
          placeholder: "",
          defaultValue: "stable",
          options: ["great", "stable", "tired", "anxious", "low"],
        },
        {
          id: "mood_score",
          key: "score",
          label: "情绪分数",
          type: "number",
          slot: "value",
          required: false,
          placeholder: "1-10",
          defaultValue: "",
          options: [],
        },
        {
          id: "mood_trigger",
          key: "trigger",
          label: "触发因素",
          type: "textarea",
          slot: "notes",
          required: false,
          placeholder: "今天主要受什么影响",
          defaultValue: "",
          options: [],
        },
        {
          id: "mood_recovery",
          key: "recovery_action",
          label: "恢复动作",
          type: "text",
          slot: "meta",
          required: false,
          placeholder: "例如：散步 / 早睡 / 暂停社交媒体",
          defaultValue: "",
          options: [],
        },
      ],
    },
    {
      id: "starter_habit_check",
      name: "习惯打卡",
      description: "记录习惯是否完成、次数和阻碍原因。",
      recordType: "habit",
      defaultTitle: "习惯打卡",
      defaultUnit: "times",
      defaultTags: ["habit"],
      fields: [
        {
          id: "habit_name",
          key: "habit_name",
          label: "习惯",
          type: "text",
          slot: "title",
          required: true,
          placeholder: "例如：背单词 / 早睡 / 拉伸",
          defaultValue: "",
          options: [],
        },
        {
          id: "habit_count",
          key: "count",
          label: "次数",
          type: "number",
          slot: "value",
          required: false,
          placeholder: "例如：1",
          defaultValue: "1",
          options: [],
        },
        {
          id: "habit_done",
          key: "completed",
          label: "是否完成",
          type: "boolean",
          slot: "meta",
          required: false,
          placeholder: "",
          defaultValue: "true",
          options: [],
        },
        {
          id: "habit_blocker",
          key: "blocker",
          label: "阻碍",
          type: "textarea",
          slot: "notes",
          required: false,
          placeholder: "没完成时写原因",
          defaultValue: "",
          options: [],
        },
      ],
    },
    {
      id: "starter_learning_session",
      name: "学习/训练日志",
      description: "记录任意学习主题、时长、结果和下一步。",
      recordType: "learning",
      defaultTitle: "学习日志",
      defaultUnit: "minutes",
      defaultTags: ["learning"],
      fields: [
        {
          id: "learning_topic",
          key: "topic",
          label: "主题",
          type: "text",
          slot: "title",
          required: true,
          placeholder: "例如：系统设计 / 英语听力 / 算法 DP",
          defaultValue: "",
          options: [],
        },
        {
          id: "learning_minutes",
          key: "minutes",
          label: "时长",
          type: "number",
          slot: "value",
          required: false,
          placeholder: "例如：90",
          defaultValue: "",
          options: [],
        },
        {
          id: "learning_result",
          key: "result",
          label: "结果",
          type: "select",
          slot: "tags",
          required: false,
          placeholder: "",
          defaultValue: "progress",
          options: ["progress", "done", "blocked", "review-needed"],
        },
        {
          id: "learning_next",
          key: "next_step",
          label: "下一步",
          type: "textarea",
          slot: "notes",
          required: false,
          placeholder: "下次继续做什么",
          defaultValue: "",
          options: [],
        },
      ],
    },
    {
      id: "starter_meeting_note",
      name: "会议纪要",
      description: "记录会议主题、参与者、结论和待办。",
      recordType: "meeting",
      defaultTitle: "会议纪要",
      defaultUnit: "",
      defaultTags: ["meeting"],
      fields: [
        {
          id: "meeting_topic",
          key: "topic",
          label: "主题",
          type: "text",
          slot: "title",
          required: true,
          placeholder: "例如：项目周会 / 需求讨论",
          defaultValue: "",
          options: [],
        },
        {
          id: "meeting_people",
          key: "participants",
          label: "参与者",
          type: "tags",
          slot: "meta",
          required: false,
          placeholder: "用逗号分隔",
          defaultValue: "",
          options: [],
        },
        {
          id: "meeting_decision",
          key: "decision",
          label: "关键结论",
          type: "textarea",
          slot: "notes",
          required: false,
          placeholder: "记录共识和决定",
          defaultValue: "",
          options: [],
        },
        {
          id: "meeting_action",
          key: "action_items",
          label: "待办",
          type: "textarea",
          slot: "meta",
          required: false,
          placeholder: "下一步、负责人、截止时间",
          defaultValue: "",
          options: [],
        },
      ],
    },
    {
      id: "starter_health_check",
      name: "健康指标",
      description: "记录体重、血压、体温、体脂等可量化健康指标。",
      recordType: "health-check",
      defaultTitle: "健康指标",
      defaultUnit: "",
      defaultTags: ["health"],
      fields: [
        {
          id: "health_metric",
          key: "metric",
          label: "指标",
          type: "select",
          slot: "title",
          required: true,
          placeholder: "",
          defaultValue: "weight",
          options: [
            "weight",
            "blood-pressure",
            "temperature",
            "body-fat",
            "other",
          ],
        },
        {
          id: "health_value",
          key: "value",
          label: "数值",
          type: "number",
          slot: "value",
          required: true,
          placeholder: "例如：63.2",
          defaultValue: "",
          options: [],
        },
        {
          id: "health_unit",
          key: "unit",
          label: "单位",
          type: "text",
          slot: "unit",
          required: false,
          placeholder: "kg / mmHg / ℃",
          defaultValue: "",
          options: [],
        },
        {
          id: "health_context",
          key: "context",
          label: "背景",
          type: "textarea",
          slot: "notes",
          required: false,
          placeholder: "测量时间、状态、异常说明",
          defaultValue: "",
          options: [],
        },
      ],
    },
    {
      id: "starter_medication",
      name: "用药/补剂",
      description: "记录用药、补剂、剂量和身体反馈。",
      recordType: "medication",
      defaultTitle: "用药记录",
      defaultUnit: "",
      defaultTags: ["health", "medication"],
      fields: [
        {
          id: "medication_name",
          key: "name",
          label: "名称",
          type: "text",
          slot: "title",
          required: true,
          placeholder: "药品或补剂名称",
          defaultValue: "",
          options: [],
        },
        {
          id: "medication_dose",
          key: "dose",
          label: "剂量",
          type: "text",
          slot: "meta",
          required: false,
          placeholder: "例如：1 片 / 500mg",
          defaultValue: "",
          options: [],
        },
        {
          id: "medication_time",
          key: "taken_time",
          label: "时间",
          type: "text",
          slot: "tags",
          required: false,
          placeholder: "morning / noon / night",
          defaultValue: "",
          options: [],
        },
        {
          id: "medication_effect",
          key: "effect",
          label: "反馈",
          type: "textarea",
          slot: "notes",
          required: false,
          placeholder: "效果、副作用、需要观察的点",
          defaultValue: "",
          options: [],
        },
      ],
    },
    {
      id: "starter_recovery_log",
      name: "恢复计划",
      description: "记录压力、睡眠、恢复动作和当天风险。",
      recordType: "recovery",
      defaultTitle: "恢复记录",
      defaultUnit: "score",
      defaultTags: ["health", "recovery"],
      fields: [
        {
          id: "recovery_focus",
          key: "focus",
          label: "恢复重点",
          type: "text",
          slot: "title",
          required: true,
          placeholder: "例如：补觉 / 降低训练负荷 / 散步",
          defaultValue: "",
          options: [],
        },
        {
          id: "recovery_score",
          key: "recovery_score",
          label: "恢复分",
          type: "number",
          slot: "value",
          required: false,
          placeholder: "1-10",
          defaultValue: "",
          options: [],
        },
        {
          id: "recovery_risk",
          key: "risk",
          label: "风险",
          type: "select",
          slot: "tags",
          required: false,
          placeholder: "",
          defaultValue: "normal",
          options: ["low", "normal", "high"],
        },
        {
          id: "recovery_notes",
          key: "notes",
          label: "说明",
          type: "textarea",
          slot: "notes",
          required: false,
          placeholder: "今天为什么需要恢复，下一步怎么调整",
          defaultValue: "",
          options: [],
        },
      ],
    },
    {
      id: "starter_travel_log",
      name: "旅行/出行",
      description: "记录地点、花费、事项和后续安排。",
      recordType: "travel",
      defaultTitle: "出行记录",
      defaultUnit: "yuan",
      defaultTags: ["travel"],
      fields: [
        {
          id: "travel_place",
          key: "place",
          label: "地点",
          type: "text",
          slot: "title",
          required: true,
          placeholder: "城市 / 景点 / 路线",
          defaultValue: "",
          options: [],
        },
        {
          id: "travel_cost",
          key: "cost",
          label: "花费",
          type: "number",
          slot: "value",
          required: false,
          placeholder: "例如：128",
          defaultValue: "",
          options: [],
        },
        {
          id: "travel_type",
          key: "travel_type",
          label: "类型",
          type: "select",
          slot: "tags",
          required: false,
          placeholder: "",
          defaultValue: "trip",
          options: ["commute", "trip", "errand", "family", "other"],
        },
        {
          id: "travel_notes",
          key: "notes",
          label: "记录",
          type: "textarea",
          slot: "notes",
          required: false,
          placeholder: "路线、体验、需要保留的信息",
          defaultValue: "",
          options: [],
        },
      ],
    },
    {
      id: "starter_idea_capture",
      name: "灵感/想法",
      description: "快速沉淀想法、价值、下一步实验和相关标签。",
      recordType: "idea",
      defaultTitle: "想法记录",
      defaultUnit: "",
      defaultTags: ["idea"],
      fields: [
        {
          id: "idea_title",
          key: "idea",
          label: "想法",
          type: "text",
          slot: "title",
          required: true,
          placeholder: "一句话描述",
          defaultValue: "",
          options: [],
        },
        {
          id: "idea_area",
          key: "area",
          label: "领域",
          type: "text",
          slot: "tags",
          required: false,
          placeholder: "product / learning / life / ai",
          defaultValue: "",
          options: [],
        },
        {
          id: "idea_value",
          key: "value",
          label: "价值",
          type: "textarea",
          slot: "notes",
          required: false,
          placeholder: "它解决什么问题，为什么值得做",
          defaultValue: "",
          options: [],
        },
        {
          id: "idea_next",
          key: "next_experiment",
          label: "下一步实验",
          type: "textarea",
          slot: "meta",
          required: false,
          placeholder: "最小可验证动作",
          defaultValue: "",
          options: [],
        },
      ],
    },
    {
      id: "starter_incident_review",
      name: "问题复盘",
      description: "记录故障、失误、根因、影响和修复动作。",
      recordType: "incident",
      defaultTitle: "问题复盘",
      defaultUnit: "",
      defaultTags: ["review", "incident"],
      fields: [
        {
          id: "incident_title",
          key: "title",
          label: "问题",
          type: "text",
          slot: "title",
          required: true,
          placeholder: "发生了什么",
          defaultValue: "",
          options: [],
        },
        {
          id: "incident_severity",
          key: "severity",
          label: "严重度",
          type: "select",
          slot: "tags",
          required: false,
          placeholder: "",
          defaultValue: "medium",
          options: ["low", "medium", "high", "critical"],
        },
        {
          id: "incident_root_cause",
          key: "root_cause",
          label: "根因",
          type: "textarea",
          slot: "notes",
          required: false,
          placeholder: "为什么发生",
          defaultValue: "",
          options: [],
        },
        {
          id: "incident_fix",
          key: "fix",
          label: "修复动作",
          type: "textarea",
          slot: "meta",
          required: false,
          placeholder: "已经做了什么，还需要做什么",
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
    {
      id: "starter_ai_plan_refinement",
      name: "AI 修正计划",
      description:
        "保存基于计划复查结果生成的修正计划，让复查后的下一轮执行重新进入追踪。",
      recordType: "ai-plan-refinement",
      defaultTitle: "AI 修正计划",
      defaultUnit: "",
      defaultTags: ["ai", "plan", "refinement", "week"],
      fields: [
        {
          id: "ai_plan_refinement_goal",
          key: "goal",
          label: "修正目标",
          type: "text",
          slot: "tags",
          required: false,
          placeholder: "这份修正计划想解决什么偏差",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_plan_refinement_horizon",
          key: "horizon",
          label: "计划周期",
          type: "select",
          slot: "tags",
          required: false,
          placeholder: "",
          defaultValue: "week",
          options: ["day", "week"],
        },
        {
          id: "ai_plan_refinement_reason",
          key: "refinement_reason",
          label: "修正来源",
          type: "text",
          slot: "meta",
          required: false,
          placeholder: "例如：AI 计划复查",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_plan_refinement_context",
          key: "refinement_context",
          label: "修正上下文",
          type: "textarea",
          slot: "meta",
          required: false,
          placeholder: "保存生成修正计划时使用的计划、复查和证据上下文",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_plan_refinement_source",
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
      id: "starter_ai_plan_evidence",
      name: "AI 计划执行证据",
      description:
        "补记 AI 计划后的实际执行结果、匹配信号和缺口，供后续复查判断计划是否真的推进。",
      recordType: "ai-plan-evidence",
      defaultTitle: "AI 执行证据",
      defaultUnit: "%",
      defaultTags: ["ai", "plan-evidence", "evidence"],
      fields: [
        {
          id: "ai_plan_evidence_title",
          key: "evidence_title",
          label: "证据标题",
          type: "text",
          slot: "title",
          required: true,
          placeholder: "例如：完成算法复盘 / 补齐项目测试",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_plan_evidence_source_plan",
          key: "source_plan",
          label: "来源计划",
          type: "text",
          slot: "meta",
          required: false,
          placeholder: "对应的 AI 计划或修正计划",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_plan_evidence_status",
          key: "evidence_status",
          label: "执行状态",
          type: "select",
          slot: "tags",
          required: false,
          placeholder: "",
          defaultValue: "done",
          options: ["done", "partial", "blocked", "skipped"],
        },
        {
          id: "ai_plan_evidence_score",
          key: "evidence_score",
          label: "证据强度",
          type: "number",
          slot: "value",
          required: false,
          placeholder: "0-100",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_plan_evidence_signals",
          key: "plan_signals",
          label: "匹配计划信号",
          type: "tags",
          slot: "tags",
          required: false,
          placeholder: "例如：algorithm, project",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_plan_evidence_result",
          key: "evidence_result",
          label: "实际完成",
          type: "textarea",
          slot: "notes",
          required: false,
          placeholder: "实际完成了什么，以及为什么能作为计划执行证据",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_plan_evidence_verification",
          key: "verification_method",
          label: "验证方式",
          type: "textarea",
          slot: "meta",
          required: false,
          placeholder: "例如：测试通过、复盘截图、文件产物、运行日志或人工验收",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_plan_evidence_artifact",
          key: "artifact_ref",
          label: "证据产物",
          type: "text",
          slot: "meta",
          required: false,
          placeholder: "可填写文件名、链接、commit、记录 ID 或截图说明",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_plan_evidence_gap",
          key: "next_gap",
          label: "剩余缺口",
          type: "textarea",
          slot: "meta",
          required: false,
          placeholder: "还缺什么证据或下一步动作",
          defaultValue: "",
          options: [],
        },
      ],
    },
    {
      id: "starter_ai_plan_followup_review",
      name: "AI 计划复查",
      description:
        "保存 AI 对计划执行证据的复查结果，用于持续追踪计划是否真的被推进。",
      recordType: "ai-plan-followup-review",
      defaultTitle: "AI 计划复查",
      defaultUnit: "%",
      defaultTags: ["ai", "review", "plan-followup"],
      fields: [
        {
          id: "ai_plan_followup_source_plan",
          key: "source_plan",
          label: "来源计划",
          type: "text",
          slot: "meta",
          required: false,
          placeholder: "被复查的 AI 计划标题",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_plan_followup_status",
          key: "plan_status",
          label: "执行状态",
          type: "select",
          slot: "tags",
          required: false,
          placeholder: "",
          defaultValue: "",
          options: ["no-plan", "waiting", "active", "stale"],
        },
        {
          id: "ai_plan_followup_quality",
          key: "evidence_quality",
          label: "证据质量",
          type: "select",
          slot: "tags",
          required: false,
          placeholder: "",
          defaultValue: "",
          options: ["none", "weak", "partial", "strong"],
        },
        {
          id: "ai_plan_followup_score",
          key: "evidence_score",
          label: "证据评分",
          type: "number",
          slot: "meta",
          required: false,
          placeholder: "0-100",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_plan_followup_alignment",
          key: "alignment_rate",
          label: "对齐率",
          type: "number",
          slot: "value",
          required: false,
          placeholder: "0-100",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_plan_followup_records",
          key: "follow_up_records",
          label: "后续记录数",
          type: "number",
          slot: "meta",
          required: false,
          placeholder: "",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_plan_followup_aligned",
          key: "aligned_records",
          label: "对齐记录数",
          type: "number",
          slot: "meta",
          required: false,
          placeholder: "",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_plan_followup_unmatched",
          key: "unmatched_records",
          label: "未匹配记录数",
          type: "number",
          slot: "meta",
          required: false,
          placeholder: "",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_plan_followup_signals",
          key: "plan_signals",
          label: "计划信号",
          type: "tags",
          slot: "tags",
          required: false,
          placeholder: "从计划中提取的标签",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_plan_followup_matching",
          key: "matching_signals",
          label: "匹配信号",
          type: "tags",
          slot: "tags",
          required: false,
          placeholder: "后续记录命中的标签",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_plan_followup_source",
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
      id: "starter_ai_governance_snapshot",
      name: "AI 治理快照",
      description:
        "记录 Dashboard AI 治理评分、风险指标和治理建议，用于长期趋势复盘。",
      recordType: "ai-governance-snapshot",
      defaultTitle: "AI 治理快照",
      defaultUnit: "score",
      defaultTags: ["ai", "governance", "snapshot"],
      fields: [
        {
          id: "ai_governance_snapshot_title",
          key: "snapshot_title",
          label: "快照标题",
          type: "text",
          slot: "title",
          required: true,
          placeholder: "例如：AI 治理快照 2026-05-05",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_governance_snapshot_score",
          key: "governance_score",
          label: "治理评分",
          type: "number",
          slot: "value",
          required: false,
          placeholder: "0-100",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_governance_snapshot_level",
          key: "governance_level",
          label: "治理状态",
          type: "select",
          slot: "tags",
          required: false,
          placeholder: "",
          defaultValue: "watch",
          options: ["critical", "watch", "stable", "empty"],
        },
        {
          id: "ai_governance_snapshot_summary",
          key: "risk_summary",
          label: "风险摘要",
          type: "textarea",
          slot: "notes",
          required: false,
          placeholder: "运行失败、审批风险、资产体检、证据债务等摘要",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_governance_snapshot_issues",
          key: "issue_count",
          label: "处置项数",
          type: "number",
          slot: "meta",
          required: false,
          placeholder: "例如：3",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_governance_snapshot_actions",
          key: "action_count",
          label: "可执行行动数",
          type: "number",
          slot: "meta",
          required: false,
          placeholder: "例如：4",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_governance_snapshot_dismissed_actions",
          key: "dismissed_action_count",
          label: "已暂隐行动数",
          type: "number",
          slot: "meta",
          required: false,
          placeholder: "例如：1",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_governance_snapshot_completed_actions",
          key: "completed_action_count",
          label: "已处理行动数",
          type: "number",
          slot: "meta",
          required: false,
          placeholder: "例如：2",
          defaultValue: "",
          options: [],
        },
      ],
    },
    {
      id: "starter_ai_governance_action_plan",
      name: "AI 治理处置计划",
      description:
        "记录一次 AI 治理处置队列、处理入口和验收标准，适合跟踪治理闭环。",
      recordType: "ai-governance-action-plan",
      defaultTitle: "AI 治理处置计划",
      defaultUnit: "items",
      defaultTags: ["ai", "governance", "action-plan"],
      fields: [
        {
          id: "ai_governance_action_plan_title",
          key: "plan_title",
          label: "计划标题",
          type: "text",
          slot: "title",
          required: true,
          placeholder: "例如：处理高风险审批和失败运行",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_governance_action_plan_count",
          key: "issue_count",
          label: "处置项数",
          type: "number",
          slot: "value",
          required: false,
          placeholder: "例如：4",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_governance_action_plan_priority",
          key: "priority",
          label: "优先级",
          type: "select",
          slot: "tags",
          required: false,
          placeholder: "",
          defaultValue: "watch",
          options: ["critical", "watch", "routine"],
        },
        {
          id: "ai_governance_action_plan_items",
          key: "action_items",
          label: "处置清单",
          type: "textarea",
          slot: "notes",
          required: false,
          placeholder: "逐条写清要处理的审批、运行、证据或资产问题",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_governance_action_plan_acceptance",
          key: "acceptance_criteria",
          label: "验收标准",
          type: "textarea",
          slot: "meta",
          required: false,
          placeholder: "如何判断这次治理已完成",
          defaultValue: "",
          options: [],
        },
      ],
    },
    {
      id: "starter_ai_provider_health_report",
      name: "AI Provider 健康报告",
      description:
        "记录 OpenAI、Anthropic、Ollama 或兼容接口的成功率、失败和最近问题。",
      recordType: "ai-provider-health-report",
      defaultTitle: "AI Provider 健康报告",
      defaultUnit: "providers",
      defaultTags: ["ai", "provider", "governance", "health"],
      fields: [
        {
          id: "ai_provider_health_title",
          key: "report_title",
          label: "报告标题",
          type: "text",
          slot: "title",
          required: true,
          placeholder: "例如：Provider 健康报告 2026-05-05",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_provider_health_unstable",
          key: "unstable_providers",
          label: "需关注接口数",
          type: "number",
          slot: "value",
          required: false,
          placeholder: "例如：2",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_provider_health_status",
          key: "provider_status",
          label: "总体状态",
          type: "select",
          slot: "tags",
          required: false,
          placeholder: "",
          defaultValue: "watch",
          options: ["stable", "watch", "critical"],
        },
        {
          id: "ai_provider_health_summary",
          key: "health_summary",
          label: "健康摘要",
          type: "textarea",
          slot: "notes",
          required: false,
          placeholder: "逐个 provider 记录成功率、失败数、警告和最近问题",
          defaultValue: "",
          options: [],
        },
        {
          id: "ai_provider_health_baseline",
          key: "baseline_context",
          label: "变更基线",
          type: "textarea",
          slot: "meta",
          required: false,
          placeholder: "切换模型、baseUrl 或参数前后的对比说明",
          defaultValue: "",
          options: [],
        },
      ],
    },
  ]);

export function getStarterCustomRecordTemplates() {
  return STARTER_TEMPLATES;
}

function normalizeTemplateLookupText(value: string) {
  return value.trim().toLocaleLowerCase();
}

function templateHasAnyToken(
  template: CustomRecordTemplate,
  tokens: readonly string[]
) {
  const text = normalizeTemplateLookupText(
    [
      template.id,
      template.name,
      template.description,
      template.recordType,
      template.defaultTitle,
      template.defaultUnit,
      ...template.defaultTags,
    ].join(" ")
  );
  return tokens.some(token => text.includes(token));
}

export function inferCustomRecordTemplateCategory(
  template: CustomRecordTemplate
): CustomRecordTemplateCategory {
  const recordType = normalizeTemplateLookupText(template.recordType);
  const tags = template.defaultTags.map(normalizeTemplateLookupText);

  if (recordType.startsWith("ai-") || tags.includes("ai")) return "ai";
  if (recordType === "project") return "project";
  if (
    ["reading", "learning-session", "study", "course", "paper"].includes(
      recordType
    )
  ) {
    return "learning";
  }
  if (
    [
      "workout",
      "mood",
      "habit",
      "health-check",
      "medication",
      "recovery",
      "sleep",
    ].includes(recordType) ||
    tags.some(tag => ["health", "mood", "habit"].includes(tag))
  ) {
    return "health";
  }
  if (
    ["expense", "finance", "budget", "payment"].includes(recordType) ||
    tags.includes("finance")
  ) {
    return "finance";
  }
  if (
    ["meeting", "incident", "worklog", "weekly-report"].includes(recordType) ||
    templateHasAnyToken(template, ["会议", "复盘", "incident", "meeting"])
  ) {
    return "work";
  }
  if (
    ["travel", "idea", "journal", "life"].includes(recordType) ||
    tags.some(tag => ["travel", "idea", "life"].includes(tag))
  ) {
    return "life";
  }

  return "other";
}

export function formatCustomRecordTemplateCategoryLabel(
  category: CustomRecordTemplateCategory
) {
  switch (category) {
    case "ai":
      return "AI";
    case "project":
      return "项目";
    case "learning":
      return "学习";
    case "health":
      return "健康";
    case "finance":
      return "财务";
    case "work":
      return "工作";
    case "life":
      return "生活";
    case "other":
      return "其他";
  }
}

export function buildCustomRecordTemplateSearchText(
  template: CustomRecordTemplate
) {
  const category = inferCustomRecordTemplateCategory(template);
  return normalizeTemplateLookupText(
    [
      template.id,
      template.name,
      template.description,
      template.recordType,
      template.defaultTitle,
      template.defaultUnit,
      ...template.defaultTags,
      category,
      formatCustomRecordTemplateCategoryLabel(category),
      ...template.fields.flatMap(field => [
        field.key,
        field.label,
        field.type,
        field.slot,
        field.placeholder,
        field.defaultValue,
        ...field.options,
      ]),
    ].join(" ")
  );
}

export function matchesCustomRecordTemplateQuery(
  template: CustomRecordTemplate,
  query: string
) {
  const tokens = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;

  const searchText = buildCustomRecordTemplateSearchText(template);
  return tokens.every(token => searchText.includes(token));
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

  const importedIds = new Set(
    input.importedTemplates.map(template => template.id)
  );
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
