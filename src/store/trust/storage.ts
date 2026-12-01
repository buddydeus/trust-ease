import { createDefaultTrustDataSnapshot } from './defaults';
import { changePlan, readPlan } from './repository';
import type { ITrustDataSnapshot } from './types';

export const loadTrustDataSnapshot = async (): Promise<ITrustDataSnapshot> =>
  (await readPlan()).snapshot;

/** Whole-plan replacement for legacy callers; edits should use changePlan. */
export const saveTrustDataSnapshot = async (
  snapshot: ITrustDataSnapshot,
  expectedRevision?: number
): Promise<void> => {
  await changePlan(current => ({ ...current, snapshot }), expectedRevision);
};

export const clearTrustDataSnapshot = async (): Promise<void> => {
  await changePlan(current => ({
    ...current,
    device: { ...current.device, anchorDay: null },
    snapshot: createDefaultTrustDataSnapshot()
  }));
};
