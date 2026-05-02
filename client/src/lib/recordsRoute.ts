export type CustomRecordsRouteIntent = {
  templateId: string | null;
  createNew: boolean;
  type: string;
  title: string;
  value: string;
  unit: string;
  tags: string;
  notes: string;
  recordId: number | null;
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
    recordId: parseCustomRecordRouteId(params.get("recordId")),
  };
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
  recordId?: number | null;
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
  if (Number.isInteger(input?.recordId) && (input?.recordId ?? 0) > 0) {
    params.set("recordId", String(input!.recordId));
  }
  const search = params.toString();
  return search ? `/records?${search}` : "/records";
}
