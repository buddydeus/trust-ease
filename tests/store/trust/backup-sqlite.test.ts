import {
  decodeBackup,
  prepareImport,
  replacePlanFromImport
} from '../../../src/store/trust/backup';
import {
  createPlanRepository,
  PlanRevisionConflictError
} from '../../../src/store/trust/database';
import { createDefaultTrustDataSnapshot } from '../../../src/store/trust/defaults';
import { openTestDatabase } from './sqliteNativeAdapter';

const now = '2026-12-01T01:02:03.000Z';
const backup = JSON.stringify({
  product: 'trust-ease',
  backupSchemaVersion: 1,
  trustDataSchemaVersion: 1,
  exportedAt: now,
  snapshot: {
    ...createDefaultTrustDataSnapshot(),
    items: [
      {
        id: 'new',
        title: '登记表',
        kind: 'offline',
        summary: '书柜',
        fileClue: undefined,
        helperIds: [],
        status: 'active',
        createdAt: now,
        updatedAt: now
      }
    ]
  }
});

test('a stale preview and a failed SQLite replacement both keep the committed plan and report; a retry imports once', async () => {
  const db = openTestDatabase();
  const repo = createPlanRepository(
    async () => db,
    { getItem: async () => null, multiRemove: async () => {} },
    () => {}
  );
  const decoded = await decodeBackup(backup);
  const original = await repo.readPlan();
  const preview = prepareImport(decoded, original);
  await repo.changePlan(s => ({
    ...s,
    device: { ...s.device, lastReportedAt: now, hasSeenWelcome: true }
  }));
  const replace = (revision: number) =>
    repo.changePlan(s => replacePlanFromImport(s, decoded), revision);
  await expect(replace(preview.revision)).rejects.toBeInstanceOf(
    PlanRevisionConflictError
  );
  const refreshed = await repo.readPlan();
  await db.execAsync(
    `CREATE TRIGGER inject_failure BEFORE INSERT ON items BEGIN SELECT RAISE(ABORT, 'simulated disk error'); END`
  );
  await expect(replace(refreshed.revision)).rejects.toThrow(
    'simulated disk error'
  );
  expect(await repo.readPlan()).toEqual(refreshed);
  await db.execAsync('DROP TRIGGER inject_failure');
  const imported = await replace(refreshed.revision);
  expect(imported.snapshot.items.map(item => item.id)).toEqual(['new']);
  expect(imported.device).toEqual({ ...refreshed.device, anchorDay: null });
  expect(imported.revision).toBe(refreshed.revision + 1);
});
