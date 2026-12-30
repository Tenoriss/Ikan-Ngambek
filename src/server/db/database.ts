import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';

/**
 * Antarmuka database kecil. Implementasinya PostgreSQL (PGlite = PostgreSQL 17 dalam WASM).
 * Produksi dengan server PostgreSQL terpisah cukup mengganti implementasi ini dengan driver `pg`.
 */
export interface Db {
  query<T extends Record<string, unknown> = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  exec(sql: string): Promise<void>;
  close(): Promise<void>;
}

/** Database PostgreSQL sungguhan (Supabase/Vercel). Pool kecil: fungsi serverless tidak perlu banyak koneksi. */
export async function openPostgres(url: string): Promise<Db> {
  const local = /localhost|127\.0\.0\.1/.test(url);
  const pool = new pg.Pool({ connectionString: url, max: 3, ssl: local ? false : { rejectUnauthorized: false } });
  return {
    async query<T extends Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
      const result = await pool.query(sql, params);
      return result.rows as T[];
    },
    async exec(sql: string): Promise<void> {
      await pool.query(sql);
    },
    async close(): Promise<void> {
      await pool.end();
    },
  };
}

export async function openDatabase(location: string): Promise<Db> {
  if (/^postgres(ql)?:\/\//.test(location)) return openPostgres(location);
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
