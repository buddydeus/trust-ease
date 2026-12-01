import type * as BackupCrypto from './backupCrypto';
import { readEncryptedHeader, type IEncryptedBackup } from './backupEnvelope';
import { decodeLegacyTrustSnapshot } from './migration';
import type { IPlanState } from './repository';
import type { ITrustDataSnapshot } from './types';

interface IBackupWriteInput {
  fileName: string;
  content: string;
}
export interface ILocalTrustBackupFileAdapter {
  writeBackup(
    input: IBackupWriteInput
  ): Promise<{ ok: true; uri: string } | { ok: false; reason: 'write-failed' }>;
  readBackup(): Promise<
    | { ok: true; content: string }
    | { ok: false; reason: 'cancelled' | 'read-failed' }
  >;
}
export interface IDecodedBackup {
  version: 1 | 2;
  exportedAt: string;
  snapshot: ITrustDataSnapshot;
}
export interface ILocalTrustBackupPreview {
  exportedAt: string;
  revision: number;
  interval: number;
  threshold: number;
  confirmed: boolean;
  timing: 'continue' | 'pause' | 'paused';
  activeItemCount: number;
  archivedItemCount: number;
  activeHelperCount: number;
  archivedHelperCount: number;
}
const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const isDate = (value: unknown): value is string =>
  typeof value === 'string' && Number.isFinite(Date.parse(value));
const parseJson = (raw: string): unknown => {
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error('malformed-json');
  }
};
interface ILegacyBackupHeader {
  backupSchemaVersion: 1;
  exportedAt: unknown;
  trustDataSchemaVersion: unknown;
  snapshot: unknown;
}
export const inspectBackup = (
  raw: string
): IEncryptedBackup | ILegacyBackupHeader => {
  const header = parseJson(raw);
  if (!record(header) || header.product !== 'trust-ease')
    throw new Error('invalid-envelope');
  if (header.backupSchemaVersion !== 1 && header.backupSchemaVersion !== 2)
    throw new Error('unsupported-backup-version');
  if (header.backupSchemaVersion === 2) return readEncryptedHeader(header);
  return {
    backupSchemaVersion: 1,
    exportedAt: header.exportedAt,
    trustDataSchemaVersion: header.trustDataSchemaVersion,
    snapshot: header.snapshot
  };
};

const decodeLegacy = (value: unknown): ITrustDataSnapshot => {
  try {
    return decodeLegacyTrustSnapshot(value);
  } catch {
    throw new Error('invalid-snapshot');
  }
};
const readV2Payload = (payload: unknown): IDecodedBackup => {
  if (
    !record(payload) ||
    !isDate(payload.exportedAt) ||
    !record(payload.snapshot)
  )
    throw new Error('invalid-snapshot');
  const raw = payload.snapshot;
  const policy = raw.triggerPolicy;
  if (
    !record(policy) ||
    typeof policy.confirmed !== 'boolean' ||
    !Array.isArray(raw.items) ||
    (policy.confirmed &&
      (!Number.isSafeInteger(policy.checkInIntervalDays) ||
        !Number.isSafeInteger(policy.missedCheckInThreshold)))
  )
    throw new Error('invalid-snapshot');
  const clues = raw.items.map((item: unknown) => {
    if (
      !record(item) ||
      ('fileClue' in item && typeof item.fileClue !== 'string')
    )
      throw new Error('invalid-snapshot');
    return item.fileClue as string | undefined;
  });
  const base = decodeLegacy({
    ...raw,
    items: raw.items.map(({ fileClue: _clue, ...item }) => item),
    triggerPolicy: {
      checkInIntervalDays: policy.checkInIntervalDays,
      missedCheckInThreshold: policy.missedCheckInThreshold,
      updatedAt: policy.updatedAt,
      missingStateEnabled: false,
      simulationEnabled: false
    }
  });
  return {
    version: 2,
    exportedAt: payload.exportedAt,
    snapshot: {
      ...base,
      items: base.items.map((item, i) =>
        typeof clues[i] === 'undefined' ? item : { ...item, fileClue: clues[i] }
      ),
      triggerPolicy: {
        ...base.triggerPolicy,
        confirmed: policy.confirmed,
        missingStateEnabled: false,
        simulationEnabled: false
      }
    }
  };
};

export const createBackupFile = async (
  snapshot: ITrustDataSnapshot,
  passphrase: string,
  exportedAt = new Date().toISOString()
): Promise<IBackupWriteInput> => {
  const { checkInIntervalDays, missedCheckInThreshold, updatedAt, confirmed } =
    snapshot.triggerPolicy;
  const payload = {
    exportedAt,
    snapshot: {
      schemaVersion: snapshot.schemaVersion,
      updatedAt: snapshot.updatedAt,
      items: snapshot.items,
      helpers: snapshot.helpers,
      triggerPolicy: {
        checkInIntervalDays,
        missedCheckInThreshold,
        updatedAt,
        confirmed: confirmed === true
      }
    }
  };
  readV2Payload(payload);
  // Keep native bindings out of startup and all unencrypted v1 reads.
  const { sealBackup } = require('./backupCrypto') as typeof BackupCrypto;
  const envelope = await sealBackup(JSON.stringify(payload), passphrase);
  const fileId = envelope.salt
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return {
    fileName: `trust-ease-backup-${fileId}.json`,
    content: JSON.stringify(envelope)
  };
};

export const decodeBackup = async (
  raw: string,
  passphrase = ''
): Promise<IDecodedBackup> => {
  const header = inspectBackup(raw);
  if (header.backupSchemaVersion === 1) {
    if (header.trustDataSchemaVersion !== 1)
      throw new Error('unsupported-trust-version');
    if (!isDate(header.exportedAt)) throw new Error('invalid-envelope');
    return {
      version: 1,
      exportedAt: header.exportedAt,
      snapshot: decodeLegacy(header.snapshot)
    };
  }
  const { openBackup } = require('./backupCrypto') as typeof BackupCrypto;
  return readV2Payload(parseJson(await openBackup(header, passphrase)));
};

export const prepareImport = (
  backup: IDecodedBackup,
  current: IPlanState
): ILocalTrustBackupPreview => {
  const { items, helpers, triggerPolicy: incoming } = backup.snapshot;
  const local = current.snapshot.triggerPolicy;
  const sameConfirmedRule =
    backup.version === 2 &&
    incoming.confirmed === true &&
    local.checkInIntervalDays === incoming.checkInIntervalDays &&
    local.missedCheckInThreshold === incoming.missedCheckInThreshold;
  const timing = !local.missingStateEnabled
    ? 'paused'
    : sameConfirmedRule
      ? 'continue'
      : 'pause';
  const activeItemCount = items.filter(item => item.status === 'active').length;
  const activeHelperCount = helpers.filter(
    helper => helper.status === 'active'
  ).length;
  return {
    exportedAt: backup.exportedAt,
    revision: current.revision,
    interval: incoming.checkInIntervalDays,
    threshold: incoming.missedCheckInThreshold,
    confirmed:
      backup.version === 2 && incoming.confirmed === true && timing !== 'pause',
    timing,
    activeItemCount,
    archivedItemCount: items.length - activeItemCount,
    activeHelperCount,
    archivedHelperCount: helpers.length - activeHelperCount
  };
};

export const replacePlanFromImport = (
  current: IPlanState,
  backup: IDecodedBackup
): IPlanState => {
  const preview = prepareImport(backup, current);
  const running = preview.timing === 'continue';
  return {
    ...current,
    snapshot: {
      ...backup.snapshot,
      triggerPolicy: {
        ...backup.snapshot.triggerPolicy,
        missingStateEnabled: running,
        simulationEnabled: false,
        confirmed: preview.confirmed
      }
    },
    device: {
      ...current.device,
      anchorDay: running ? current.device.anchorDay : null
    }
  };
};
