import { getActiveTrustItems } from './selectors';
import type { ITrustDataSnapshot, ITrustItem } from './types';

/** A local contact preview uses only the assignments that are currently active. */
export const getRehearsalItems = (
  snapshot: ITrustDataSnapshot,
  helperId?: string
): ITrustItem[] => {
  if (
    !helperId ||
    !snapshot.helpers.some(
      helper => helper.id === helperId && helper.status === 'active'
    )
  )
    return [];
  return getActiveTrustItems(snapshot).filter(item =>
    item.helperIds.includes(helperId)
  );
};
