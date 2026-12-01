import { readRows, writeRows } from './databaseRows';
import { type IPlanDatabase, schema } from './databaseSchema';
import {
  type ILegacyStorage,
  legacyKeys,
  readMigrationSource
} from './migration';
import type { ITrustDataSnapshot } from './types';

export interface IPlanState {
  snapshot: ITrustDataSnapshot;
  device: {
    hasSeenWelcome: boolean;
    lastReportedAt: string | null;
    anchorDay: string | null;
  };
  revision: number;
}

export class PlanRevisionConflictError extends Error {
  constructor() {
    super('plan-revision-conflict');
    this.name = 'PlanRevisionConflictError';
  }
}

// SQLite and the legacy blob produce objects with different key ordering.
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, entry: unknown) => {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry))
      return entry;
    return Object.fromEntries(
      Object.entries(entry).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    );
  });
}

function freeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) freeze(child);
  }
  return value;
}

async function initialize(
  db: IPlanDatabase,
  legacy: ILegacyStorage
): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON');
  const [{ user_version: version }] = await db.getAllAsync<{
    user_version: number;
  }>('PRAGMA user_version');
  if (version > 1) throw new Error('unsupported-plan-database-version');
  if (version === 0) await db.withTransactionAsync(() => db.execAsync(schema));
  const [meta] = await db.getAllAsync<{
    migrated: number;
    cleanupPending: number;
  }>('SELECT migrated,cleanupPending FROM plan_meta WHERE id=1');
  if (!meta) throw new Error('incomplete-plan-database');
  if (!meta.migrated) {
    const imported = await readMigrationSource(legacy);
    await db.withTransactionAsync(async () => {
      const [current] = await db.getAllAsync<{ migrated: number }>(
        'SELECT migrated FROM plan_meta WHERE id=1'
      );
      if (current.migrated) return;
      await writeRows(db, null, imported);
      if (canonical(await readRows(db)) !== canonical(imported))
        throw new Error('legacy-migration-verification-failed');
      await db.runAsync(
        'UPDATE plan_meta SET migrated=1,cleanupPending=1 WHERE id=1'
      );
    });
  }
  if (!meta.migrated || meta.cleanupPending) {
    // The committed flag makes deletion idempotent after a crash between the two stores.
    try {
      await legacy.multiRemove(legacyKeys);
      await db.runAsync('UPDATE plan_meta SET cleanupPending=0 WHERE id=1');
    } catch {
      // The migrated database is usable. cleanupPending schedules another attempt at next launch.
    }
  }
}

export const createPlanRepository = (
  open: () => Promise<IPlanDatabase>,
  legacy: ILegacyStorage,
  publish: (state: IPlanState) => void
) => {
  let db: IPlanDatabase | undefined;
  let initialized = false;
  let queue: Promise<void> = Promise.resolve();

  function enqueue<T>(
    action: (connection: IPlanDatabase) => Promise<T>
  ): Promise<T> {
    const work = queue.then(async () => {
      db ??= await open();
      if (!initialized) {
        await initialize(db, legacy);
        initialized = true;
      }
      return action(db);
    });
    queue = work.then(
      () => void 0,
      () => void 0
    );
    return work;
  }

  async function transaction<T>(
    connection: IPlanDatabase,
    body: () => Promise<T>
  ): Promise<T> {
    let result!: T;
    await connection.withTransactionAsync(async () => {
      result = await body();
    });
    return result;
  }

  function readPlan(): Promise<IPlanState> {
    return enqueue(async connection => {
      const state = freeze(
        await transaction(connection, () => readRows(connection))
      );
      publish(state);
      return state;
    });
  }
  function changePlan(
    mutate: (current: IPlanState) => IPlanState,
    expectedRevision?: number
  ): Promise<IPlanState> {
    return enqueue(async connection => {
      const committed = await transaction(connection, async () => {
        const current = freeze(await readRows(connection));
        if (
          expectedRevision !== void 0 &&
          expectedRevision !== current.revision
        )
          throw new PlanRevisionConflictError();
        const next = mutate(current);
        if (next === current) return current;
        const revised = { ...next, revision: current.revision + 1 };
        await writeRows(connection, current, revised);
        return readRows(connection);
      });
      publish(freeze(committed));
      return committed;
    });
  }
  return { readPlan, changePlan };
};
