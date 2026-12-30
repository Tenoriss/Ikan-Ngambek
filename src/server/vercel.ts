import type { IncomingMessage, ServerResponse } from 'node:http';
import { loadConfig } from './config';
import { openDatabase, type Db } from './db/database';
import { SCHEMA_SQL } from './db/schema';
import { createApp } from './http/app';

/**
 * Handler serverless Vercel untuk seluruh /api/*. Dibundel satu file oleh `npm run build:api`
 * (server-dist/handler.mjs) lalu dipanggil dari api/[...path].js. Bundel diperlukan karena
 * Vercel tidak menyertakan impor relatif src/server/* ke dalam fungsi.
 * Inisialisasi (koneksi + skema) hanya sekali per instans.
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
