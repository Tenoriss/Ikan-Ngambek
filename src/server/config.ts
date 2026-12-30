import { resolve } from 'node:path';

export interface ServerConfig {
  port: number;
  /** Lokasi data PGlite (folder), atau `memory` untuk tes. */
  databasePath: string;
  /** Folder build frontend yang disajikan saat produksi (opsional). */
  distDir: string | null;
  /** URL PostgreSQL (mis. Supabase). Jika ada, dipakai sebagai ganti PGlite lokal. */
  databaseUrl: string | null;
  /** Atur ke `1` di balik HTTPS agar cookie sesi hanya dikirim lewat TLS. */
  cookieSecure: boolean;
}

/** Membaca konfigurasi dari environment. Tidak ada kredensial di kode. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const port = Number(env.PORT ?? 8787);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT tidak valid');
  return {
    port,
    databasePath: env.IKAN_DB_PATH ?? resolve(process.cwd(), '.data/pgdata'),
    distDir: env.IKAN_DIST_DIR ?? null,
    databaseUrl: env.DATABASE_URL?.trim() || null,
    cookieSecure: env.COOKIE_SECURE === '1',
  };
}
