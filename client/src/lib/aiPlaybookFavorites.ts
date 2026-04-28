import type { AiPlaybookAction } from "./aiActionRegistry";

export const AI_PLAYBOOK_FAVORITES_KEY = "ai-playbook-favorites-v1";

const MAX_AI_PLAYBOOK_FAVORITES = 8;

function normalizeFavoriteIds(
  ids: unknown,
  validIds?: readonly string[]
): string[] {
  if (!Array.isArray(ids)) return [];

  const validSet = validIds ? new Set(validIds) : null;
  const normalized: string[] = [];
  const seen = new Set<string>();

  for (const value of ids) {
    if (typeof value !== "string") continue;
    const id = value.trim();
    if (!id || seen.has(id)) continue;
    if (validSet && !validSet.has(id)) continue;

    seen.add(id);
    normalized.push(id);
    if (normalized.length >= MAX_AI_PLAYBOOK_FAVORITES) break;
  }

  return normalized;
}

export function parseAiPlaybookFavoriteIds(
  raw: string | null | undefined,
  validIds?: readonly string[]
) {
  if (!raw) return [];

  try {
    return normalizeFavoriteIds(JSON.parse(raw), validIds);
  } catch {
    return [];
  }
}

export function serializeAiPlaybookFavoriteIds(
  ids: readonly string[],
  validIds?: readonly string[]
) {
  return JSON.stringify(normalizeFavoriteIds([...ids], validIds));
}

export function toggleAiPlaybookFavoriteId(
  currentIds: readonly string[],
  actionId: string,
  validIds?: readonly string[]
) {
  const normalizedActionId = actionId.trim();
  if (!normalizedActionId)
    return normalizeFavoriteIds([...currentIds], validIds);
  if (validIds && !validIds.includes(normalizedActionId)) {
    return normalizeFavoriteIds([...currentIds], validIds);
  }

  const current = normalizeFavoriteIds([...currentIds], validIds);
  if (current.includes(normalizedActionId)) {
    return current.filter(id => id !== normalizedActionId);
  }

  return normalizeFavoriteIds([normalizedActionId, ...current], validIds);
}

export function listFavoriteAiPlaybookActions(
  actions: readonly AiPlaybookAction[],
  favoriteIds: readonly string[]
) {
  const actionById = new Map(actions.map(action => [action.id, action]));
  return normalizeFavoriteIds(
    favoriteIds,
    actions.map(action => action.id)
  )
    .map(id => actionById.get(id))
    .filter((action): action is AiPlaybookAction => action != null);
}
