import { getActiveTrustedHelpers } from './selectors';
import type { ITrustDataSnapshot, ITrustItem, TrustItemKind } from './types';

export type TrustItemMutationFailureReason =
  | 'title-required'
  | 'invalid-kind'
  | 'helper-unavailable'
  | 'not-found';

export interface ITrustItemInput {
  title: string;
  kind: string;
  summary: string;
  helperIds?: string[];
  fileClue?: string;
}

export interface ICreateTrustItemInput extends ITrustItemInput {
  id: string;
  now: string;
}

export interface IUpdateTrustItemInput extends ITrustItemInput {
  now: string;
}

export type TrustItemMutationResult =
  | {
      ok: true;
      snapshot: ITrustDataSnapshot;
      item: ITrustItem;
    }
  | {
      ok: false;
      reason: TrustItemMutationFailureReason;
      snapshot: ITrustDataSnapshot;
    };

const supportedKinds = new Set<TrustItemKind>(['offline', 'online']);

/** Existing links survive archival or migration; only new assignments need an active contact. */
export const getUnavailableNewHelperIds = (
  selected: string[],
  existing: string[],
  active: ReadonlyArray<{ id: string }>
) => {
  const keep = new Set([...existing, ...active.map(helper => helper.id)]);
  return selected.filter(id => !keep.has(id));
};

const normalizeInput = (
  { title, kind, summary, helperIds }: ITrustItemInput,
  snapshot: ITrustDataSnapshot,
  existingHelperIds: string[] = []
):
  | { ok: true; title: string; kind: TrustItemKind; summary: string }
  | { ok: false; reason: TrustItemMutationFailureReason } => {
  const normalizedTitle = title.trim();

  if (!normalizedTitle) {
    return { ok: false, reason: 'title-required' };
  }

  if (!supportedKinds.has(kind as TrustItemKind)) {
    return { ok: false, reason: 'invalid-kind' };
  }

  if (
    helperIds &&
    getUnavailableNewHelperIds(
      helperIds,
      existingHelperIds,
      getActiveTrustedHelpers(snapshot)
    ).length
  ) {
    return { ok: false, reason: 'helper-unavailable' };
  }

  return {
    ok: true,
    title: normalizedTitle,
    kind: kind as TrustItemKind,
    summary: summary.trim()
  };
};

export const createTrustItem = (
  snapshot: ITrustDataSnapshot,
  input: ICreateTrustItemInput
): TrustItemMutationResult => {
  const normalized = normalizeInput(input, snapshot);

  if (!normalized.ok) {
    return {
      ok: false,
      reason: normalized.reason,
      snapshot
    };
  }

  const item: ITrustItem = {
    id: input.id,
    title: normalized.title,
    kind: normalized.kind,
    summary: normalized.summary,
    ...(input.fileClue !== void 0 ? { fileClue: input.fileClue.trim() } : {}),
    helperIds: input.helperIds ?? [],
    status: 'active',
    createdAt: input.now,
    updatedAt: input.now
  };

  return {
    ok: true,
    item,
    snapshot: {
      ...snapshot,
      items: [...snapshot.items, item],
      updatedAt: input.now
    }
  };
};

export const updateTrustItem = (
  snapshot: ITrustDataSnapshot,
  itemId: string,
  input: IUpdateTrustItemInput
): TrustItemMutationResult => {
  const itemIndex = snapshot.items.findIndex(item => item.id === itemId);

  if (itemIndex === -1) {
    return {
      ok: false,
      reason: 'not-found',
      snapshot
    };
  }

  const normalized = normalizeInput(
    input,
    snapshot,
    snapshot.items[itemIndex].helperIds
  );

  if (!normalized.ok) {
    return {
      ok: false,
      reason: normalized.reason,
      snapshot
    };
  }

  const item: ITrustItem = {
    ...snapshot.items[itemIndex],
    title: normalized.title,
    kind: normalized.kind,
    summary: normalized.summary,
    ...(input.fileClue !== void 0 ? { fileClue: input.fileClue.trim() } : {}),
    helperIds: input.helperIds ?? snapshot.items[itemIndex].helperIds,
    updatedAt: input.now
  };
  const items = [...snapshot.items];
  items[itemIndex] = item;

  return {
    ok: true,
    item,
    snapshot: {
      ...snapshot,
      items,
      updatedAt: input.now
    }
  };
};

export const archiveTrustItem = (
  snapshot: ITrustDataSnapshot,
  itemId: string,
  now: string
): TrustItemMutationResult => {
  const itemIndex = snapshot.items.findIndex(item => item.id === itemId);

  if (itemIndex === -1) {
    return {
      ok: false,
      reason: 'not-found',
      snapshot
    };
  }

  const item: ITrustItem = {
    ...snapshot.items[itemIndex],
    status: 'archived',
    updatedAt: now
  };
  const items = [...snapshot.items];
  items[itemIndex] = item;

  return {
    ok: true,
    item,
    snapshot: {
      ...snapshot,
      items,
      updatedAt: now
    }
  };
};
