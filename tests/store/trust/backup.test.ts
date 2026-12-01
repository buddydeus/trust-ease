import './backupWebBackend';
import {
  createCipheriv,
  createDecipheriv,
  pbkdf2Sync,
  randomBytes
} from 'node:crypto';
import { createDefaultTrustDataSnapshot } from '../../../src/store/trust/defaults';
import {
  decodeBackup,
  createBackupFile,
  inspectBackup,
  prepareImport,
  replacePlanFromImport
} from '../../../src/store/trust/backup';
import type {
  ITrustDataSnapshot,
  ITrustedHelper,
  ITrustItem
} from '../../../src/store/trust/types';
import type { IPlanState } from '../../../src/store/trust/repository';

const NOW = '2026-06-05T12:00:00.000Z';

const createItem = (overrides: Partial<ITrustItem> = {}): ITrustItem => ({
  id: 'item-1',
  title: 'Vault card',
  kind: 'offline',
  summary: 'Stored in the desk',
  helperIds: ['helper-1'],
  status: 'active',
  createdAt: NOW,
  updatedAt: NOW,
  ...overrides
});

const createHelper = (
  overrides: Partial<ITrustedHelper> = {}
): ITrustedHelper => ({
  id: 'helper-1',
  displayName: 'Alex',
  relationship: 'Family',
  contactMethod: 'Phone',
  notes: 'Can help review the plan',
  status: 'active',
  createdAt: NOW,
  updatedAt: NOW,
  ...overrides
});

const createSnapshot = (
  overrides: Partial<ITrustDataSnapshot> = {}
): ITrustDataSnapshot => ({
  ...createDefaultTrustDataSnapshot(),
  items: [
    createItem(),
    createItem({
      id: 'item-archived',
      helperIds: [],
      status: 'archived'
    })
  ],
  helpers: [
    createHelper(),
    createHelper({
      id: 'helper-archived',
      status: 'archived'
    })
  ],
  triggerPolicy: {
    ...createDefaultTrustDataSnapshot().triggerPolicy,
    missingStateEnabled: true,
    simulationEnabled: false,
    updatedAt: NOW
  },
  updatedAt: NOW,
  ...overrides
});

const device = {
  hasSeenWelcome: true,
  lastReportedAt: NOW,
  anchorDay: '2026-06-01'
};
const localPlan = (enabled = true): IPlanState => {
  const snapshot = createSnapshot();
  return {
    snapshot: {
      ...snapshot,
      triggerPolicy: {
        ...snapshot.triggerPolicy,
        missingStateEnabled: enabled,
        confirmed: true
      }
    },
    device,
    revision: 7
  };
};
const fixture = createSnapshot();
const legacy = (snapshot: unknown) =>
  JSON.stringify({
    product: 'trust-ease',
    backupSchemaVersion: 1,
    trustDataSchemaVersion: 1,
    exportedAt: NOW,
    snapshot
  });
const passphrase = '  测试 pass 🪴  ';
const aad = (header: Record<string, unknown>) =>
  Buffer.from(
    JSON.stringify([
      header.product,
      header.backupSchemaVersion,
      header.kdf,
      header.iterations,
      header.salt,
      header.cipher
    ])
  );

jest.setTimeout(90000);

test('v2 encrypts the entire portable payload with random salt/IV and authenticates its header; Node can open it', async () => {
  const snapshot = localPlan().snapshot;
  // v1 permitted positive fractional values. A migrated draft can back them up pending confirmation.
  snapshot.triggerPolicy = {
    ...snapshot.triggerPolicy,
    confirmed: false,
    checkInIntervalDays: 1.5
  };
  snapshot.items[0] = { ...snapshot.items[0], fileClue: '抽屉' };
  const { content, fileName } = await createBackupFile(
    snapshot,
    passphrase,
    NOW
  );
  expect(fileName).not.toContain(NOW.slice(0, 10));
  const envelope = JSON.parse(content);
  const another = JSON.parse(
    (await createBackupFile(snapshot, passphrase, NOW)).content
  );
  expect(envelope.salt).not.toBe(another.salt);
  expect(envelope.sealed).not.toBe(another.sealed);
  expect(Object.keys(envelope).sort()).toEqual([
    'backupSchemaVersion',
    'cipher',
    'iterations',
    'kdf',
    'product',
    'salt',
    'sealed'
  ]);
  expect(content).not.toContain('Alex');
  expect(content).not.toContain(NOW);
  const key = pbkdf2Sync(
    passphrase,
    Buffer.from(envelope.salt, 'base64'),
    600000,
    32,
    'sha256'
  );
  const bytes = Buffer.from(envelope.sealed, 'base64');
  const cipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
  cipher.setAAD(aad(envelope));
  cipher.setAuthTag(bytes.subarray(-16));
  const plain = Buffer.concat([
    cipher.update(bytes.subarray(12, -16)),
    cipher.final()
  ]).toString();
  expect(plain).toContain('抽屉');
  expect(plain).toContain('Alex');
  for (const field of [
    'missingStateEnabled',
    'simulationEnabled',
    'anchorDay',
    'lastReportedAt',
    'hasSeenWelcome'
  ])
    expect(plain).not.toContain(field);
  const iv = randomBytes(12);
  const other = createCipheriv('aes-256-gcm', key, iv);
  other.setAAD(aad(envelope));
  const sealed = Buffer.concat([
    iv,
    other.update(plain),
    other.final(),
    other.getAuthTag()
  ]);
  const nodeFile = JSON.stringify({
    ...envelope,
    sealed: sealed.toString('base64')
  });
  const decoded = await decodeBackup(nodeFile, passphrase);
  expect(decoded.snapshot.items).toEqual(snapshot.items);
  expect(decoded.snapshot.triggerPolicy).toMatchObject({
    confirmed: false,
    checkInIntervalDays: 1.5
  });
  await expect(decodeBackup(nodeFile, passphrase.trim())).rejects.toThrow(
    'unlock-failed'
  );
  sealed[12] ^= 1;
  await expect(
    decodeBackup(
      JSON.stringify({ ...envelope, sealed: sealed.toString('base64') }),
      passphrase
    )
  ).rejects.toThrow('unlock-failed');
  await expect(
    decodeBackup(
      JSON.stringify({ ...envelope, iterations: 2 ** 32 }),
      passphrase
    )
  ).rejects.toThrow('invalid-envelope');
});

test.each([null, NOW])(
  'v1 import preserves this device lastReport %s, pauses reminders, keeps rules pending and retains content',
  async lastReportedAt => {
    const current = { ...localPlan(), device: { ...device, lastReportedAt } };
    const decoded = await decodeBackup(legacy(fixture));
    const preview = prepareImport(decoded, current);
    expect(preview).toMatchObject({
      revision: 7,
      timing: 'pause',
      activeItemCount: 1,
      archivedHelperCount: 1,
      interval: 1,
      threshold: 3
    });
    const next = replacePlanFromImport(current, decoded);
    expect(next.device).toEqual({ ...current.device, anchorDay: null });
    expect(next.snapshot.items).toEqual(fixture.items);
    expect(next.snapshot.triggerPolicy).toMatchObject({
      missingStateEnabled: false,
      confirmed: false
    });
    expect(current.device.anchorDay).toEqual(device.anchorDay);
  }
);

test.each([
  [true, 1, 3, true, 'continue', true, true],
  [true, 2, 3, true, 'pause', false, false],
  [true, 1, 2, true, 'pause', false, false],
  [true, 1, 3, false, 'pause', false, false],
  [false, 1, 3, true, 'paused', false, true]
])(
  'v2 local enabled=%s, interval=%s, threshold=%s, confirmed=%s',
  (
    enabled,
    interval,
    threshold,
    confirmed,
    timing,
    running,
    confirmedAfter
  ) => {
    const current = localPlan(enabled as boolean);
    const snapshot = {
      ...fixture,
      triggerPolicy: {
        ...fixture.triggerPolicy,
        checkInIntervalDays: interval,
        missedCheckInThreshold: threshold,
        confirmed
      }
    } as ITrustDataSnapshot;
    const decoded = { version: 2 as const, exportedAt: NOW, snapshot };
    expect(prepareImport(decoded, current).timing).toBe(timing);
    expect(replacePlanFromImport(current, decoded)).toMatchObject({
      device: { ...device, anchorDay: running ? device.anchorDay : null },
      snapshot: {
        triggerPolicy: {
          missingStateEnabled: running,
          confirmed: confirmedAfter
        }
      }
    });
  }
);

test.each([
  ['{', 'malformed-json'],
  [JSON.stringify({ product: 'bad' }), 'invalid-envelope'],
  [
    JSON.stringify({ product: 'trust-ease', backupSchemaVersion: 9 }),
    'unsupported-backup-version'
  ],
  [legacy({ ...fixture, items: 'bad' }), 'invalid-snapshot']
])('rejects unsupported or damaged input', async (raw, error) => {
  await expect(decodeBackup(raw)).rejects.toThrow(error);
});

test('a malformed v2 file is rejected before the person is asked to enter a passphrase', () => {
  expect(() =>
    inspectBackup(
      JSON.stringify({ product: 'trust-ease', backupSchemaVersion: 2 })
    )
  ).toThrow('invalid-envelope');
});
