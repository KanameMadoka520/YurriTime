const FILE_MANAGER_ROUTE_INTENTS = [
  "analysis",
  "record-preview",
  "workflow",
] as const;

export type FileManagerRouteIntentKind =
  (typeof FILE_MANAGER_ROUTE_INTENTS)[number];

export type FileManagerRouteIntent = {
  fileId: number | null;
  openUpload: boolean;
  category: string;
  notes: string;
  intent: FileManagerRouteIntentKind | null;
  prompt: string;
};

export function parseFileManagerRouteId(value: string | null | undefined) {
  const normalized = value?.trim();
  if (!normalized || !/^\d+$/.test(normalized)) return null;
  const parsed = Number(normalized);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export function parseFileManagerRoute(
  search: string | null | undefined
): FileManagerRouteIntent {
  const params = new URLSearchParams(
    (search ?? "").startsWith("?") ? (search ?? "").slice(1) : (search ?? "")
  );
  return {
    fileId: parseFileManagerRouteId(params.get("fileId")),
    openUpload: params.get("upload") === "1",
    category: params.get("category")?.trim() ?? "",
    notes: params.get("notes")?.trim() ?? "",
    intent: parseFileManagerRouteIntent(params.get("intent")),
    prompt: params.get("prompt")?.trim() ?? "",
  };
}

function parseFileManagerRouteIntent(value: string | null | undefined) {
  const normalized = value?.trim();
  if (
    !normalized ||
    !(FILE_MANAGER_ROUTE_INTENTS as readonly string[]).includes(normalized)
  ) {
    return null;
  }
  return normalized as FileManagerRouteIntentKind;
}

export function buildFileManagerHref(input?: {
  fileId?: number | null;
  openUpload?: boolean;
  category?: string | null;
  notes?: string | null;
  intent?: FileManagerRouteIntentKind | null;
  prompt?: string | null;
}) {
  const params = new URLSearchParams();
  if (input?.openUpload) {
    params.set("upload", "1");
  }
  if (input?.category?.trim()) {
    params.set("category", input.category.trim());
  }
  if (input?.notes?.trim()) {
    params.set("notes", input.notes.trim());
  }
  if (Number.isInteger(input?.fileId) && (input?.fileId ?? 0) > 0) {
    params.set("fileId", String(input!.fileId));
  }
  if (input?.intent) {
    params.set("intent", input.intent);
  }
  if (input?.prompt?.trim()) {
    params.set("prompt", input.prompt.trim());
  }
  const search = params.toString();
  return search ? `/files?${search}` : "/files";
}
