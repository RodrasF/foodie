import type { SQLiteDatabase } from 'expo-sqlite';

export type SqlBindValue = string | number | null | Uint8Array;

export interface SqlRunResult {
  changes: number;
  lastInsertRowId: number;
}

export interface SqlDriver {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params?: SqlBindValue[]): Promise<SqlRunResult>;
  getFirstAsync<T>(source: string, params?: SqlBindValue[]): Promise<T | null>;
  getAllAsync<T>(source: string, params?: SqlBindValue[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export function createExpoSqlDriver(db: SQLiteDatabase): SqlDriver {
  return {
    execAsync: (source) => db.execAsync(source),
    runAsync: async (source, params = []) => {
      const result = await db.runAsync(source, params);
      return {
        changes: result.changes,
        lastInsertRowId: result.lastInsertRowId,
      };
    },
    getFirstAsync: <T>(source: string, params: SqlBindValue[] = []) =>
      db.getFirstAsync<T>(source, params),
    getAllAsync: <T>(source: string, params: SqlBindValue[] = []) =>
      db.getAllAsync<T>(source, params),
    withTransactionAsync: (task) => db.withTransactionAsync(task),
  };
}
