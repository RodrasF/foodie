import type { SqlDriver } from '../driver';
import { generateId } from '../id';

export interface OrderSourceRecord {
  id: string;
  name: string;
  isSystem: boolean;
  sortOrder: number;
}

interface RawOrderSourceRow {
  id: string;
  name: string;
  is_system: number;
  sort_order: number;
}

function mapOrderSource(row: RawOrderSourceRow): OrderSourceRecord {
  return {
    id: row.id,
    name: row.name,
    isSystem: row.is_system === 1,
    sortOrder: row.sort_order,
  };
}

export function createOrderSourceRepository(driver: SqlDriver) {
  return {
    async listAll(): Promise<OrderSourceRecord[]> {
      const rows = await driver.getAllAsync<RawOrderSourceRow>(
        'SELECT * FROM order_sources ORDER BY sort_order ASC, LOWER(name) ASC',
      );
      return rows.map(mapOrderSource);
    },

    async getById(id: string): Promise<OrderSourceRecord | null> {
      const row = await driver.getFirstAsync<RawOrderSourceRow>(
        'SELECT * FROM order_sources WHERE id = ?',
        [id],
      );
      return row ? mapOrderSource(row) : null;
    },

    async create(nameInput: string, sortOrder = 500): Promise<OrderSourceRecord> {
      const name = nameInput.trim();
      if (!name) {
        throw new Error('Order source name is required');
      }

      const id = generateId();
      await driver.runAsync(
        'INSERT INTO order_sources (id, name, is_system, sort_order) VALUES (?, ?, 0, ?)',
        [id, name, sortOrder],
      );

      return {
        id,
        name,
        isSystem: false,
        sortOrder,
      };
    },

    async delete(id: string): Promise<void> {
      const existing = await this.getById(id);
      if (!existing) {
        return;
      }
      if (existing.isSystem) {
        throw new Error('System order sources cannot be deleted');
      }
      await driver.runAsync('DELETE FROM order_sources WHERE id = ?', [id]);
    },
  };
}

export type OrderSourceRepository = ReturnType<typeof createOrderSourceRepository>;
