import { z } from 'zod';

import type { IPlanState } from './database';
import { createDefaultTrustDataSnapshot } from './defaults';
import type { ITrustDataSnapshot } from './types';

const trustKey = 'trust-ease:trust-data:v1';
const reportingKey = 'trust-ease:reporting:v1';
const onboardingKey = 'trust-ease:onboarding';
export const legacyKeys = [trustKey, reportingKey, onboardingKey];

export interface ILegacyStorage {
  getItem(key: string): Promise<string | null>;
  multiRemove(keys: string[]): Promise<void>;
}

const record = {
  id: z.string(),
  status: z.enum(['active', 'archived']),
  createdAt: z.string(),
  updatedAt: z.string()
};
const nonblank = z.string().refine(value => value.trim().length > 0);
const legacySchema = z.strictObject({
  schemaVersion: z.literal(1),
  items: z.array(
    z.strictObject({
      ...record,
      title: z.string(),
      kind: z.enum(['offline', 'online']),
      summary: z.string(),
      helperIds: z.array(z.string())
    })
  ),
  helpers: z.array(
    z.strictObject({
      ...record,
      displayName: z.string(),
      relationship: z.string(),
      notes: z.string(),
      contactMethod: z.string(),
      contactMethods: z
        .array(z.strictObject({ type: nonblank, value: nonblank }))
        .optional()
    })
  ),
  triggerPolicy: z.strictObject({
    checkInIntervalDays: z.number().positive(),
    missedCheckInThreshold: z.number().positive(),
    missingStateEnabled: z.boolean(),
    simulationEnabled: z.boolean(),
    updatedAt: z.string().nullable()
  }),
  updatedAt: z.string().nullable()
});
const reportingSchema = z.strictObject({
  lastReportedAt: z
    .string()
    .refine(value => Number.isFinite(Date.parse(value)))
    .nullish()
});
const onboardingSchema = z.strictObject({
  hasSeenWelcome: z.boolean().optional()
});

function requireUnique(ids: string[]): void {
  if (new Set(ids).size !== ids.length) throw new Error('duplicate-legacy-id');
}

/** Read the original data without the v1 reader's lossy fallback or normalization. */
export const decodeLegacyTrustSnapshot = (
  value: unknown
): ITrustDataSnapshot => {
  const parsed = legacySchema.safeParse(value);
  if (!parsed.success) throw new Error('invalid-legacy-plan');
  const snapshot = parsed.data;
  requireUnique(snapshot.items.map(item => item.id));
  requireUnique(snapshot.helpers.map(helper => helper.id));
  for (const item of snapshot.items) requireUnique(item.helperIds);
  return snapshot;
};

function parseStoredValue(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error('invalid-legacy-json');
  }
}

export const readMigrationSource = async (
  storage: ILegacyStorage
): Promise<IPlanState> => {
  const [trust, report, welcome] = await Promise.all(
    legacyKeys.map(key => storage.getItem(key))
  );
  const imported =
    trust === null ? null : decodeLegacyTrustSnapshot(parseStoredValue(trust));
  const reporting = reportingSchema.safeParse(
    report === null ? {} : parseStoredValue(report)
  );
  const onboarding = onboardingSchema.safeParse(
    welcome === null ? {} : parseStoredValue(welcome)
  );
  if (!reporting.success || !onboarding.success)
    throw new Error('invalid-legacy-device');
  const snapshot = imported
    ? {
        ...imported,
        triggerPolicy: {
          ...imported.triggerPolicy,
          legacyReminderEnabled: imported.triggerPolicy.missingStateEnabled,
          legacySimulationEnabled: imported.triggerPolicy.simulationEnabled,
          missingStateEnabled: false,
          simulationEnabled: false,
          confirmed: false
        }
      }
    : createDefaultTrustDataSnapshot();

  return {
    revision: 0,
    snapshot,
    device: {
      hasSeenWelcome: onboarding.data.hasSeenWelcome ?? false,
      lastReportedAt: reporting.data.lastReportedAt ?? null,
      anchorDay: null
    }
  };
};
