import { DatabaseSync } from 'node:sqlite';

import type { SqlBindValue, SqlDriver, SqlRunResult } from './driver';

export interface TestSqlDriver extends SqlDriver {
  close(): void;
}

/**
 * In-memory SQLite driver backed by Node's built-in `node:sqlite`.
 * Runs real SQL migrations, foreign keys, transactions, and FTS5 queries in Jest.
 */
export function createInMemorySqlDriver(): TestSqlDriver {
  const db = new DatabaseSync(':memory:');
  let inTransaction = false;

  return {
    async execAsync(source: string): Promise<void> {
      db.exec(source);
    },

    async runAsync(
      source: string,
      params: SqlBindValue[] = [],
    ): Promise<SqlRunResult> {
      const stmt = db.prepare(source);
      const result = stmt.run(...params);
      return {
        changes: Number(result.changes),
        lastInsertRowId: Number(result.lastInsertRowid),
      };
    },

    async getFirstAsync<T>(
      source: string,
      params: SqlBindValue[] = [],
    ): Promise<T | null> {
      const stmt = db.prepare(source);
      const row = stmt.get(...params);
      return row ? (Object.assign({}, row) as T) : null;
    },

    async getAllAsync<T>(
      source: string,
      params: SqlBindValue[] = [],
    ): Promise<T[]> {
      const stmt = db.prepare(source);
      const rows = stmt.all(...params);
      return rows.map((row) => Object.assign({}, row) as T);
    },

    async withTransactionAsync(task: () => Promise<void>): Promise<void> {
      if (inTransaction) {
        await task();
        return;
      }
      inTransaction = true;
      db.exec('BEGIN IMMEDIATE');
      try {
        await task();
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      } finally {
        inTransaction = false;
      }
    },

    close(): void {
      db.close();
    },
  };
}
