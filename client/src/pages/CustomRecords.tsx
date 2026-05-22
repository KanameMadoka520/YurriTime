import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { useConsumeRouteQuery } from "@/hooks/useConsumeRouteQuery";
import { useDelayedHighlightScroll } from "@/hooks/useDelayedHighlightScroll";
import { useScrollTargetRegistry } from "@/hooks/useScrollTargetRegistry";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import DeferredSection from "@/components/DeferredSection";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  AI_ASSISTANT_ASSETS_KEY,
  createAiMemoryCardFromCustomRecord,
  getDefaultAiWorkspaceAssets,
  parseAiWorkspaceAssets,
  serializeAiWorkspaceAssets,
  type AiWorkspaceAssets,
  upsertAiMemoryCard,
} from "@/lib/aiWorkspace";
import {
  parseAiArtifactRecordSource,
  stripAiArtifactRecordSourceLine,
} from "@/lib/aiArtifactRecords";
import {
  CUSTOM_RECORD_TEMPLATES_KEY,
  CUSTOM_RECORD_TEMPLATE_CATEGORIES,
  buildCustomRecordTemplatePackage,
  buildCustomRecordPayloadFromTemplate,
  createDefaultTemplate,
  createDefaultTemplateField,
  createFieldKeyFromLabel,
  createTemplateFieldPreset,
  createTemplateInitialValues,
  createTemplateValuesFromRecord,
  formatCustomRecordTemplateCategoryLabel,
  getStarterCustomRecordTemplates,
  inferCustomRecordTemplateCategory,
  mergeImportedCustomRecordTemplates,
  matchesCustomRecordTemplateQuery,
  parseCustomRecordTemplatePackage,
  parseCustomRecordTemplates,
  parseStructuredCustomRecordNotes,
  parseTemplateDefaultValue,
  parseTemplateFieldOptions,
  serializeCustomRecordTemplates,
  summarizeStructuredTemplateFields,
  type CustomRecordTemplate,
  type CustomRecordTemplateCategory,
  type CustomRecordTemplateField,
  type CustomRecordTemplateFieldSlot,
  type CustomRecordTemplateFieldType,
  type TemplateFieldPresetKind,
  type TemplateRecordValue,
} from "@/lib/customRecordTemplates";
import {
  REVIEW_TRENDS_PRESETS_KEY,
  parseReviewPresets,
} from "@/lib/reviewPresets";
import {
  buildCustomRecordsHref,
  parseCustomRecordsRoute,
  type CustomRecordsTemplateValues,
} from "@/lib/recordsRoute";
import { buildAiAssistantHref } from "@/lib/aiAssistantRoute";
import { buildAiRunLogHref } from "@/lib/aiRunLogRoute";
import {
  buildCustomRecordTemplateRecommendations,
  getCustomRecordTemplateUsageStats,
  summarizeCustomRecordTemplateUsage,
  type CustomRecordTemplateRecommendation,
} from "@/lib/customRecordTemplateInsights";
import { buildCustomRecordTemplateAiDraftHref } from "@/lib/customRecordTemplateActions";
import {
  CUSTOM_RECORD_PERIOD_FILTERS,
  buildCustomRecordsAiReviewHref,
  filterCustomRecordsForView,
  formatCustomRecordPeriodFilterLabel,
  formatCustomRecordsCsv,
  type CustomRecordActionRecord,
  type CustomRecordPeriodFilter,
} from "@/lib/customRecordActions";
import { summarizeCustomRecordTemplateQuality } from "@/lib/customRecordTemplateQuality";
import { buildCustomRecordTemplateOptimizationHref } from "@/lib/customRecordTemplateOptimization";
import { formatFeatureLabel } from "@/lib/aiDisplay";
import { motion } from "framer-motion";
import {
  Brain,
  Download,
  FileText,
  Plus,
  Pencil,
  Trash2,
  Upload,
  Hash,
  Sparkles,
  Search as SearchIcon,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { useSearch } from "wouter";

const CustomRecordsCharts = lazy(
  () => import("@/components/charts/CustomRecordsCharts")
);
const CustomRecordFieldAnalytics = lazy(
  () => import("@/components/charts/CustomRecordFieldAnalytics")
);

function buildCustomRecordsReviewTrendHref(input: {
  type: string;
  period: CustomRecordPeriodFilter;
}) {
  const params = new URLSearchParams({
    period: input.period === "7d" ? "week" : "month",
  });
  if (input.type !== "all") {
    params.set("recordType", input.type);
  }
  return `/review?${params.toString()}`;
}

function buildCustomRecordsReviewPresetHref(input: { presetId: string }) {
  const params = new URLSearchParams({
    preset: input.presetId,
  });
  return `/review?${params.toString()}`;
}

type CustomRecordFormState = {
  date: string;
  recordType: string;
  title: string;
  value: string;
  unit: string;
  tagsText: string;
  notes: string;
};

type TemplateEntryFormState = {
  date: string;
  userNotes: string;
  values: Record<string, TemplateRecordValue>;
};

type TemplateUsageFilter = "all" | "used" | "unused" | "starter";

type CustomRecordViewSeed = {
  id: number;
  date: string;
  createdAt?: string | Date | null;
  title: string;
  recordType: string;
  value: number | null;
  unit?: string | null;
  tags: readonly string[];
  notes?: string | null;
};

function createDefaultFormState(): CustomRecordFormState {
  return {
    date: new Date().toISOString().split("T")[0],
    recordType: "",
    title: "",
    value: "",
    unit: "",
    tagsText: "",
    notes: "",
  };
}

function createTemplateFormState(
  template?: CustomRecordTemplate
): CustomRecordTemplate {
  return template
    ? {
        ...template,
        fields: template.fields.map(field => ({ ...field })),
      }
    : createDefaultTemplate();
}

function toFormState(record?: {
  date: string;
  recordType: string;
  title: string;
  value: number | null;
  unit: string;
  tags: string[];
  notes: string;
}): CustomRecordFormState {
  if (!record) return createDefaultFormState();

  return {
    date: record.date,
    recordType: record.recordType,
    title: record.title,
    value: record.value == null ? "" : String(record.value),
    unit: record.unit,
    tagsText: record.tags.join(", "),
    notes: record.notes,
  };
}

function parseTags(value: string) {
  return value
    .split(",")
    .map(tag => tag.trim())
    .filter(Boolean);
}

function buildEnrichedCustomRecord<T extends CustomRecordViewSeed>(
  record: T,
  templates: readonly CustomRecordTemplate[]
) {
  const parsedNotes = parseStructuredCustomRecordNotes(record.notes ?? "");
  const aiArtifactSource = parseAiArtifactRecordSource(parsedNotes.plainNotes);
  const matchedTemplate =
    templates.find(template => template.id === parsedNotes.meta?.templateId) ??
    null;

  return {
    ...record,
    unit: record.unit ?? "",
    notes: record.notes ?? "",
    plainNotes: aiArtifactSource
      ? stripAiArtifactRecordSourceLine(parsedNotes.plainNotes)
      : parsedNotes.plainNotes,
    aiArtifactSource,
    structuredMeta: parsedNotes.meta,
    template: matchedTemplate,
    structuredFields: summarizeStructuredTemplateFields(
      matchedTemplate,
      parsedNotes.meta?.fieldValues ?? null
    ),
  };
}

function formatUsageRatio(value: number) {
  return `${Math.round(value * 100)}%`;
}

function formatTemplateLastUsedLabel(value: string | null) {
  return value ? `最近 ${value}` : "尚未使用";
}

function isTemplateEntryValueEmpty(value: TemplateRecordValue) {
  if (value == null) return true;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "boolean") return false;
  if (typeof value === "number") return Number.isNaN(value);
  return value.trim().length === 0;
}

function listMissingRequiredTemplateFields(
  template: CustomRecordTemplate,
  values: Record<string, TemplateRecordValue>
) {
  return template.fields.filter(
    field => field.required && isTemplateEntryValueEmpty(values[field.key])
  );
}

function buildTemplateQualityQuickFix(
  template: CustomRecordTemplate,
  issueId: string
) {
  const nextTemplate: CustomRecordTemplate = {
    ...template,
    defaultTags: [...template.defaultTags],
    fields: template.fields.map(field => ({ ...field })),
  };
  let highlightFieldKey = "";

  const ensureDefaultTag = () => {
    if (nextTemplate.defaultTags.length > 0) return;
    const fallbackTag =
      nextTemplate.recordType.trim() ||
      inferCustomRecordTemplateCategory(nextTemplate);
    nextTemplate.defaultTags = [fallbackTag];
  };

  const addPresetField = (kind: TemplateFieldPresetKind) => {
    const field = createTemplateFieldPreset(kind, nextTemplate.fields);
    nextTemplate.fields = [...nextTemplate.fields, field];
    highlightFieldKey = field.key;
    return field;
  };

  switch (issueId) {
    case "no-fields": {
      addPresetField("title");
      addPresetField("notes");
      ensureDefaultTag();
      highlightFieldKey = nextTemplate.fields[0]?.key ?? "";
      break;
    }
    case "missing-title-source": {
      const titleField = nextTemplate.fields.find(
        field => field.slot === "title"
      );
      if (titleField) {
        nextTemplate.defaultTitle = nextTemplate.name.trim() || "记录";
        highlightFieldKey = titleField.key;
      } else {
        addPresetField("title");
      }
      break;
    }
    case "no-required-fields": {
      const requiredField =
        nextTemplate.fields.find(field => field.slot === "title") ??
        nextTemplate.fields[0] ??
        null;
      if (requiredField) {
        nextTemplate.fields = nextTemplate.fields.map(field =>
          field.id === requiredField.id ? { ...field, required: true } : field
        );
        highlightFieldKey = requiredField.key;
      }
      break;
    }
    case "missing-default-tags": {
      ensureDefaultTag();
      break;
    }
    case "select-without-options": {
      const targetField = nextTemplate.fields.find(
        field => field.type === "select" && field.options.length === 0
      );
      if (targetField) {
        nextTemplate.fields = nextTemplate.fields.map(field =>
          field.id === targetField.id
            ? { ...field, options: ["todo", "doing", "done", "blocked"] }
            : field
        );
        highlightFieldKey = targetField.key;
      }
      break;
    }
    case "weak-placeholders": {
      nextTemplate.fields = nextTemplate.fields.map(field =>
        field.placeholder.trim()
          ? field
          : { ...field, placeholder: `请填写${field.label}` }
      );
      highlightFieldKey =
        nextTemplate.fields.find(field => field.placeholder.trim())?.key ?? "";
      break;
    }
    case "low-review-value": {
      addPresetField("status");
      break;
    }
    default:
      break;
  }

  return {
    template: nextTemplate,
    highlightFieldKey,
  };
}

function downloadTextFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], {
    type,
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

function createTemplateDraftFromRecommendation(
  recommendation: CustomRecordTemplateRecommendation
): CustomRecordTemplate {
  const recordType = recommendation.recordType ?? "";
  return {
    ...createDefaultTemplate(),
    name: recordType ? `${recordType} 模板` : "新的记录模板",
    recordType,
    defaultTitle: recordType ? `${recordType} 记录` : "",
    defaultTags: recordType ? [recordType] : [],
  };
}

function createTemplateEntryFormState(
  template: CustomRecordTemplate,
  record?: {
    date: string;
    title: string;
    value: number | null;
    unit: string;
    tags: string[];
    notes: string;
  }
): TemplateEntryFormState {
  if (!record) {
    return {
      date: new Date().toISOString().split("T")[0],
      userNotes: "",
      values: createTemplateInitialValues(template),
    };
  }

  const restored = createTemplateValuesFromRecord(template, record);
  return {
    date: record.date,
    userNotes: restored.plainNotes,
    values: restored.values,
  };
}

function coerceRouteTemplateValue(
  field: CustomRecordTemplateField,
  value: string
): TemplateRecordValue {
  switch (field.type) {
    case "number": {
      const parsed = Number(value);
      return Number.isNaN(parsed) ? null : parsed;
    }
    case "boolean":
      return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
    case "tags":
      return parseTags(value);
    default:
      return value;
  }
}

function createTemplateEntryFormStateFromRoute(
  template: CustomRecordTemplate,
  input: {
    values: CustomRecordsTemplateValues;
    notes: string;
  }
): TemplateEntryFormState {
  const values = createTemplateInitialValues(template);

  for (const field of template.fields) {
    const routeValue = input.values[field.key];
    if (routeValue === undefined) continue;
    values[field.key] = coerceRouteTemplateValue(field, routeValue);
  }

  return {
    date: new Date().toISOString().split("T")[0],
    userNotes: input.notes,
    values,
  };
}

function renderTemplateValueInput(
  field: CustomRecordTemplateField,
  value: TemplateRecordValue,
  onChange: (next: TemplateRecordValue) => void,
  options?: {
    inputId?: string;
    labelId?: string;
  }
) {
  const inputId = options?.inputId;
  const labelId = options?.labelId;

  switch (field.type) {
    case "textarea":
      return (
        <Textarea
          id={inputId}
          aria-label={field.label}
          aria-labelledby={labelId}
          value={typeof value === "string" ? value : ""}
          onChange={event => onChange(event.target.value)}
          rows={3}
          placeholder={field.placeholder || undefined}
        />
      );
    case "number":
      return (
        <Input
          id={inputId}
          aria-label={field.label}
          aria-labelledby={labelId}
          type="number"
          value={
            value == null || typeof value === "boolean" ? "" : String(value)
          }
          onChange={event => {
            const nextValue = event.target.value.trim();
            onChange(nextValue === "" ? null : Number(nextValue));
          }}
          placeholder={field.placeholder || undefined}
        />
      );
    case "select":
      return (
        <Select
          value={typeof value === "string" ? value : ""}
          onValueChange={nextValue => onChange(nextValue)}
        >
          <SelectTrigger
            id={inputId}
            aria-label={field.label}
            aria-labelledby={labelId}
          >
            <SelectValue placeholder={field.placeholder || "选择一项"} />
          </SelectTrigger>
          <SelectContent>
            {field.options.map(option => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    case "boolean":
      return (
        <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-background/40 px-4 py-3">
          <Checkbox
            id={inputId}
            aria-label={field.label}
            aria-labelledby={labelId}
            checked={value === true}
            onCheckedChange={checked => onChange(checked === true)}
          />
          <span className="text-sm text-muted-foreground">勾选表示“是”</span>
        </div>
      );
    case "date":
      return (
        <Input
          id={inputId}
          aria-label={field.label}
          aria-labelledby={labelId}
          type="date"
          value={typeof value === "string" ? value : ""}
          onChange={event => onChange(event.target.value)}
        />
      );
    case "tags":
      return (
        <Input
          id={inputId}
          aria-label={field.label}
          aria-labelledby={labelId}
          value={Array.isArray(value) ? value.join(", ") : ""}
          onChange={event => onChange(parseTags(event.target.value))}
          placeholder={field.placeholder || "用逗号分隔多个标签"}
        />
      );
    case "text":
    default:
      return (
        <Input
          id={inputId}
          aria-label={field.label}
          aria-labelledby={labelId}
          value={typeof value === "string" ? value : ""}
          onChange={event => onChange(event.target.value)}
          placeholder={field.placeholder || undefined}
        />
      );
  }
}

const RECORD_PRESETS = [
  { label: "体重", recordType: "weight", title: "体重记录", unit: "kg" },
  { label: "阅读", recordType: "reading", title: "阅读记录", unit: "pages" },
  { label: "习惯", recordType: "habit", title: "习惯打卡", unit: "times" },
  { label: "运动", recordType: "workout", title: "运动记录", unit: "km" },
  { label: "开销", recordType: "expense", title: "支出记录", unit: "yuan" },
  { label: "情绪", recordType: "mood", title: "情绪记录", unit: "score" },
] as const;

export default function CustomRecords() {
  const routeSearch = useSearch();
  const { registerScrollTarget, scrollToTarget } =
    useScrollTargetRegistry<string>();
  const utils = trpc.useUtils();
  const recordsQuery = trpc.customRecord.list.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  });
  const records = recordsQuery.data ?? [];
  const templatesQuery = trpc.settings.get.useQuery(
    { key: CUSTOM_RECORD_TEMPLATES_KEY },
    {
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const aiAssetsQuery = trpc.settings.get.useQuery(
    { key: AI_ASSISTANT_ASSETS_KEY },
    {
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const reviewPresetsQuery = trpc.settings.get.useQuery(
    { key: REVIEW_TRENDS_PRESETS_KEY },
    {
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const [dialogOpen, setDialogOpen] = useState(false);
  const [templateEditorOpen, setTemplateEditorOpen] = useState(false);
  const [templateEntryOpen, setTemplateEntryOpen] = useState(false);
  const [filterType, setFilterType] = useState("all");
  const [recordSearchQuery, setRecordSearchQuery] = useState("");
  const [recordPeriodFilter, setRecordPeriodFilter] =
    useState<CustomRecordPeriodFilter>("all");
  const [templateSearchQuery, setTemplateSearchQuery] = useState("");
  const [templateCategoryFilter, setTemplateCategoryFilter] = useState<
    CustomRecordTemplateCategory | "all"
  >("all");
  const [templateUsageFilter, setTemplateUsageFilter] =
    useState<TemplateUsageFilter>("all");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<CustomRecordFormState>(
    createDefaultFormState
  );
  const [templates, setTemplates] = useState<CustomRecordTemplate[]>(
    getStarterCustomRecordTemplates
  );
  const [workspaceAssets, setWorkspaceAssets] = useState<AiWorkspaceAssets>(
    getDefaultAiWorkspaceAssets
  );
  const [hasHydratedTemplates, setHasHydratedTemplates] = useState(false);
  const [hasHydratedAiAssets, setHasHydratedAiAssets] = useState(false);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(
    null
  );
  const [templateForm, setTemplateForm] = useState<CustomRecordTemplate>(
    createDefaultTemplate
  );
  const [highlightTemplateEditorFieldKey, setHighlightTemplateEditorFieldKey] =
    useState("");
  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(null);
  const [templateEntryEditingId, setTemplateEntryEditingId] = useState<
    number | null
  >(null);
  const [highlightTemplateCardId, setHighlightTemplateCardId] = useState<
    string | null
  >(null);
  const [highlightRecordId, setHighlightRecordId] = useState<number | null>(
    null
  );
  const [highlightTemplateFieldKey, setHighlightTemplateFieldKey] =
    useState("");
  const [templateEntryForm, setTemplateEntryForm] =
    useState<TemplateEntryFormState>({
      date: new Date().toISOString().split("T")[0],
      userNotes: "",
      values: {},
    });
  const templateImportInputRef = useRef<HTMLInputElement | null>(null);
  const pendingTemplateImportModeRef = useRef<"merge" | "replace">("merge");
  const templateImportReadSequenceRef = useRef(0);
  const starterTemplatesById = useMemo(
    () =>
      new Map(
        getStarterCustomRecordTemplates().map(template => [
          template.id,
          template,
        ])
      ),
    []
  );
  const reviewPresets = useMemo(
    () => parseReviewPresets(reviewPresetsQuery.data),
    [reviewPresetsQuery.data]
  );
  const matchingReviewPresets = useMemo(
    () =>
      reviewPresets.filter(
        preset =>
          filterType === "all" ||
          preset.recordType === "all" ||
          preset.recordType === filterType
      ),
    [filterType, reviewPresets]
  );

  const addMutation = trpc.customRecord.add.useMutation({
    onSuccess: async () => {
      await utils.customRecord.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const updateMutation = trpc.customRecord.update.useMutation({
    onSuccess: async () => {
      await utils.customRecord.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const deleteMutation = trpc.customRecord.delete.useMutation({
    onSuccess: async () => {
      await utils.customRecord.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const saveTemplatesMutation = trpc.settings.set.useMutation();
  const saveAiAssetsMutation = trpc.settings.set.useMutation({
    onError: error => toast.error(error.message),
  });

  useEffect(() => {
    if (!templatesQuery.isSuccess || hasHydratedTemplates) return;
    setTemplates(parseCustomRecordTemplates(templatesQuery.data));
    setHasHydratedTemplates(true);
  }, [hasHydratedTemplates, templatesQuery.data, templatesQuery.isSuccess]);

  useEffect(() => {
    if (!aiAssetsQuery.isSuccess || hasHydratedAiAssets) return;
    setWorkspaceAssets(parseAiWorkspaceAssets(aiAssetsQuery.data));
    setHasHydratedAiAssets(true);
  }, [aiAssetsQuery.data, aiAssetsQuery.isSuccess, hasHydratedAiAssets]);

  const persistTemplates = async (nextTemplates: CustomRecordTemplate[]) => {
    const previousTemplates = templates;
    const previousQueryData = templatesQuery.data;
    const serialized = serializeCustomRecordTemplates(nextTemplates);
    setTemplates(nextTemplates);
    utils.settings.get.setData(
      { key: CUSTOM_RECORD_TEMPLATES_KEY },
      serialized
    );
    try {
      await saveTemplatesMutation.mutateAsync({
        key: CUSTOM_RECORD_TEMPLATES_KEY,
        value: serialized,
      });
    } catch (error) {
      setTemplates(previousTemplates);
      utils.settings.get.setData(
        { key: CUSTOM_RECORD_TEMPLATES_KEY },
        previousQueryData
      );
      throw error;
    }
  };

  const persistAiAssets = async (
    nextAssets: AiWorkspaceAssets,
    successMessage?: string
  ) => {
    const previousAssets = workspaceAssets;
    const previousQueryData = aiAssetsQuery.data;
    const serialized = serializeAiWorkspaceAssets(nextAssets);
    setWorkspaceAssets(nextAssets);
    utils.settings.get.setData({ key: AI_ASSISTANT_ASSETS_KEY }, serialized);
    try {
      await saveAiAssetsMutation.mutateAsync({
        key: AI_ASSISTANT_ASSETS_KEY,
        value: serialized,
      });
    } catch (error) {
      setWorkspaceAssets(previousAssets);
      utils.settings.get.setData(
        { key: AI_ASSISTANT_ASSETS_KEY },
        previousQueryData
      );
      throw error;
    }
    if (successMessage) {
      toast.success(successMessage);
    }
  };

  const enrichedRecords = useMemo(
    () => records.map(record => buildEnrichedCustomRecord(record, templates)),
    [records, templates]
  );

  const recordTypes = useMemo(
    () =>
      Array.from(new Set(enrichedRecords.map(record => record.recordType)))
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b)),
    [enrichedRecords]
  );

  const filteredRecords = useMemo(
    () =>
      filterCustomRecordsForView(enrichedRecords, {
        type: filterType,
        query: recordSearchQuery,
        period: recordPeriodFilter,
      })
        .slice()
        .sort(
          (a, b) =>
            b.date.localeCompare(a.date) ||
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ),
    [enrichedRecords, filterType, recordPeriodFilter, recordSearchQuery]
  );
  const highlightedRecordExists =
    highlightRecordId != null &&
    filteredRecords.some(record => record.id === highlightRecordId);

  const revealRecord = (
    recordId: number | null | undefined,
    payload: Pick<
      CustomRecordActionRecord,
      "date" | "recordType" | "title" | "value"
    > & {
      unit?: string;
      tags: string[];
      notes?: string;
    },
    successMessage: string,
    mode: "created" | "updated"
  ) => {
    if (typeof recordId !== "number") {
      toast.success(successMessage);
      return;
    }

    const previewRecord = buildEnrichedCustomRecord(
      {
        id: recordId,
        createdAt: new Date().toISOString(),
        ...payload,
      },
      templates
    );
    const isVisibleWithinCurrentView =
      filterCustomRecordsForView([previewRecord], {
        type: filterType,
        query: recordSearchQuery,
        period: recordPeriodFilter,
      }).length > 0;

    if (!isVisibleWithinCurrentView) {
      setFilterType("all");
      setRecordSearchQuery("");
      setRecordPeriodFilter("all");
    }

    setHighlightRecordId(recordId);
    toast.success(
      isVisibleWithinCurrentView
        ? `${successMessage}，已定位到${mode === "created" ? "新记录" : "记录"}`
        : `${successMessage}，已清空当前筛选并定位到${mode === "created" ? "新记录" : "记录"}`
    );
  };

  const revealCreatedRecord = (
    recordId: number | null | undefined,
    payload: Pick<
      CustomRecordActionRecord,
      "date" | "recordType" | "title" | "value"
    > & {
      unit?: string;
      tags: string[];
      notes?: string;
    },
    successMessage: string
  ) => {
    revealRecord(recordId, payload, successMessage, "created");
  };

  const revealUpdatedRecord = (
    recordId: number | null | undefined,
    payload: Pick<
      CustomRecordActionRecord,
      "date" | "recordType" | "title" | "value"
    > & {
      unit?: string;
      tags: string[];
      notes?: string;
    },
    successMessage: string
  ) => {
    revealRecord(recordId, payload, successMessage, "updated");
  };

  const revealTemplateCard = (
    template: CustomRecordTemplate | null | undefined
  ) => {
    if (!template) return false;

    const category = inferCustomRecordTemplateCategory(template);
    const usageStats = templateUsageStatsById.get(template.id);
    const isStarterTemplate = starterTemplatesById.has(template.id);
    const isVisibleWithinCurrentLibrary =
      (templateCategoryFilter === "all" ||
        category === templateCategoryFilter) &&
      matchesCustomRecordTemplateQuery(template, templateSearchQuery) &&
      (() => {
        switch (templateUsageFilter) {
          case "used":
            return (usageStats?.count ?? 0) > 0;
          case "unused":
            return (usageStats?.count ?? 0) === 0;
          case "starter":
            return isStarterTemplate;
          case "all":
          default:
            return true;
        }
      })();

    if (!isVisibleWithinCurrentLibrary) {
      setTemplateSearchQuery("");
      setTemplateCategoryFilter("all");
      setTemplateUsageFilter("all");
    }

    setHighlightTemplateCardId(template.id);
    return isVisibleWithinCurrentLibrary;
  };

  const revealSavedTemplate = (
    template: CustomRecordTemplate | null | undefined,
    successMessage: string
  ) => {
    const isVisibleWithinCurrentLibrary = revealTemplateCard(template);
    if (!template) {
      toast.success(successMessage);
      return;
    }

    toast.success(
      isVisibleWithinCurrentLibrary
        ? `${successMessage}，已定位到模板`
        : `${successMessage}，已清空当前筛选并定位到模板`
    );
  };

  const summary = useMemo(() => {
    const numericCount = enrichedRecords.filter(
      record => record.value != null
    ).length;
    return {
      count: enrichedRecords.length,
      typeCount: recordTypes.length,
      numericCount,
      templateCount: templates.length,
    };
  }, [enrichedRecords, recordTypes.length, templates.length]);

  const templateUsageStats = useMemo(
    () =>
      getCustomRecordTemplateUsageStats({
        templates,
        records: enrichedRecords,
      }),
    [enrichedRecords, templates]
  );
  const templateUsageStatsById = useMemo(
    () =>
      new Map(
        templateUsageStats.map(statsItem => [statsItem.template.id, statsItem])
      ),
    [templateUsageStats]
  );
  const templateUsageSummary = useMemo(
    () =>
      summarizeCustomRecordTemplateUsage({
        templates,
        records: enrichedRecords,
      }),
    [enrichedRecords, templates]
  );
  const templateQualitySummary = useMemo(
    () => summarizeCustomRecordTemplateQuality(templates),
    [templates]
  );
  const templateQualityById = useMemo(
    () =>
      new Map(
        templateQualitySummary.reports.map(report => [
          report.templateId,
          report,
        ])
      ),
    [templateQualitySummary.reports]
  );
  const templateRecommendations = useMemo(
    () =>
      buildCustomRecordTemplateRecommendations({
        templates,
        records: enrichedRecords,
        limit: 5,
      }),
    [enrichedRecords, templates]
  );
  const templateCategoryCounts = useMemo(
    () =>
      CUSTOM_RECORD_TEMPLATE_CATEGORIES.map(category => ({
        category,
        label: formatCustomRecordTemplateCategoryLabel(category),
        count: templates.filter(
          template => inferCustomRecordTemplateCategory(template) === category
        ).length,
      })).filter(item => item.count > 0),
    [templates]
  );
  const visibleTemplates = useMemo(
    () =>
      templates.filter(template => {
        const category = inferCustomRecordTemplateCategory(template);
        const usageStats = templateUsageStatsById.get(template.id);
        const isStarter = starterTemplatesById.has(template.id);

        if (
          templateCategoryFilter !== "all" &&
          category !== templateCategoryFilter
        ) {
          return false;
        }

        if (!matchesCustomRecordTemplateQuery(template, templateSearchQuery)) {
          return false;
        }

        switch (templateUsageFilter) {
          case "used":
            return (usageStats?.count ?? 0) > 0;
          case "unused":
            return (usageStats?.count ?? 0) === 0;
          case "starter":
            return isStarter;
          case "all":
            return true;
        }
      }),
    [
      starterTemplatesById,
      templateCategoryFilter,
      templateSearchQuery,
      templateUsageFilter,
      templateUsageStatsById,
      templates,
    ]
  );
  const highlightedTemplateCardExists =
    highlightTemplateCardId != null &&
    visibleTemplates.some(template => template.id === highlightTemplateCardId);

  const savedMemoryRecordIds = useMemo(
    () =>
      new Set(
        workspaceAssets.memoryCards
          .map(card => card.sourceRecordId)
          .filter((id): id is number => typeof id === "number")
      ),
    [workspaceAssets.memoryCards]
  );

  const beginCreate = (preset?: Partial<CustomRecordFormState>) => {
    setEditingId(null);
    setForm({
      ...createDefaultFormState(),
      ...preset,
    });
    setDialogOpen(true);
  };

  const beginTemplateCreate = (
    template: CustomRecordTemplate,
    record?: {
      id: number;
      date: string;
      title: string;
      value: number | null;
      unit: string;
      tags: string[];
      notes: string;
    },
    focusFieldKey = ""
  ) => {
    setActiveTemplateId(template.id);
    setTemplateEntryEditingId(record?.id ?? null);
    setTemplateEntryForm(createTemplateEntryFormState(template, record));
    setHighlightTemplateFieldKey(focusFieldKey.trim());
    setTemplateEntryOpen(true);
  };

  const beginEdit = (record: (typeof filteredRecords)[number]) => {
    if (record.template) {
      beginTemplateCreate(record.template, {
        id: record.id,
        date: record.date,
        title: record.title,
        value: record.value,
        unit: record.unit,
        tags: record.tags,
        notes: record.notes,
      });
      return;
    }

    setEditingId(record.id);
    setForm(
      toFormState({
        date: record.date,
        recordType: record.recordType,
        title: record.title,
        value: record.value,
        unit: record.unit,
        tags: record.tags,
        notes: record.plainNotes,
      })
    );
    setDialogOpen(true);
  };

  const beginCreateTemplate = (template?: CustomRecordTemplate) => {
    setEditingTemplateId(template?.id ?? null);
    setTemplateForm(createTemplateFormState(template));
    setHighlightTemplateEditorFieldKey("");
    setTemplateEditorOpen(true);
  };

  const beginEditTemplateFieldDefinition = (
    templateId: string,
    fieldKey: string
  ) => {
    const template = templates.find(item => item.id === templateId);
    if (!template) {
      toast.error("模板不存在，无法调整字段");
      return;
    }

    setEditingTemplateId(template.id);
    setTemplateForm(createTemplateFormState(template));
    setHighlightTemplateEditorFieldKey(fieldKey);
    setTemplateEditorOpen(true);
  };

  const handleTemplateQualityQuickFix = async (
    template: CustomRecordTemplate,
    issueId: string
  ) => {
    const fixed = buildTemplateQualityQuickFix(template, issueId);
    const nextTemplates = templates.map(item =>
      item.id === template.id ? fixed.template : item
    );

    await persistTemplates(nextTemplates);
    setEditingTemplateId(fixed.template.id);
    setTemplateForm(createTemplateFormState(fixed.template));
    setHighlightTemplateEditorFieldKey(fixed.highlightFieldKey);
    setTemplateEditorOpen(true);
    toast.success("已应用模板快速修复，请复核后继续调整");
  };

  const handleTemplateRecommendationAction = (
    recommendation: CustomRecordTemplateRecommendation
  ) => {
    const template = recommendation.templateId
      ? templates.find(item => item.id === recommendation.templateId)
      : null;

    if (template && recommendation.kind === "simplify-template") {
      beginCreateTemplate(template);
      return;
    }

    if (template) {
      beginTemplateCreate(template);
      return;
    }

    beginCreateTemplate(createTemplateDraftFromRecommendation(recommendation));
  };

  const handleSubmit = async () => {
    if (!form.recordType.trim() || !form.title.trim()) {
      toast.error("请先填写记录类型和标题");
      return;
    }

    const value =
      form.value.trim().length === 0 ? null : Number(form.value.trim());

    if (value !== null && Number.isNaN(value)) {
      toast.error("数值字段必须是合法数字");
      return;
    }

    const payload = {
      date: form.date,
      recordType: form.recordType.trim(),
      title: form.title.trim(),
      value,
      unit: form.unit.trim() || undefined,
      tags: parseTags(form.tagsText),
      notes: form.notes.trim() || undefined,
    };

    if (editingId == null) {
      const createdRecord = await addMutation.mutateAsync(payload);
      revealCreatedRecord(createdRecord?.id, payload, "自定义记录已添加");
    } else {
      await updateMutation.mutateAsync({
        id: editingId,
        ...payload,
      });
      revealUpdatedRecord(editingId, payload, "自定义记录已更新");
    }

    setDialogOpen(false);
    setEditingId(null);
    setForm(createDefaultFormState());
  };

  const activeTemplate = useMemo(
    () => templates.find(template => template.id === activeTemplateId) ?? null,
    [activeTemplateId, templates]
  );
  const requiredTemplateFieldProgress = useMemo(() => {
    if (!activeTemplate) {
      return {
        total: 0,
        completed: 0,
        missingFields: [] as CustomRecordTemplateField[],
      };
    }

    const requiredFields = activeTemplate.fields.filter(
      field => field.required
    );
    const missingFields = listMissingRequiredTemplateFields(
      activeTemplate,
      templateEntryForm.values
    );

    return {
      total: requiredFields.length,
      completed: requiredFields.length - missingFields.length,
      missingFields,
    };
  }, [activeTemplate, templateEntryForm.values]);
  const missingRequiredTemplateFieldKeys = useMemo(
    () =>
      new Set(
        requiredTemplateFieldProgress.missingFields.map(field => field.key)
      ),
    [requiredTemplateFieldProgress.missingFields]
  );

  const handleTemplateSubmit = async () => {
    if (!activeTemplate) {
      toast.error("请先选择一个模板");
      return;
    }

    const missingRequiredFields = listMissingRequiredTemplateFields(
      activeTemplate,
      templateEntryForm.values
    );
    if (missingRequiredFields.length > 0) {
      const firstMissingField = missingRequiredFields[0];
      setHighlightTemplateFieldKey(firstMissingField.key);
      toast.error(`请先填写：${firstMissingField.label}`);
      return;
    }

    let payload: ReturnType<typeof buildCustomRecordPayloadFromTemplate>;
    try {
      payload = buildCustomRecordPayloadFromTemplate({
        template: activeTemplate,
        date: templateEntryForm.date,
        values: templateEntryForm.values,
        userNotes: templateEntryForm.userNotes,
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "模板记录校验失败");
      return;
    }

    if (templateEntryEditingId == null) {
      const createdRecord = await addMutation.mutateAsync(payload);
      revealCreatedRecord(createdRecord?.id, payload, "模板记录已添加");
    } else {
      await updateMutation.mutateAsync({
        id: templateEntryEditingId,
        ...payload,
      });
      revealUpdatedRecord(templateEntryEditingId, payload, "模板记录已更新");
    }

    setTemplateEntryOpen(false);
    setTemplateEntryEditingId(null);
    setActiveTemplateId(null);
    setHighlightTemplateFieldKey("");
  };

  const handleTemplateSave = async () => {
    if (!templateForm.name.trim() || !templateForm.recordType.trim()) {
      toast.error("请先填写模板名称和记录类型");
      return;
    }

    const normalizedTemplate: CustomRecordTemplate = {
      ...templateForm,
      name: templateForm.name.trim(),
      description: templateForm.description.trim(),
      recordType: templateForm.recordType.trim(),
      defaultTitle: templateForm.defaultTitle.trim(),
      defaultUnit: templateForm.defaultUnit.trim(),
      defaultTags: templateForm.defaultTags
        .map(tag => tag.trim())
        .filter(Boolean),
      fields: templateForm.fields
        .map(field => ({
          ...field,
          key: field.key.trim() || createFieldKeyFromLabel(field.label),
          label: field.label.trim(),
          placeholder: field.placeholder.trim(),
          defaultValue: field.defaultValue,
          options: field.options.map(option => option.trim()).filter(Boolean),
        }))
        .filter(field => field.label.length > 0 && field.key.length > 0),
    };

    const nextTemplates =
      editingTemplateId == null
        ? [normalizedTemplate, ...templates]
        : templates.map(template =>
            template.id === editingTemplateId ? normalizedTemplate : template
          );

    try {
      await persistTemplates(nextTemplates);
      revealSavedTemplate(
        normalizedTemplate,
        editingTemplateId == null ? "模板已创建" : "模板已更新"
      );
      setTemplateEditorOpen(false);
      setEditingTemplateId(null);
      setTemplateForm(createDefaultTemplate());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "模板保存失败");
    }
  };

  const handleDelete = async (id: number) => {
    await deleteMutation.mutateAsync({ id });
    toast.success("已删除");
  };

  const handleDeleteTemplate = async (templateId: string) => {
    try {
      const starterTemplate = starterTemplatesById.get(templateId);
      if (starterTemplate) {
        const nextTemplates = templates.some(
          template => template.id === templateId
        )
          ? templates.map(template =>
              template.id === templateId ? starterTemplate : template
            )
          : [starterTemplate, ...templates];
        await persistTemplates(nextTemplates);
        toast.success("系统模板已恢复默认");
        return;
      }

      await persistTemplates(
        templates.filter(template => template.id !== templateId)
      );
      toast.success("模板已删除");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "模板删除失败");
    }
  };

  const handleExportTemplates = () => {
    if (typeof window === "undefined") return;

    const templatePackage = buildCustomRecordTemplatePackage(templates);
    const blob = new Blob([JSON.stringify(templatePackage, null, 2)], {
      type: "application/json",
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    const datePart = templatePackage.exportedAt.slice(0, 10);

    link.href = url;
    link.download = `yurritime-custom-record-templates-${datePart}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);

    toast.success(`已导出 ${templatePackage.templates.length} 个模板`);
  };

  const handleExportFilteredRecordsCsv = () => {
    if (typeof window === "undefined") return;

    const datePart = new Date().toISOString().split("T")[0];
    downloadTextFile(
      `yurritime-custom-records-${datePart}.csv`,
      formatCustomRecordsCsv(filteredRecords),
      "text/csv;charset=utf-8"
    );
    toast.success(`已导出 ${filteredRecords.length} 条记录`);
  };

  const triggerTemplateImport = (mode: "merge" | "replace") => {
    pendingTemplateImportModeRef.current = mode;
    templateImportReadSequenceRef.current += 1;
    templateImportInputRef.current?.click();
  };

  const handleImportTemplates = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const readSequence = templateImportReadSequenceRef.current + 1;
    templateImportReadSequenceRef.current = readSequence;
    const mode = pendingTemplateImportModeRef.current;
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    try {
      const raw = await file.text();
      if (templateImportReadSequenceRef.current !== readSequence) {
        return;
      }
      const importedPackage = parseCustomRecordTemplatePackage(raw);
      if (
        mode === "replace" &&
        typeof window !== "undefined" &&
        !window.confirm(
          `替换导入会用模板包中的 ${importedPackage.templates.length} 个模板覆盖当前模板集合，仅保留导入内容和系统 starter 模板。确定继续吗？`
        )
      ) {
        return;
      }
      const nextTemplates = mergeImportedCustomRecordTemplates({
        currentTemplates: templates,
        importedTemplates: importedPackage.templates,
        mode,
      });
      if (templateImportReadSequenceRef.current !== readSequence) {
        return;
      }

      await persistTemplates(nextTemplates);
      if (templateImportReadSequenceRef.current !== readSequence) {
        return;
      }
      if (importedPackage.templates.length === 1) {
        revealTemplateCard(
          nextTemplates.find(
            template => template.id === importedPackage.templates[0]?.id
          ) ?? importedPackage.templates[0]
        );
      }
      toast.success(
        mode === "replace"
          ? `已替换导入 ${importedPackage.templates.length} 个模板`
          : `已合并导入 ${importedPackage.templates.length} 个模板`
      );
    } catch (error) {
      if (templateImportReadSequenceRef.current !== readSequence) {
        return;
      }
      toast.error(error instanceof Error ? error.message : "模板包导入失败");
    }
  };

  const handleSaveRecordAsMemory = async (
    record: (typeof filteredRecords)[number]
  ) => {
    const card = createAiMemoryCardFromCustomRecord({
      id: record.id,
      date: record.date,
      title: record.title,
      recordType: record.recordType,
      value: record.value,
      unit: record.unit,
      tags: record.tags,
      plainNotes: record.plainNotes,
      templateName:
        record.template?.name ?? record.structuredMeta?.templateName,
      structuredFields: record.structuredFields,
      createdAt:
        record.createdAt instanceof Date
          ? record.createdAt.toISOString()
          : String(record.createdAt),
    });

    await persistAiAssets(
      upsertAiMemoryCard(workspaceAssets, card),
      "已保存为记忆卡片"
    );
  };

  const updateTemplateField = (
    fieldId: string,
    updater: (field: CustomRecordTemplateField) => CustomRecordTemplateField
  ) => {
    setTemplateForm(current => ({
      ...current,
      fields: current.fields.map(field =>
        field.id === fieldId ? updater(field) : field
      ),
    }));
  };

  const addTemplateFieldPreset = (kind: TemplateFieldPresetKind) => {
    setTemplateForm(prev => ({
      ...prev,
      fields: [...prev.fields, createTemplateFieldPreset(kind, prev.fields)],
    }));
  };

  const updateTemplateEntryValue = (
    key: string,
    value: TemplateRecordValue
  ) => {
    if (
      key === highlightTemplateFieldKey &&
      !isTemplateEntryValueEmpty(value)
    ) {
      setHighlightTemplateFieldKey("");
    }
    setTemplateEntryForm(current => ({
      ...current,
      values: {
        ...current.values,
        [key]: value,
      },
    }));
  };

  useConsumeRouteQuery({
    search: routeSearch,
    onConsume: () => {
      const routeIntent = parseCustomRecordsRoute(routeSearch);
      let consumed = false;

      if (routeIntent.templateId) {
        const template = templates.find(
          item => item.id === routeIntent.templateId
        );
        if (template) {
          const hasTemplateValues =
            Object.keys(routeIntent.templateValues).length > 0 ||
            routeIntent.notes.trim().length > 0;
          if (hasTemplateValues) {
            setActiveTemplateId(template.id);
            setTemplateEntryEditingId(null);
            setTemplateEntryForm(
              createTemplateEntryFormStateFromRoute(template, {
                values: routeIntent.templateValues,
                notes: routeIntent.notes,
              })
            );
            setTemplateEntryOpen(true);
          } else {
            beginTemplateCreate(template);
          }
          consumed = true;
        } else if (hasHydratedTemplates) {
          toast.error("未找到对应的记录模板");
          consumed = true;
        }
      }

      if (!consumed && routeIntent.createNew) {
        beginCreate({
          recordType: routeIntent.type,
          title: routeIntent.title,
          value: routeIntent.value,
          unit: routeIntent.unit,
          tagsText: routeIntent.tags,
          notes: routeIntent.notes,
        });
        consumed = true;
      }

      if (routeIntent.recordId != null) {
        setFilterType("all");
        setHighlightRecordId(routeIntent.recordId);
        setHighlightTemplateFieldKey(routeIntent.highlightField);

        if (routeIntent.highlightField) {
          const record = enrichedRecords.find(
            item => item.id === routeIntent.recordId
          );
          const fieldExists = record?.template?.fields.some(
            field => field.key === routeIntent.highlightField
          );
          if (record?.template && fieldExists) {
            beginTemplateCreate(
              record.template,
              {
                id: record.id,
                date: record.date,
                title: record.title,
                value: record.value,
                unit: record.unit,
                tags: record.tags,
                notes: record.notes,
              },
              routeIntent.highlightField
            );
          }
        }
        consumed = true;
      }

      return consumed ? buildCustomRecordsHref() : null;
    },
    enabled: hasHydratedTemplates && recordsQuery.isFetched,
  });

  useDelayedHighlightScroll({
    highlightId: highlightTemplateCardId,
    targetExists: highlightedTemplateCardExists,
    onScroll: templateId => {
      scrollToTarget(`custom-record-template-card-${templateId}`, {
        behavior: "smooth",
        block: "center",
      });
    },
    onClear: templateId => {
      setHighlightTemplateCardId(current =>
        current === templateId ? null : current
      );
    },
  });

  useDelayedHighlightScroll({
    highlightId: highlightRecordId,
    targetExists: highlightedRecordExists,
    onScroll: recordId => {
      scrollToTarget(`custom-record-${recordId}`, {
        behavior: "smooth",
        block: "center",
      });
    },
    onClear: recordId => {
      setHighlightRecordId(current => (current === recordId ? null : current));
    },
  });

  const numericRecords = filteredRecords
    .filter(record => record.value != null)
    .slice()
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );

  const numericChartData = numericRecords.map(record => ({
    label: record.date.slice(5),
    value: record.value ?? 0,
    title: record.title,
  }));

  const typeDistribution = recordTypes.map(recordType => ({
    recordType,
    count: records.filter(record => record.recordType === recordType).length,
  }));

  return (
    <div className="pb-24 lg:pb-8">
      <div className="relative overflow-hidden glow-indigo">
        <div className="relative px-6 lg:px-8 pt-8 pb-6">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight flex items-center gap-2">
              <FileText className="text-cyan-500" size={22} />
              自定义记录
            </h1>
            <p className="text-muted-foreground mt-1 text-sm lg:text-base max-w-2xl">
              记录任何你关心的数据：阅读、体重、习惯、开销、项目节点，或者任何你自己的长期追踪项。
            </p>
          </motion.div>
        </div>
      </div>

      <div className="px-4 lg:px-8 space-y-6">
        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Hash size={18} className="text-cyan-500" />
                概览
              </CardTitle>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-2"
                  onClick={() => beginCreateTemplate()}
                >
                  <Sparkles size={16} />
                  管理模板
                </Button>
                <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                  <DialogTrigger asChild>
                    <Button
                      size="sm"
                      className="gap-2"
                      onClick={() => beginCreate()}
                    >
                      <Plus size={16} />
                      新建记录
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-xl">
                    <DialogHeader>
                      <DialogTitle>
                        {editingId == null
                          ? "添加自定义记录"
                          : "编辑自定义记录"}
                      </DialogTitle>
                      <DialogDescription>
                        填写任意类型的自定义记录，可用于长期追踪、统计复盘和 AI
                        记忆沉淀。
                      </DialogDescription>
                    </DialogHeader>
                    <form
                      className="space-y-4"
                      data-testid="custom-record-form"
                      onSubmit={event => {
                        event.preventDefault();
                        void handleSubmit();
                      }}
                    >
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-2">
                          <Label htmlFor="custom-record-date-input">日期</Label>
                          <Input
                            id="custom-record-date-input"
                            type="date"
                            value={form.date}
                            onChange={event =>
                              setForm(prev => ({
                                ...prev,
                                date: event.target.value,
                              }))
                            }
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="custom-record-type-input">
                            记录类型
                          </Label>
                          <Input
                            id="custom-record-type-input"
                            value={form.recordType}
                            onChange={event =>
                              setForm(prev => ({
                                ...prev,
                                recordType: event.target.value,
                              }))
                            }
                            placeholder="如：weight / reading / habit"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="custom-record-title-input">标题</Label>
                        <Input
                          id="custom-record-title-input"
                          value={form.title}
                          onChange={event =>
                            setForm(prev => ({
                              ...prev,
                              title: event.target.value,
                            }))
                          }
                          placeholder="这条记录是什么"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-2">
                          <Label htmlFor="custom-record-value-input">
                            数值（可选）
                          </Label>
                          <Input
                            id="custom-record-value-input"
                            value={form.value}
                            onChange={event =>
                              setForm(prev => ({
                                ...prev,
                                value: event.target.value,
                              }))
                            }
                            placeholder="如：62.5"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="custom-record-unit-input">
                            单位（可选）
                          </Label>
                          <Input
                            id="custom-record-unit-input"
                            value={form.unit}
                            onChange={event =>
                              setForm(prev => ({
                                ...prev,
                                unit: event.target.value,
                              }))
                            }
                            placeholder="如：kg / pages / km / yuan"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="custom-record-tags-input">
                          标签（可选）
                        </Label>
                        <Input
                          id="custom-record-tags-input"
                          value={form.tagsText}
                          onChange={event =>
                            setForm(prev => ({
                              ...prev,
                              tagsText: event.target.value,
                            }))
                          }
                          placeholder="用逗号分隔，如：health, morning"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="custom-record-notes-input">
                          备注（可选）
                        </Label>
                        <Textarea
                          id="custom-record-notes-input"
                          value={form.notes}
                          onChange={event =>
                            setForm(prev => ({
                              ...prev,
                              notes: event.target.value,
                            }))
                          }
                          rows={4}
                          placeholder="补充背景、来源、观察结论"
                        />
                      </div>

                      <Button
                        type="submit"
                        className="w-full"
                        disabled={
                          addMutation.isPending || updateMutation.isPending
                        }
                      >
                        {editingId == null ? "保存记录" : "更新记录"}
                      </Button>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>
            </div>
          </CardHeader>
          <Dialog
            open={templateEditorOpen}
            onOpenChange={open => {
              setTemplateEditorOpen(open);
              if (!open) setHighlightTemplateEditorFieldKey("");
            }}
          >
            <DialogContent className="sm:max-w-3xl max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  {editingTemplateId == null ? "创建记录模板" : "编辑记录模板"}
                </DialogTitle>
                <DialogDescription>
                  配置结构化字段、默认标签和记录类型，让重复记录更快录入并便于分析。
                </DialogDescription>
              </DialogHeader>
              <form
                className="space-y-5"
                data-testid="custom-record-template-form"
                onSubmit={event => {
                  event.preventDefault();
                  void handleTemplateSave();
                }}
              >
                <div className="grid gap-3 lg:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="template-editor-name-input">模板名称</Label>
                    <Input
                      id="template-editor-name-input"
                      value={templateForm.name}
                      onChange={event =>
                        setTemplateForm(prev => ({
                          ...prev,
                          name: event.target.value,
                        }))
                      }
                      placeholder="例如：开销流水 / 训练复盘 / 项目节点"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="template-editor-record-type-input">
                      记录类型
                    </Label>
                    <Input
                      id="template-editor-record-type-input"
                      value={templateForm.recordType}
                      onChange={event =>
                        setTemplateForm(prev => ({
                          ...prev,
                          recordType: event.target.value,
                        }))
                      }
                      placeholder="例如：expense / workout / project"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="template-editor-description-input">
                    描述（可选）
                  </Label>
                  <Textarea
                    id="template-editor-description-input"
                    value={templateForm.description}
                    onChange={event =>
                      setTemplateForm(prev => ({
                        ...prev,
                        description: event.target.value,
                      }))
                    }
                    rows={2}
                    placeholder="这个模板适合记录什么"
                  />
                </div>

                <div className="grid gap-3 lg:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="template-editor-default-title-input">
                      默认标题
                    </Label>
                    <Input
                      id="template-editor-default-title-input"
                      value={templateForm.defaultTitle}
                      onChange={event =>
                        setTemplateForm(prev => ({
                          ...prev,
                          defaultTitle: event.target.value,
                        }))
                      }
                      placeholder="如果没有 title 字段时使用"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="template-editor-default-unit-input">
                      默认单位
                    </Label>
                    <Input
                      id="template-editor-default-unit-input"
                      value={templateForm.defaultUnit}
                      onChange={event =>
                        setTemplateForm(prev => ({
                          ...prev,
                          defaultUnit: event.target.value,
                        }))
                      }
                      placeholder="例如：kg / yuan / pages"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="template-editor-default-tags-input">
                      默认标签
                    </Label>
                    <Input
                      id="template-editor-default-tags-input"
                      value={templateForm.defaultTags.join(", ")}
                      onChange={event =>
                        setTemplateForm(prev => ({
                          ...prev,
                          defaultTags: parseTags(event.target.value),
                        }))
                      }
                      placeholder="例如：health, habit"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">模板字段</p>
                      <p className="text-xs text-muted-foreground">
                        每个字段可以映射到标题、数值、单位、标签、备注或结构化元数据。
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {[
                        ["title", "标题字段"],
                        ["number", "数值字段"],
                        ["status", "状态字段"],
                        ["notes", "说明字段"],
                        ["tags", "标签字段"],
                      ].map(([kind, label]) => (
                        <Button
                          key={kind}
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            addTemplateFieldPreset(
                              kind as TemplateFieldPresetKind
                            )
                          }
                        >
                          {label}
                        </Button>
                      ))}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setTemplateForm(prev => ({
                            ...prev,
                            fields: [
                              ...prev.fields,
                              createDefaultTemplateField(),
                            ],
                          }))
                        }
                      >
                        <Plus size={16} />
                        添加字段
                      </Button>
                    </div>
                  </div>

                  {templateForm.fields.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border/60 bg-background/30 px-4 py-6 text-sm text-muted-foreground">
                      还没有字段。可以先添加一个“标题”或“数值”字段。
                    </div>
                  ) : (
                    templateForm.fields.map(field => (
                      <div
                        key={field.id}
                        className={`rounded-xl border p-4 space-y-3 ${
                          highlightTemplateEditorFieldKey === field.key
                            ? "border-cyan-400 bg-cyan-50/70 dark:border-cyan-700 dark:bg-cyan-950/20"
                            : "border-border/60 bg-background/40"
                        }`}
                        data-highlighted-template-editor-field={
                          highlightTemplateEditorFieldKey === field.key
                            ? "true"
                            : "false"
                        }
                      >
                        {highlightTemplateEditorFieldKey === field.key ? (
                          <div className="rounded-lg border border-cyan-300/70 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-800 dark:border-cyan-800/60 dark:text-cyan-100">
                            已定位到此字段，优先检查字段类型、选项、必填和映射位置。
                          </div>
                        ) : null}
                        <div className="grid gap-3 lg:grid-cols-2">
                          <div className="space-y-2">
                            <Label htmlFor={`template-field-label-${field.id}`}>
                              字段名
                            </Label>
                            <Input
                              id={`template-field-label-${field.id}`}
                              value={field.label}
                              onChange={event =>
                                updateTemplateField(field.id, current => ({
                                  ...current,
                                  label: event.target.value,
                                  key:
                                    current.key.trim() ||
                                    createFieldKeyFromLabel(event.target.value),
                                }))
                              }
                              placeholder="例如：项目 / 金额 / 心情"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor={`template-field-key-${field.id}`}>
                              字段 key
                            </Label>
                            <Input
                              id={`template-field-key-${field.id}`}
                              value={field.key}
                              onChange={event =>
                                updateTemplateField(field.id, current => ({
                                  ...current,
                                  key: event.target.value,
                                }))
                              }
                              placeholder="用于结构化保存"
                            />
                          </div>
                        </div>

                        <div className="grid gap-3 lg:grid-cols-3">
                          <div className="space-y-2">
                            <Label htmlFor={`template-field-type-${field.id}`}>
                              字段类型
                            </Label>
                            <Select
                              value={field.type}
                              onValueChange={value =>
                                updateTemplateField(field.id, current => ({
                                  ...current,
                                  type: value as CustomRecordTemplateFieldType,
                                  defaultValue:
                                    value === "boolean"
                                      ? "false"
                                      : current.defaultValue,
                                }))
                              }
                            >
                              <SelectTrigger
                                id={`template-field-type-${field.id}`}
                                aria-label={`字段类型 ${field.label || field.id}`}
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="text">单行文本</SelectItem>
                                <SelectItem value="textarea">
                                  多行文本
                                </SelectItem>
                                <SelectItem value="number">数字</SelectItem>
                                <SelectItem value="select">选项</SelectItem>
                                <SelectItem value="boolean">布尔</SelectItem>
                                <SelectItem value="date">日期</SelectItem>
                                <SelectItem value="tags">标签集合</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor={`template-field-slot-${field.id}`}>
                              映射位置
                            </Label>
                            <Select
                              value={field.slot}
                              onValueChange={value =>
                                updateTemplateField(field.id, current => ({
                                  ...current,
                                  slot: value as CustomRecordTemplateFieldSlot,
                                }))
                              }
                            >
                              <SelectTrigger
                                id={`template-field-slot-${field.id}`}
                                aria-label={`映射位置 ${field.label || field.id}`}
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="title">标题</SelectItem>
                                <SelectItem value="value">数值</SelectItem>
                                <SelectItem value="unit">单位</SelectItem>
                                <SelectItem value="tags">标签</SelectItem>
                                <SelectItem value="notes">备注文本</SelectItem>
                                <SelectItem value="meta">
                                  结构化元数据
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label
                              htmlFor={`template-field-default-${field.id}`}
                            >
                              默认值
                            </Label>
                            <Input
                              id={`template-field-default-${field.id}`}
                              value={field.defaultValue}
                              onChange={event =>
                                updateTemplateField(field.id, current => ({
                                  ...current,
                                  defaultValue: event.target.value,
                                }))
                              }
                              placeholder="可留空"
                            />
                          </div>
                        </div>

                        <div className="grid gap-3 lg:grid-cols-2">
                          <div className="space-y-2">
                            <Label
                              htmlFor={`template-field-placeholder-${field.id}`}
                            >
                              占位提示
                            </Label>
                            <Input
                              id={`template-field-placeholder-${field.id}`}
                              value={field.placeholder}
                              onChange={event =>
                                updateTemplateField(field.id, current => ({
                                  ...current,
                                  placeholder: event.target.value,
                                }))
                              }
                              placeholder="帮助你填写"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label
                              htmlFor={`template-field-options-${field.id}`}
                            >
                              选项（select 时）
                            </Label>
                            <Input
                              id={`template-field-options-${field.id}`}
                              value={field.options.join(", ")}
                              onChange={event =>
                                updateTemplateField(field.id, current => ({
                                  ...current,
                                  options: parseTemplateFieldOptions(
                                    event.target.value
                                  ),
                                }))
                              }
                              placeholder="用逗号分隔"
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-3">
                          <label className="flex items-center gap-3 text-sm text-muted-foreground">
                            <Checkbox
                              checked={field.required}
                              onCheckedChange={checked =>
                                updateTemplateField(field.id, current => ({
                                  ...current,
                                  required: checked === true,
                                }))
                              }
                            />
                            必填字段
                          </label>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setTemplateForm(prev => ({
                                ...prev,
                                fields: prev.fields.filter(
                                  current => current.id !== field.id
                                ),
                              }))
                            }
                          >
                            <Trash2 size={14} />
                            删除字段
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={saveTemplatesMutation.isPending}
                >
                  {editingTemplateId == null ? "保存模板" : "更新模板"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>

          <Dialog
            open={templateEntryOpen}
            onOpenChange={open => {
              setTemplateEntryOpen(open);
              if (!open) {
                setHighlightTemplateFieldKey("");
              }
            }}
          >
            <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  {templateEntryEditingId == null
                    ? "模板快速录入"
                    : "编辑模板记录"}
                </DialogTitle>
                <DialogDescription>
                  按模板填写结构化字段，保存后会生成普通自定义记录并保留字段元数据。
                  {highlightTemplateFieldKey
                    ? " 当前已从复盘分析定位到一个待补字段。"
                    : ""}
                </DialogDescription>
              </DialogHeader>
              {activeTemplate ? (
                <form
                  className="space-y-4"
                  data-testid="custom-record-template-entry-form"
                  onSubmit={event => {
                    event.preventDefault();
                    void handleTemplateSubmit();
                  }}
                >
                  <div className="rounded-xl border border-border/60 bg-background/30 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium">
                        {activeTemplate.name}
                      </span>
                      <span className="rounded-full bg-cyan-500/10 px-2 py-1 text-xs font-medium text-cyan-600 dark:text-cyan-300">
                        {activeTemplate.recordType}
                      </span>
                    </div>
                    {activeTemplate.description ? (
                      <p className="mt-2 text-sm text-muted-foreground">
                        {activeTemplate.description}
                      </p>
                    ) : null}
                  </div>

                  {requiredTemplateFieldProgress.total > 0 ? (
                    <div
                      className={`rounded-xl border p-4 text-sm ${
                        requiredTemplateFieldProgress.missingFields.length > 0
                          ? "border-amber-300/70 bg-amber-50/60 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-100"
                          : "border-emerald-300/70 bg-emerald-50/60 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/20 dark:text-emerald-100"
                      }`}
                      data-testid="template-entry-required-progress"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium">
                          必填完成 {requiredTemplateFieldProgress.completed}/
                          {requiredTemplateFieldProgress.total}
                        </span>
                        {requiredTemplateFieldProgress.missingFields.length >
                        0 ? (
                          <span className="text-xs">
                            缺少{" "}
                            {requiredTemplateFieldProgress.missingFields
                              .map(field => field.label)
                              .join("、")}
                          </span>
                        ) : (
                          <span className="text-xs">可以保存</span>
                        )}
                      </div>
                    </div>
                  ) : null}

                  <div className="space-y-2">
                    <Label htmlFor="template-entry-date-input">日期</Label>
                    <Input
                      id="template-entry-date-input"
                      type="date"
                      value={templateEntryForm.date}
                      onChange={event =>
                        setTemplateEntryForm(prev => ({
                          ...prev,
                          date: event.target.value,
                        }))
                      }
                    />
                  </div>

                  <div className="grid gap-4 lg:grid-cols-2">
                    {activeTemplate.fields.map(field => {
                      const fieldInputId = `template-entry-field-${field.id}`;
                      const fieldLabelId = `template-entry-label-${field.id}`;

                      return (
                        <div
                          key={field.id}
                          className={`${
                            field.type === "textarea"
                              ? "space-y-2 lg:col-span-2"
                              : "space-y-2"
                          } ${
                            highlightTemplateFieldKey === field.key
                              ? "rounded-xl border border-amber-300/70 bg-amber-50/70 p-3 dark:border-amber-900/60 dark:bg-amber-950/20"
                              : missingRequiredTemplateFieldKeys.has(field.key)
                                ? "rounded-xl border border-border/70 bg-background/50 p-3"
                                : ""
                          }`}
                          data-highlighted-field={
                            highlightTemplateFieldKey === field.key
                              ? "true"
                              : "false"
                          }
                          data-missing-required-field={
                            missingRequiredTemplateFieldKeys.has(field.key)
                              ? "true"
                              : "false"
                          }
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <Label
                              id={fieldLabelId}
                              htmlFor={
                                field.type === "boolean"
                                  ? undefined
                                  : fieldInputId
                              }
                            >
                              {field.label}
                              {field.required ? " *" : ""}
                            </Label>
                            {highlightTemplateFieldKey === field.key ? (
                              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-200">
                                待补录
                              </span>
                            ) : field.required &&
                              missingRequiredTemplateFieldKeys.has(
                                field.key
                              ) ? (
                              <span className="rounded-full bg-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                                必填未完成
                              </span>
                            ) : null}
                          </div>
                          {renderTemplateValueInput(
                            field,
                            templateEntryForm.values[field.key] ??
                              parseTemplateDefaultValue(
                                field,
                                field.defaultValue
                              ),
                            nextValue =>
                              updateTemplateEntryValue(field.key, nextValue),
                            {
                              inputId: fieldInputId,
                              labelId: fieldLabelId,
                            }
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="template-entry-user-notes-input">
                      额外备注（可选）
                    </Label>
                    <Textarea
                      id="template-entry-user-notes-input"
                      value={templateEntryForm.userNotes}
                      onChange={event =>
                        setTemplateEntryForm(prev => ({
                          ...prev,
                          userNotes: event.target.value,
                        }))
                      }
                      rows={4}
                      placeholder="额外补充这条记录的背景"
                    />
                  </div>

                  <Button
                    type="submit"
                    className="w-full"
                    disabled={addMutation.isPending || updateMutation.isPending}
                  >
                    {templateEntryEditingId == null
                      ? "保存模板记录"
                      : "更新模板记录"}
                  </Button>
                </form>
              ) : (
                <div className="text-sm text-muted-foreground">
                  未选择模板。
                </div>
              )}
            </DialogContent>
          </Dialog>
          <CardContent className="pb-5 space-y-4">
            <div className="flex flex-wrap gap-2">
              {RECORD_PRESETS.map(preset => (
                <Button
                  key={preset.recordType}
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    beginCreate({
                      recordType: preset.recordType,
                      title: preset.title,
                      unit: preset.unit,
                    })
                  }
                >
                  <Sparkles />
                  {preset.label}
                </Button>
              ))}
            </div>

            <div className="rounded-xl border border-border/60 bg-background/30 p-4 space-y-4">
              <input
                ref={templateImportInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                aria-label="选择模板包文件"
                data-testid="custom-record-template-import-input"
                onChange={event => void handleImportTemplates(event)}
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">结构化模板</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    用模板录入开销、训练、项目节点等，字段会被结构化保存并支持再次编辑。
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleExportTemplates}
                    disabled={saveTemplatesMutation.isPending}
                  >
                    <Download size={16} />
                    导出模板包
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => triggerTemplateImport("merge")}
                    disabled={saveTemplatesMutation.isPending}
                  >
                    <Upload size={16} />
                    合并导入
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => triggerTemplateImport("replace")}
                    disabled={saveTemplatesMutation.isPending}
                  >
                    <Upload size={16} />
                    替换导入
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => beginCreateTemplate()}
                  >
                    <Plus size={16} />
                    新建模板
                  </Button>
                </div>
              </div>

              <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-3 text-xs text-muted-foreground">
                模板包适合在不同用户、设备或本地实例之间复用结构化记录方案。合并导入会保留现有模板并覆盖同
                ID 项，替换导入会用模板包重建当前模板集合，同时自动补回系统
                starter 模板。系统 starter
                模板会始终保留，点击“恢复默认”可撤销对 starter 的自定义修改。
              </div>

              <div
                className="rounded-xl border border-border/60 bg-background/40 p-4 space-y-3"
                data-testid="custom-record-template-library-filters"
              >
                <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
                  <div className="relative">
                    <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={templateSearchQuery}
                      onChange={event =>
                        setTemplateSearchQuery(event.target.value)
                      }
                      placeholder="搜索模板、记录类型、字段、标签，例如：阅读 摘录 / 健康 恢复 / AI 证据"
                      className="pl-10"
                    />
                  </div>
                  <span className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                    显示 {visibleTemplates.length}/{templates.length} 个模板
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={
                      templateCategoryFilter === "all" ? "default" : "outline"
                    }
                    onClick={() => setTemplateCategoryFilter("all")}
                  >
                    全部分类
                  </Button>
                  {templateCategoryCounts.map(item => (
                    <Button
                      key={item.category}
                      type="button"
                      size="sm"
                      variant={
                        templateCategoryFilter === item.category
                          ? "default"
                          : "outline"
                      }
                      onClick={() => setTemplateCategoryFilter(item.category)}
                    >
                      {item.label} · {item.count}
                    </Button>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ["all", "全部模板"],
                      ["used", "已使用"],
                      ["unused", "未使用"],
                      ["starter", "系统 starter"],
                    ] as const
                  ).map(([value, label]) => (
                    <Button
                      key={value}
                      type="button"
                      size="sm"
                      variant={
                        templateUsageFilter === value ? "secondary" : "outline"
                      }
                      onClick={() => setTemplateUsageFilter(value)}
                    >
                      {label}
                    </Button>
                  ))}
                  {templateSearchQuery ||
                  templateCategoryFilter !== "all" ||
                  templateUsageFilter !== "all" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setTemplateSearchQuery("");
                        setTemplateCategoryFilter("all");
                        setTemplateUsageFilter("all");
                      }}
                    >
                      清空模板筛选
                    </Button>
                  ) : null}
                </div>
              </div>

              <div
                className="grid gap-3 lg:grid-cols-[1fr_1.4fr]"
                data-testid="custom-record-template-insights"
              >
                <div className="rounded-xl border border-border/60 bg-background/40 p-4">
                  <p className="text-sm font-medium">模板使用洞察</p>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <span className="rounded-lg bg-muted/60 px-3 py-2">
                      已使用 {templateUsageSummary.usedTemplates}/
                      {templateUsageSummary.totalTemplates}
                    </span>
                    <span className="rounded-lg bg-muted/60 px-3 py-2">
                      结构化 {templateUsageSummary.structuredRecordCount} 条
                    </span>
                    <span className="rounded-lg bg-muted/60 px-3 py-2">
                      最近活跃 {templateUsageSummary.recentTemplateCount} 个
                    </span>
                    <span className="rounded-lg bg-muted/60 px-3 py-2">
                      字段覆盖{" "}
                      {formatUsageRatio(
                        templateUsageSummary.averageFieldCoverageRatio
                      )}
                    </span>
                    <span className="rounded-lg bg-muted/60 px-3 py-2">
                      模板质量 {templateQualitySummary.averageScore}/100
                    </span>
                    <span className="rounded-lg bg-muted/60 px-3 py-2">
                      待增强 {templateQualitySummary.attentionCount} 个
                    </span>
                  </div>
                  {templateUsageSummary.recordTypesWithoutTemplate.length >
                  0 ? (
                    <p className="mt-3 text-xs text-muted-foreground">
                      未覆盖类型：
                      {templateUsageSummary.recordTypesWithoutTemplate
                        .slice(0, 5)
                        .join("、")}
                    </p>
                  ) : (
                    <p className="mt-3 text-xs text-muted-foreground">
                      当前记录类型都已有模板覆盖，后续重点是保持结构化录入。
                    </p>
                  )}
                </div>

                <div
                  className="rounded-xl border border-border/60 bg-background/40 p-4"
                  data-testid="custom-record-template-recommendations"
                >
                  <p className="text-sm font-medium">下一步建议</p>
                  {templateRecommendations.length > 0 ? (
                    <div className="mt-3 space-y-2">
                      {templateRecommendations.map(recommendation => (
                        <div
                          key={recommendation.id}
                          className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border/50 bg-background/50 p-3"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium">
                              {recommendation.title}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {recommendation.description}
                            </p>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              handleTemplateRecommendationAction(recommendation)
                            }
                          >
                            {recommendation.actionLabel}
                          </Button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-muted-foreground">
                      暂无模板建议。继续积累记录后，这里会提示该复用、精简或新增哪些模板。
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {visibleTemplates.map(template => {
                  const isStarterTemplate = starterTemplatesById.has(
                    template.id
                  );
                  const usageStats = templateUsageStatsById.get(template.id);
                  const qualityReport = templateQualityById.get(template.id);
                  const category = inferCustomRecordTemplateCategory(template);
                  return (
                    <div
                      key={template.id}
                      id={`custom-record-template-card-${template.id}`}
                      ref={registerScrollTarget(
                        `custom-record-template-card-${template.id}`
                      )}
                      data-testid={`custom-record-template-card-${template.id}`}
                      data-template-category={category}
                      data-highlighted-template-card={
                        highlightTemplateCardId === template.id
                          ? "true"
                          : "false"
                      }
                      className={`rounded-xl border p-4 space-y-3 ${
                        highlightTemplateCardId === template.id
                          ? "border-cyan-400 bg-cyan-50/70 dark:border-cyan-700 dark:bg-cyan-950/20"
                          : "border-border/60 bg-background/40"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium">{template.name}</p>
                          <span className="rounded-full bg-cyan-500/10 px-2 py-1 text-[11px] font-medium text-cyan-600 dark:text-cyan-300">
                            {template.recordType}
                          </span>
                          <span className="rounded-full bg-sky-500/10 px-2 py-1 text-[11px] font-medium text-sky-700 dark:text-sky-300">
                            {formatCustomRecordTemplateCategoryLabel(category)}
                          </span>
                          {isStarterTemplate ? (
                            <span className="rounded-full bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                              系统 starter
                            </span>
                          ) : null}
                          {qualityReport ? (
                            <span
                              className={`rounded-full px-2 py-1 text-[11px] font-medium ${
                                qualityReport.tone === "success"
                                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                  : qualityReport.tone === "critical"
                                    ? "bg-rose-500/10 text-rose-700 dark:text-rose-300"
                                    : qualityReport.tone === "warning"
                                      ? "bg-amber-500/10 text-amber-700 dark:text-amber-300"
                                      : "bg-sky-500/10 text-sky-700 dark:text-sky-300"
                              }`}
                            >
                              质量 {qualityReport.score}/100 ·{" "}
                              {qualityReport.label}
                            </span>
                          ) : null}
                        </div>
                        {template.description ? (
                          <p className="text-xs text-muted-foreground line-clamp-2">
                            {template.description}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <span className="rounded-full bg-muted/60 px-2 py-1 text-[11px] text-muted-foreground">
                          {template.fields.length} 个字段
                        </span>
                        <span className="rounded-full bg-muted/60 px-2 py-1 text-[11px] text-muted-foreground">
                          {usageStats?.count ?? 0} 条记录
                        </span>
                        <span className="rounded-full bg-muted/60 px-2 py-1 text-[11px] text-muted-foreground">
                          {formatTemplateLastUsedLabel(
                            usageStats?.lastUsedAt ?? null
                          )}
                        </span>
                        {usageStats?.structuredCount ? (
                          <span className="rounded-full bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-700 dark:text-emerald-300">
                            结构化 {usageStats.structuredCount}
                          </span>
                        ) : null}
                        {template.defaultUnit ? (
                          <span className="rounded-full bg-muted/60 px-2 py-1 text-[11px] text-muted-foreground">
                            单位 {template.defaultUnit}
                          </span>
                        ) : null}
                      </div>
                      {qualityReport?.issues.length ? (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                          <span>
                            {qualityReport.issues[0].label}：
                            {qualityReport.issues[0].description}
                          </span>
                          <Button
                            data-testid={`custom-record-template-quick-fix-button-${template.id}`}
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              void handleTemplateQualityQuickFix(
                                template,
                                qualityReport.issues[0].id
                              )
                            }
                          >
                            快速修复
                          </Button>
                        </div>
                      ) : null}

                      <div className="flex flex-wrap gap-2">
                        <Button
                          data-testid={`custom-record-template-entry-button-${template.id}`}
                          size="sm"
                          variant="outline"
                          onClick={() => beginTemplateCreate(template)}
                        >
                          <Sparkles size={14} />
                          按模板录入
                        </Button>
                        <Button size="sm" variant="secondary" asChild>
                          <a
                            data-testid={`custom-record-template-ai-draft-link-${template.id}`}
                            href={buildCustomRecordTemplateAiDraftHref(
                              template
                            )}
                          >
                            <Brain size={14} />
                            AI 草稿
                          </a>
                        </Button>
                        <Button size="sm" variant="outline" asChild>
                          <a
                            data-testid={`custom-record-template-ai-optimize-link-${template.id}`}
                            href={buildCustomRecordTemplateOptimizationHref(
                              template,
                              qualityReport
                            )}
                          >
                            <Sparkles size={14} />
                            AI 优化
                          </a>
                        </Button>
                        <Button
                          data-testid={`custom-record-template-edit-button-${template.id}`}
                          size="sm"
                          variant="ghost"
                          onClick={() => beginCreateTemplate(template)}
                        >
                          <Pencil size={14} />
                          编辑
                        </Button>
                        <Button
                          data-testid={`custom-record-template-delete-button-${template.id}`}
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleDeleteTemplate(template.id)}
                        >
                          <Trash2 size={14} />
                          {isStarterTemplate ? "恢复默认" : "删除"}
                        </Button>
                      </div>
                    </div>
                  );
                })}
                {visibleTemplates.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border/60 bg-background/30 px-4 py-8 text-sm text-muted-foreground md:col-span-2 xl:col-span-3">
                    没有匹配的模板。可以清空筛选，或用“新建模板”创建新的记录方案。
                  </div>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <span className="rounded-full bg-muted/60 px-3 py-1 text-sm">
                共 {summary.count} 条
              </span>
              <span className="rounded-full bg-muted/60 px-3 py-1 text-sm">
                当前 {filteredRecords.length} 条
              </span>
              <span className="rounded-full bg-muted/60 px-3 py-1 text-sm">
                {summary.typeCount} 个类型
              </span>
              <span className="rounded-full bg-muted/60 px-3 py-1 text-sm">
                {summary.numericCount} 条含数值
              </span>
              <span className="rounded-full bg-muted/60 px-3 py-1 text-sm">
                {summary.templateCount} 个模板
              </span>
              <span className="rounded-full bg-muted/60 px-3 py-1 text-sm">
                {workspaceAssets.memoryCards.length} 条记忆卡片
              </span>
            </div>

            <div
              className="rounded-xl border border-border/60 bg-background/40 p-4 space-y-3"
              data-testid="custom-record-list-controls"
            >
              <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto_auto]">
                <div className="relative">
                  <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={recordSearchQuery}
                    onChange={event => setRecordSearchQuery(event.target.value)}
                    placeholder="搜索记录标题、类型、标签、备注和结构化字段，例如：reading 缓存 / project blocked"
                    className="pl-10"
                  />
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  asChild
                  disabled={filteredRecords.length === 0}
                >
                  <a
                    data-testid="custom-record-filtered-ai-review-link"
                    href={buildCustomRecordsAiReviewHref(filteredRecords, {
                      type: filterType,
                      query: recordSearchQuery,
                      period: recordPeriodFilter,
                    })}
                  >
                    <Brain size={14} />
                    AI 复盘当前结果
                  </a>
                </Button>
                <Button type="button" size="sm" variant="outline" asChild>
                  <a
                    data-testid="custom-record-filtered-review-link"
                    href={buildCustomRecordsReviewTrendHref({
                      type: filterType,
                      period: recordPeriodFilter,
                    })}
                  >
                    <TrendingUp size={14} />
                    查看复盘趋势
                  </a>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleExportFilteredRecordsCsv}
                >
                  <Download size={14} />
                  导出当前 CSV
                </Button>
              </div>

              <div className="flex flex-wrap gap-2">
                <span className="inline-flex items-center rounded-full bg-muted/50 px-3 py-1 text-xs text-muted-foreground">
                  按记录日期筛选
                </span>
                {CUSTOM_RECORD_PERIOD_FILTERS.map(period => (
                  <Button
                    key={period}
                    type="button"
                    size="sm"
                    variant={
                      recordPeriodFilter === period ? "secondary" : "outline"
                    }
                    onClick={() => setRecordPeriodFilter(period)}
                  >
                    {formatCustomRecordPeriodFilterLabel(period)}
                  </Button>
                ))}
                {recordSearchQuery ||
                recordPeriodFilter !== "all" ||
                filterType !== "all" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setRecordSearchQuery("");
                      setRecordPeriodFilter("all");
                      setFilterType("all");
                    }}
                  >
                    清空记录筛选
                  </Button>
                ) : null}
              </div>

              {matchingReviewPresets.length > 0 ? (
                <div
                  className="rounded-xl border border-border/60 bg-background/35 p-3"
                  data-testid="custom-record-review-presets"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-full bg-sky-500/10 px-3 py-1 text-xs text-sky-700 dark:text-sky-300">
                      复盘预设
                    </span>
                    <p className="text-xs text-muted-foreground">
                      直接跳到你保存过的周/月复盘视图。
                    </p>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {matchingReviewPresets.map(preset => (
                      <Button
                        key={preset.id}
                        type="button"
                        size="sm"
                        variant="outline"
                        asChild
                      >
                        <a
                          data-testid={`custom-record-review-preset-${preset.id}`}
                          href={buildCustomRecordsReviewPresetHref({
                            presetId: preset.id,
                          })}
                        >
                          {preset.label}
                        </a>
                      </Button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={filterType === "all" ? "default" : "outline"}
                onClick={() => setFilterType("all")}
              >
                全部
              </Button>
              {recordTypes.map(recordType => (
                <Button
                  key={recordType}
                  size="sm"
                  variant={filterType === recordType ? "default" : "outline"}
                  onClick={() => setFilterType(recordType)}
                >
                  {recordType}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        <DeferredSection
          fallback={
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {["distribution", "trend"].map(item => (
                <Card key={item} className="glass-card border-0">
                  <CardContent className="h-[288px] flex items-center justify-center text-sm text-muted-foreground">
                    图表加载中...
                  </CardContent>
                </Card>
              ))}
            </div>
          }
        >
          <Suspense
            fallback={
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {["distribution", "trend"].map(item => (
                  <Card key={item} className="glass-card border-0">
                    <CardContent className="h-[288px] flex items-center justify-center text-sm text-muted-foreground">
                      图表加载中...
                    </CardContent>
                  </Card>
                ))}
              </div>
            }
          >
            <CustomRecordsCharts
              typeDistribution={typeDistribution}
              numericChartData={numericChartData}
              filterType={filterType}
            />
          </Suspense>
        </DeferredSection>

        <DeferredSection
          fallback={
            <Card className="glass-card border-0">
              <CardContent className="h-[360px] flex items-center justify-center text-sm text-muted-foreground">
                字段分析加载中...
              </CardContent>
            </Card>
          }
        >
          <Suspense
            fallback={
              <Card className="glass-card border-0">
                <CardContent className="h-[360px] flex items-center justify-center text-sm text-muted-foreground">
                  字段分析加载中...
                </CardContent>
              </Card>
            }
          >
            <CustomRecordFieldAnalytics
              records={records}
              templates={templates}
              onEditTemplateField={beginEditTemplateFieldDefinition}
            />
          </Suspense>
        </DeferredSection>

        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">记录列表</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 pb-5">
            {filteredRecords.map(record => (
              <div
                key={record.id}
                id={`custom-record-${record.id}`}
                ref={registerScrollTarget(`custom-record-${record.id}`)}
                data-testid={`custom-record-item-${record.id}`}
                data-record-id={record.id}
                data-highlighted={
                  highlightRecordId === record.id ? "true" : "false"
                }
                className={`rounded-xl border p-4 transition-colors ${
                  highlightRecordId === record.id
                    ? "border-cyan-400 bg-cyan-50/70 dark:border-cyan-700 dark:bg-cyan-950/20"
                    : "border-border/60 bg-background/50"
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-cyan-500/10 px-2 py-1 text-xs font-medium text-cyan-600 dark:text-cyan-300">
                        {record.recordType}
                      </span>
                      {record.template ? (
                        <span className="rounded-full bg-amber-500/10 px-2 py-1 text-xs font-medium text-amber-600 dark:text-amber-300">
                          模板 · {record.template.name}
                        </span>
                      ) : null}
                      {savedMemoryRecordIds.has(record.id) ? (
                        <span className="rounded-full bg-emerald-500/10 px-2 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-300">
                          已沉淀为记忆
                        </span>
                      ) : null}
                      <span className="text-xs text-muted-foreground">
                        {record.date}
                      </span>
                    </div>
                    <div>
                      <p className="text-base font-semibold">{record.title}</p>
                      {record.value != null ? (
                        <p className="text-sm text-muted-foreground">
                          数值：
                          <span className="font-mono">{record.value}</span>
                          {record.unit ? ` ${record.unit}` : ""}
                        </p>
                      ) : null}
                    </div>
                    {record.tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {record.tags.map(tag => (
                          <span
                            key={tag}
                            className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {record.structuredFields.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {record.structuredFields.map(field => (
                          <span
                            key={`${record.id}-${field.key}`}
                            className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-700 dark:text-amber-300"
                          >
                            {field.label}: {field.text}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {record.aiArtifactSource ? (
                      <div className="rounded-lg border border-sky-500/20 bg-sky-500/10 px-3 py-2 text-xs text-sky-800 dark:text-sky-200">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">AI 产物来源</span>
                          <span>
                            {record.aiArtifactSource.feature
                              ? formatFeatureLabel(
                                  record.aiArtifactSource.feature
                                )
                              : "未知功能"}
                          </span>
                          {record.aiArtifactSource.step ? (
                            <span>步骤 {record.aiArtifactSource.step}</span>
                          ) : null}
                          <a
                            className="underline underline-offset-2 hover:text-sky-950 dark:hover:text-sky-50"
                            href={buildAiRunLogHref({
                              runId: record.aiArtifactSource.runId,
                            })}
                          >
                            打开来源运行
                          </a>
                        </div>
                      </div>
                    ) : null}
                    {record.plainNotes ? (
                      <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                        {record.plainNotes}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="icon-sm"
                      variant="outline"
                      onClick={() => void handleSaveRecordAsMemory(record)}
                      disabled={saveAiAssetsMutation.isPending}
                    >
                      <Brain size={14} />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="outline"
                      onClick={() => beginEdit(record)}
                    >
                      <Pencil size={14} />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="outline"
                      onClick={() => void handleDelete(record.id)}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>
              </div>
            ))}

            {filteredRecords.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                还没有符合当前筛选条件的自定义记录。
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
