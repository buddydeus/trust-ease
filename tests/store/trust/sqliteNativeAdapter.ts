import type { DatabaseSync } from 'node:sqlite';

const sqlite = process.getBuiltinModule(
  'node:sqlite'
) as typeof import('node:sqlite');

export const openTestDatabase = () => {
  const connection: DatabaseSync = new sqlite.DatabaseSync(':memory:');
  return {
    async execAsync(source: string) {
      connection.exec(source);
    },
    async runAsync(source: string, ...args: (string | number | null)[]) {
      return connection.prepare(source).run(...args);
    },
    async getAllAsync<T>(source: string, ...args: (string | number | null)[]) {
      return connection.prepare(source).all(...args) as T[];
    },
    async withTransactionAsync(run: () => Promise<void>) {
      connection.exec('BEGIN');
      try {
        await run();
        connection.exec('COMMIT');
      } catch (error) {
        connection.exec('ROLLBACK');
        throw error;
      }
    }
  };
};

export const openDatabaseAsync = async () => openTestDatabase();
