import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { PGlite } from '@electric-sql/pglite';

/**
 * Antarmuka database kecil. Implementasinya PostgreSQL (PGlite = PostgreSQL 17 dalam WASM).
 * Produksi dengan server PostgreSQL terpisah cukup mengganti implementasi ini dengan driver `pg`.
 */
export interface Db {
  query<T extends Record<string, unknown> = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  exec(sql: string): Promise<void>;
  close(): Promise<void>;
}

export async function openDatabase(location: string): Promise<Db> {
  if (location !== 'memory') await mkdir(dirname(location), { recursive: true });
  const pg = new PGlite(location === 'memory' ? 'memory://' : location);
  await pg.waitReady;
  return {
    async query<T extends Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
      const result = await pg.query<T>(sql, params);
      return result.rows;
    },
    async exec(sql: string): Promise<void> {
      await pg.exec(sql);
    },
    async close(): Promise<void> {
      await pg.close();
    },
  };
}
