import { createPlanRepository } from '../../../src/store/trust/database';
import { createDefaultTrustDataSnapshot } from '../../../src/store/trust/defaults';
import { openTestDatabase } from './sqliteNativeAdapter';

const trustKey = 'trust-ease:trust-data:v1';
const reportKey = 'trust-ease:reporting:v1';
const welcomeKey = 'trust-ease:onboarding';
const now = '2026-12-01T08:00:00.000Z';
const legacy = {
  ...createDefaultTrustDataSnapshot(),
  triggerPolicy: {
    ...createDefaultTrustDataSnapshot().triggerPolicy,
    missingStateEnabled: true,
    simulationEnabled: true
  },
  helpers: [
    {
      id: 'h',
      displayName: '家人',
      relationship: '',
      notes: '',
      contactMethod: 'custom:value',
      contactMethods: [{ type: 'custom', value: 'value' }],
      status: 'archived',
      createdAt: now,
      updatedAt: now
    }
  ],
  items: [
    {
      id: 'i',
      title: '资料',
      kind: 'offline',
      summary: '取回资料',
      helperIds: ['missing', 'h'],
      status: 'active',
      createdAt: now,
      updatedAt: now
    }
  ]
};

function setup() {
  const db = openTestDatabase();
  const raw = new Map([
    [trustKey, JSON.stringify(legacy)],
    [reportKey, JSON.stringify({ lastReportedAt: now })],
    [welcomeKey, JSON.stringify({ hasSeenWelcome: true })],
    ['skin', 'untouched']
  ]);
  const storage = {
    getItem: async (key: string) => raw.get(key) ?? null,
    multiRemove: jest.fn(async (keys: string[]) => {
      keys.forEach(key => raw.delete(key));
    })
  };
  const publish = jest.fn();
  const open = () => createPlanRepository(async () => db, storage, publish);
  return { db, raw, storage, publish, open };
}

test('imports ordered archived and dangling associations, pauses both old switches and keeps the actual report', async () => {
  const { open, raw } = setup();
  const state = await open().readPlan();
  expect(state.snapshot.helpers).toEqual(legacy.helpers);
  expect(state.snapshot.items).toEqual(legacy.items);
  expect(state.snapshot.triggerPolicy).toMatchObject({
    confirmed: false,
    missingStateEnabled: false,
    legacyReminderEnabled: true,
    simulationEnabled: false
  });
  expect(state.device).toEqual({
    hasSeenWelcome: true,
    lastReportedAt: now,
    anchorDay: null
  });
  expect([...raw.keys()]).toEqual(['skin']);
  expect(await open().readPlan()).toEqual(state);
});

test.each([
  [trustKey, '{'],
  [trustKey, JSON.stringify({ ...legacy, schemaVersion: 2 })],
  [
    trustKey,
    JSON.stringify({ ...legacy, items: [...legacy.items, ...legacy.items] })
  ],
  [
    trustKey,
    JSON.stringify({
      ...legacy,
      helpers: [{ ...legacy.helpers[0], contactMethods: [{}] }]
    })
  ],
  [reportKey, '{"lastReportedAt":"bad"}'],
  [welcomeKey, '{"hasSeenWelcome":"false"}']
])(
  'leaves all raw values intact on invalid legacy input',
  async (key, value) => {
    const { open, raw, publish } = setup();
    raw.set(key, value);
    const before = [...raw.entries()];
    await expect(open().readPlan()).rejects.toThrow();
    expect([...raw.entries()]).toEqual(before);
    expect(publish).not.toHaveBeenCalled();
  }
);

test('retries after a rolled back migration and cleans keys after a post-commit interruption without replaying old data', async () => {
  const { db, raw, storage, open } = setup();
  const run = db.runAsync;
  const fixture = jest
    .spyOn(db, 'runAsync')
    .mockImplementation(async (sql, ...args) => {
      if (sql.includes('INSERT INTO helper_methods'))
        throw new Error('interrupted');
      return run(sql, ...args);
    });
  const repo = open();
  await expect(repo.readPlan()).rejects.toThrow('interrupted');
  expect(raw.has(trustKey)).toBe(true);
  fixture.mockRestore();
  storage.multiRemove.mockRejectedValueOnce(new Error('interrupted cleanup'));
  const initial = await repo.readPlan();
  expect(initial.snapshot.items).toHaveLength(1);
  raw.set(trustKey, '{');
  expect(await open().readPlan()).toEqual(initial);
  expect(raw.has(trustKey)).toBe(false);
});

test('orders overlapping updates, rejects stale revisions, and rolls back a partially written change without publishing', async () => {
  const { db, open, publish } = setup();
  const repo = open();
  const first = await repo.readPlan();
  await Promise.all([
    repo.changePlan(state => ({
      ...state,
      snapshot: {
        ...state.snapshot,
        helpers: state.snapshot.helpers.map(h => ({ ...h, notes: 'first' }))
      }
    })),
    repo.changePlan(state => ({
      ...state,
      snapshot: {
        ...state.snapshot,
        items: state.snapshot.items.map(i => ({ ...i, status: 'archived' }))
      }
    }))
  ]);
  await expect(repo.changePlan(state => state, first.revision)).rejects.toThrow(
    'plan-revision-conflict'
  );
  const committed = await repo.readPlan();
  expect(committed.snapshot.helpers[0].notes).toBe('first');
  expect(committed.snapshot.items[0].status).toBe('archived');
  await db.execAsync(
    "CREATE TRIGGER fail_revision BEFORE UPDATE ON plan_meta BEGIN SELECT RAISE(ABORT, 'failed save'); END"
  );
  publish.mockClear();
  await expect(
    repo.changePlan(state => ({
      ...state,
      snapshot: { ...state.snapshot, items: [] }
    }))
  ).rejects.toThrow('failed save');
  expect(publish).not.toHaveBeenCalled();
  expect(await repo.readPlan()).toEqual(committed);
});

test('writes only the changed row when editing a different item', async () => {
  const { db, open } = setup();
  const repo = open();
  await repo.readPlan();
  await db.execAsync(
    "CREATE TRIGGER protect_helper BEFORE UPDATE ON helpers BEGIN SELECT RAISE(ABORT, 'rewritten'); END"
  );
  const changed = await repo.changePlan(state => ({
    ...state,
    snapshot: {
      ...state.snapshot,
      items: state.snapshot.items.map(i => ({
        ...i,
        fileClue: 'second drawer'
      }))
    }
  }));
  expect(changed.snapshot.items[0].fileClue).toBe('second drawer');
  expect((await open().readPlan()).snapshot.items[0].fileClue).toBe(
    'second drawer'
  );
});
