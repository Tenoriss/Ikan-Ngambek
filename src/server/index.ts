import { createServer } from 'node:http';
import { loadConfig } from './config';
import { openDatabase } from './db/database';
import { SCHEMA_SQL } from './db/schema';
import { createApp } from './http/app';

/** Entry point server. Dijalankan dengan `npm run server` (tsx). */
async function main(): Promise<void> {
  const config = loadConfig();
  const db = await openDatabase(config.databaseUrl ?? config.databasePath);
  await db.exec(SCHEMA_SQL);
  const app = createApp({ db, config });
  const server = createServer((req, res) => {
    void app.handle(req, res);
  });
  server.listen(config.port, '0.0.0.0', () => {
    console.log(`[server] fishingKampung API berjalan di port ${config.port} (db: ${config.databasePath})`);
  });
  const shutdown = async () => {
    server.close();
    await db.close();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

main().catch((err: unknown) => {
  console.error('[server] gagal start', err);
  process.exit(1);
});
