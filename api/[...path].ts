import type { IncomingMessage, ServerResponse } from 'node:http';
import { loadConfig } from '../src/server/config';
import { openDatabase, type Db } from '../src/server/db/database';
import { SCHEMA_SQL } from '../src/server/db/schema';
import { createApp } from '../src/server/http/app';

/**
 * Fungsi serverless Vercel untuk seluruh /api/*. Frontend statis dilayani Vercel dari dist/.
 * Database: DATABASE_URL (Postgres/Supabase). Inisialisasi (koneksi + skema) hanya sekali per instans.
 */
type App = ReturnType<typeof createApp>;
let ready: Promise<{ app: App; db: Db }> | null = null;

function boot(): Promise<{ app: App; db: Db }> {
  if (!ready) {
    ready = (async () => {
      const config = loadConfig();
      if (!config.databaseUrl) throw new Error('DATABASE_URL belum diatur di Vercel');
      const db = await openDatabase(config.databaseUrl);
      await db.exec(SCHEMA_SQL);
      return { app: createApp({ db, config }), db };
    })();
    ready.catch(() => {
      ready = null; // coba ulang pada permintaan berikutnya
    });
  }
  return ready;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const { app } = await boot();
    await app.handle(req, res);
  } catch (err) {
    console.error('[api] gagal', err);
    if (!res.headersSent) {
      res.statusCode = 503;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    }
    res.end(JSON.stringify({ error: 'unavailable', message: 'Server belum siap. Coba lagi sebentar.' }));
  }
}
