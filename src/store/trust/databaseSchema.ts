export type BindValue = number | string | null;

export interface IPlanDatabase {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, ...values: BindValue[]): Promise<unknown>;
  getAllAsync<T>(sql: string, ...values: BindValue[]): Promise<T[]>;
  withTransactionAsync(run: () => Promise<void>): Promise<void>;
}

export const schema = `
CREATE TABLE IF NOT EXISTS plan_meta (
  id INTEGER PRIMARY KEY CHECK(id = 1), revision INTEGER NOT NULL,
  updatedAt TEXT, migrated INTEGER NOT NULL DEFAULT 0, cleanupPending INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO plan_meta(id,revision) VALUES(1,0);
CREATE TABLE IF NOT EXISTS device_state (
  id INTEGER PRIMARY KEY CHECK(id = 1), hasSeenWelcome INTEGER NOT NULL,
  lastReportedAt TEXT, anchorDay TEXT, reminderEnabled INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS plan_policy (
  id INTEGER PRIMARY KEY CHECK(id = 1), checkInIntervalDays NUMERIC NOT NULL CHECK(checkInIntervalDays > 0),
  missedCheckInThreshold NUMERIC NOT NULL CHECK(missedCheckInThreshold > 0),
  confirmed INTEGER, legacyReminderEnabled INTEGER, legacySimulationEnabled INTEGER, updatedAt TEXT,
  CHECK (confirmed IS NOT 1 OR (typeof(checkInIntervalDays) = 'integer' AND typeof(missedCheckInThreshold) = 'integer'))
);
CREATE TABLE IF NOT EXISTS items (
  id TEXT PRIMARY KEY NOT NULL, position INTEGER NOT NULL, title TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('offline','online')), summary TEXT NOT NULL, fileClue TEXT,
  status TEXT NOT NULL CHECK(status IN ('active','archived')), createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS helpers (
  id TEXT PRIMARY KEY NOT NULL, position INTEGER NOT NULL, displayName TEXT NOT NULL,
  relationship TEXT NOT NULL, notes TEXT NOT NULL, contactMethod TEXT NOT NULL,
  hasMethods INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN ('active','archived')), createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS helper_methods (
  helperId TEXT NOT NULL REFERENCES helpers(id) ON DELETE CASCADE, position INTEGER NOT NULL,
  type TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY(helperId,position)
);
CREATE TABLE IF NOT EXISTS item_helpers (
  itemId TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  helperId TEXT NOT NULL REFERENCES helpers(id) ON DELETE CASCADE,
  position INTEGER NOT NULL, PRIMARY KEY(itemId,helperId)
);
CREATE TABLE IF NOT EXISTS unresolved_item_helpers (
  itemId TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  helperId TEXT NOT NULL, position INTEGER NOT NULL, PRIMARY KEY(itemId,helperId)
);
PRAGMA user_version = 1;
`;
