export type CustomRecordsRouteIntent = {
  templateId: string | null;
  createNew: boolean;
  type: string;
  title: string;
  unit: string;
  recordId: number | null;
};

export function parseCustomRecordRouteId(
  value: string | null | undefined
) {
  const normalized = value?.trim();
  if (!normalized || !/^\d+$/.test(normalized)) return null;
  const parsed = Number(normalized);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export function parseCustomRecordsRoute(
  search: string | null | undefined
): CustomRecordsRouteIntent {
  const params = new URLSearchParams(
    (search ?? "").startsWith("?") ? (search ?? "").slice(1) : search ?? ""
  );
  return {
    templateId: params.get("templateId")?.trim() || null,
    createNew: params.get("new") === "1",
    type: params.get("type")?.trim() ?? "",
    title: params.get("title")?.trim() ?? "",
    unit: params.get("unit")?.trim() ?? "",
    recordId: parseCustomRecordRouteId(params.get("recordId")),
  };
}

export function buildCustomRecordsHref(input?: {
  templateId?: string | null;
  createNew?: boolean;
  type?: string | null;
  title?: string | null;
  unit?: string | null;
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
  if (input?.unit?.trim()) {
    params.set("unit", input.unit.trim());
  }
  if (Number.isInteger(input?.recordId) && (input?.recordId ?? 0) > 0) {
    params.set("recordId", String(input!.recordId));
  }
  const search = params.toString();
  return search ? `/records?${search}` : "/records";
}
