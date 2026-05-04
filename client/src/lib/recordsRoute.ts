export type CustomRecordsTemplateValues = Record<string, string>;

export type CustomRecordsRouteIntent = {
  templateId: string | null;
  createNew: boolean;
  type: string;
  title: string;
  value: string;
  unit: string;
  tags: string;
  notes: string;
  templateValues: CustomRecordsTemplateValues;
  recordId: number | null;
  highlightField: string;
};

export function parseCustomRecordRouteId(value: string | null | undefined) {
  const normalized = value?.trim();
  if (!normalized || !/^\d+$/.test(normalized)) return null;
  const parsed = Number(normalized);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export function parseCustomRecordsRoute(
  search: string | null | undefined
): CustomRecordsRouteIntent {
  const params = new URLSearchParams(
    (search ?? "").startsWith("?") ? (search ?? "").slice(1) : (search ?? "")
  );
  return {
    templateId: params.get("templateId")?.trim() || null,
    createNew: params.get("new") === "1",
    type: params.get("type")?.trim() ?? "",
    title: params.get("title")?.trim() ?? "",
    value: params.get("value")?.trim() ?? "",
    unit: params.get("unit")?.trim() ?? "",
    tags: params.get("tags")?.trim() ?? "",
    notes: params.get("notes")?.trim() ?? "",
    templateValues: parseCustomRecordsTemplateValues(params),
    recordId: parseCustomRecordRouteId(params.get("recordId")),
    highlightField:
      params.get("highlightField")?.trim() ||
      params.get("fieldKey")?.trim() ||
      "",
  };
}

function parseCustomRecordsTemplateValues(params: URLSearchParams) {
  const values: Record<string, string> = {};

  params.forEach((value, key) => {
    if (!key.startsWith("field.")) return;
    const fieldKey = key.slice("field.".length).trim();
    const fieldValue = value.trim();
    if (!fieldKey || !fieldValue) return;
    values[fieldKey] = fieldValue;
  });

  return values;
}

export function buildCustomRecordsHref(input?: {
  templateId?: string | null;
  createNew?: boolean;
  type?: string | null;
  title?: string | null;
  value?: string | number | null;
  unit?: string | null;
  tags?: string | readonly string[] | null;
  notes?: string | null;
  templateValues?: Record<
    string,
    string | number | boolean | readonly string[] | null | undefined
  > | null;
  recordId?: number | null;
  highlightField?: string | null;
}) {
  const params = new URLSearchParams();
  if (input?.templateId?.trim()) {
    params.set("templateId", input.templateId.trim());
  }
  if (input?.createNew) {
    params.set("new", "1");
  }
  if (input?.type?.trim()) {
    params.set("type", input.type.trim());
  }
  if (input?.title?.trim()) {
    params.set("title", input.title.trim());
  }
  if (input?.value != null && String(input.value).trim()) {
    params.set("value", String(input.value).trim());
  }
  if (input?.unit?.trim()) {
    params.set("unit", input.unit.trim());
  }
  const tagsInput = input?.tags;
  if (Array.isArray(tagsInput)) {
    const tags = tagsInput
      .map(tag => tag.trim())
      .filter(Boolean)
      .join(", ");
    if (tags) {
      params.set("tags", tags);
    }
  } else if (typeof tagsInput === "string" && tagsInput.trim()) {
    params.set("tags", tagsInput.trim());
  }
  if (input?.notes?.trim()) {
    params.set("notes", input.notes.trim());
  }
  for (const [key, value] of Object.entries(input?.templateValues ?? {})) {
    const fieldKey = key.trim();
    if (!fieldKey || value == null) continue;
    const normalizedValue = Array.isArray(value)
      ? value
          .map(item => item.trim())
          .filter(Boolean)
          .join(",")
      : String(value).trim();
    if (!normalizedValue) continue;
    params.set(`field.${fieldKey}`, normalizedValue);
  }
  if (Number.isInteger(input?.recordId) && (input?.recordId ?? 0) > 0) {
    params.set("recordId", String(input!.recordId));
  }
  if (input?.highlightField?.trim()) {
    params.set("highlightField", input.highlightField.trim());
  }
  const search = params.toString();
  return search ? `/records?${search}` : "/records";
}
