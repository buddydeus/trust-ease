import type { IPlanState } from './database';
import type { BindValue, IPlanDatabase } from './databaseSchema';
import type { ILocalTriggerPolicy, ITrustedHelper, ITrustItem } from './types';

interface IHelperRow extends Omit<ITrustedHelper, 'contactMethods'> {
  hasMethods: number;
}
interface IItemRow extends Omit<ITrustItem, 'fileClue' | 'helperIds'> {
  fileClue: string | null;
}
interface IPolicyRow {
  checkInIntervalDays: number;
  missedCheckInThreshold: number;
  updatedAt: string | null;
  confirmed: number | null;
  legacyReminderEnabled: number | null;
  legacySimulationEnabled: number | null;
}
interface IDeviceRow {
  hasSeenWelcome: number;
  lastReportedAt: string | null;
  anchorDay: string | null;
  reminderEnabled: number;
}

function groupValues<Row, Value>(
  rows: Row[],
  key: (row: Row) => string,
  value: (row: Row) => Value
): Map<string, Value[]> {
  const groups = new Map<string, Value[]>();
  for (const row of rows) {
    const id = key(row);
    const values = groups.get(id);
    if (values) values.push(value(row));
    else groups.set(id, [value(row)]);
  }
  return groups;
}

export const readRows = async (db: IPlanDatabase): Promise<IPlanState> => {
  const [meta] = await db.getAllAsync<{
    revision: number;
    updatedAt: string | null;
  }>('SELECT revision,updatedAt FROM plan_meta WHERE id=1');
  const [policy] = await db.getAllAsync<IPolicyRow>(
    'SELECT checkInIntervalDays,missedCheckInThreshold,updatedAt,confirmed,legacyReminderEnabled,legacySimulationEnabled FROM plan_policy WHERE id=1'
  );
  const [device] = await db.getAllAsync<IDeviceRow>(
    'SELECT hasSeenWelcome,lastReportedAt,anchorDay,reminderEnabled FROM device_state WHERE id=1'
  );
  if (!meta || !policy || !device) throw new Error('incomplete-plan-database');
  const itemRows = await db.getAllAsync<IItemRow>(
    'SELECT id,title,kind,summary,fileClue,status,createdAt,updatedAt FROM items ORDER BY position'
  );
  const helperRows = await db.getAllAsync<IHelperRow>(
    'SELECT id,displayName,relationship,notes,contactMethod,hasMethods,status,createdAt,updatedAt FROM helpers ORDER BY position'
  );
  const associations = await db.getAllAsync<{
    itemId: string;
    helperId: string;
  }>(
    'SELECT itemId,helperId,position FROM item_helpers UNION ALL SELECT itemId,helperId,position FROM unresolved_item_helpers ORDER BY itemId,position'
  );
  const methods = await db.getAllAsync<{
    helperId: string;
    type: string;
    value: string;
  }>(
    'SELECT helperId,type,value FROM helper_methods ORDER BY helperId,position'
  );
  const assigned = groupValues(
    associations,
    r => r.itemId,
    r => r.helperId
  );
  const contacts = groupValues(
    methods,
    r => r.helperId,
    ({ type, value }) => ({ type, value })
  );
  const {
    confirmed,
    legacyReminderEnabled,
    legacySimulationEnabled,
    ...values
  } = policy;
  return {
    revision: meta.revision,
    device: {
      hasSeenWelcome: Boolean(device.hasSeenWelcome),
      anchorDay: device.anchorDay,
      lastReportedAt: device.lastReportedAt
    },
    snapshot: {
      schemaVersion: 1,
      updatedAt: meta.updatedAt,
      triggerPolicy: {
        ...values,
        missingStateEnabled: Boolean(device.reminderEnabled),
        simulationEnabled: false,
        ...(confirmed === null ? {} : { confirmed: Boolean(confirmed) }),
        ...(legacyReminderEnabled === null
          ? {}
          : { legacyReminderEnabled: Boolean(legacyReminderEnabled) }),
        ...(legacySimulationEnabled === null
          ? {}
          : { legacySimulationEnabled: Boolean(legacySimulationEnabled) })
      },
      items: itemRows.map(({ fileClue, ...item }) => ({
        ...item,
        ...(fileClue === null ? {} : { fileClue }),
        helperIds: assigned.get(item.id) ?? []
      })),
      helpers: helperRows.map(({ hasMethods, ...helper }) => ({
        ...helper,
        ...(hasMethods ? { contactMethods: contacts.get(helper.id) ?? [] } : {})
      }))
    }
  };
};

const flag = (value?: boolean): number | null =>
  value === void 0 ? null : Number(value);
const equal = (a: unknown, b: unknown): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

async function upsert(
  db: IPlanDatabase,
  table: string,
  fields: Record<string, BindValue>
): Promise<void> {
  // Table and column names only come from the fixed row definitions below.
  const columns = Object.keys(fields);
  const values = columns.map(() => '?').join(',');
  const updates = columns
    .filter(name => name !== 'id')
    .map(name => `${name}=excluded.${name}`)
    .join(',');
  await db.runAsync(
    `INSERT INTO ${table} (${columns.join(',')}) VALUES (${values}) ON CONFLICT(id) DO UPDATE SET ${updates}`,
    ...Object.values(fields)
  );
}

const itemFields = (
  {
    id,
    title,
    kind,
    summary,
    fileClue,
    status,
    createdAt,
    updatedAt
  }: ITrustItem,
  position: number
) => ({
  id,
  position,
  title,
  kind,
  summary,
  fileClue: fileClue ?? null,
  status,
  createdAt,
  updatedAt
});
const helperFields = (
  {
    id,
    displayName,
    relationship,
    notes,
    contactMethod,
    contactMethods,
    status,
    createdAt,
    updatedAt
  }: ITrustedHelper,
  position: number
) => ({
  id,
  position,
  displayName,
  relationship,
  notes,
  contactMethod,
  hasMethods: Number(contactMethods !== void 0),
  status,
  createdAt,
  updatedAt
});
const policyFields = (policy: ILocalTriggerPolicy) => ({
  id: 1,
  checkInIntervalDays: policy.checkInIntervalDays,
  missedCheckInThreshold: policy.missedCheckInThreshold,
  updatedAt: policy.updatedAt,
  confirmed: flag(policy.confirmed),
  legacyReminderEnabled: flag(policy.legacyReminderEnabled),
  legacySimulationEnabled: flag(policy.legacySimulationEnabled)
});
const deviceFields = (state: IPlanState) => ({
  id: 1,
  hasSeenWelcome: Number(state.device.hasSeenWelcome),
  lastReportedAt: state.device.lastReportedAt,
  anchorDay: state.device.anchorDay,
  reminderEnabled: Number(state.snapshot.triggerPolicy.missingStateEnabled)
});

function indexById<T extends { id: string }>(records: T[]) {
  const ids = new Map(
    records.map((row, position) => [row.id, { row, position }])
  );
  if (ids.size !== records.length) throw new Error('duplicate-plan-id');
  return ids;
}

export const writeRows = async (
  db: IPlanDatabase,
  before: IPlanState | null,
  after: IPlanState
): Promise<void> => {
  const oldHelpers = indexById(before?.snapshot.helpers ?? []);
  const oldItems = indexById(before?.snapshot.items ?? []);
  const helpers = indexById(after.snapshot.helpers);
  const items = indexById(after.snapshot.items);
  for (const [id, { row, position }] of helpers) {
    const old = oldHelpers.get(id);
    const fields = helperFields(row, position);
    if (!old || !equal(fields, helperFields(old.row, old.position)))
      await upsert(db, 'helpers', fields);
    if (!equal(row.contactMethods, old?.row.contactMethods)) {
      await db.runAsync('DELETE FROM helper_methods WHERE helperId=?', id);
      for (const [index, method] of (row.contactMethods ?? []).entries()) {
        await db.runAsync(
          'INSERT INTO helper_methods (helperId,position,type,value) VALUES (?,?,?,?)',
          id,
          index,
          method.type,
          method.value
        );
      }
    }
  }
  for (const [id, { row, position }] of items) {
    const old = oldItems.get(id);
    const fields = itemFields(row, position);
    if (!old || !equal(fields, itemFields(old.row, old.position)))
      await upsert(db, 'items', fields);
    const changedTargets = row.helperIds.some(
      helperId => oldHelpers.has(helperId) !== helpers.has(helperId)
    );
    if (!equal(row.helperIds, old?.row.helperIds) || changedTargets) {
      await db.runAsync('DELETE FROM item_helpers WHERE itemId=?', id);
      await db.runAsync(
        'DELETE FROM unresolved_item_helpers WHERE itemId=?',
        id
      );
      for (const [index, helperId] of row.helperIds.entries()) {
        const table = helpers.has(helperId)
          ? 'item_helpers'
          : 'unresolved_item_helpers';
        await db.runAsync(
          `INSERT INTO ${table} (itemId,helperId,position) VALUES (?,?,?)`,
          id,
          helperId,
          index
        );
      }
    }
  }
  for (const id of oldItems.keys())
    if (!items.has(id)) await db.runAsync('DELETE FROM items WHERE id=?', id);
  for (const id of oldHelpers.keys())
    if (!helpers.has(id))
      await db.runAsync('DELETE FROM helpers WHERE id=?', id);
  const policy = policyFields(after.snapshot.triggerPolicy);
  if (!before || !equal(policy, policyFields(before.snapshot.triggerPolicy)))
    await upsert(db, 'plan_policy', policy);
  const device = deviceFields(after);
  if (!before || !equal(device, deviceFields(before)))
    await upsert(db, 'device_state', device);
  await db.runAsync(
    'UPDATE plan_meta SET revision=?, updatedAt=? WHERE id=1',
    after.revision,
    after.snapshot.updatedAt
  );
};
