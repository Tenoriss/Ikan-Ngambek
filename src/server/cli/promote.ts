/**
 * Mengatur role akun. Satu-satunya cara membuat ADMIN: tidak ada akun admin bawaan atau kredensial di kode.
 * Usage: npm run admin:promote -- <username> [PLAYER|ADMIN]
 * Mengubah database yang dikonfigurasi IKAN_DB_PATH. Jangan jalankan terhadap produksi tanpa izin.
 */
import { loadConfig } from '../config';
import { openDatabase } from '../db/database';
import { SCHEMA_SQL } from '../db/schema';
import { recordAudit } from '../services/audit';

async function main(): Promise<void> {
  const [username, roleArg = 'ADMIN'] = process.argv.slice(2);
  if (!username) throw new Error('Pemakaian: npm run admin:promote -- <username> [ADMIN|PLAYER]');
  if (roleArg !== 'ADMIN' && roleArg !== 'PLAYER') throw new Error('Role harus ADMIN atau PLAYER');
  const db = await openDatabase(loadConfig().databasePath);
  await db.exec(SCHEMA_SQL);
  const rows = await db.query<{ id: number; username: string; role: string }>('SELECT id, username, role FROM accounts WHERE lower(username) = lower($1)', [username]);
  const account = rows[0];
  if (!account) throw new Error(`Akun "${username}" belum terdaftar. Daftar lewat game terlebih dahulu.`);
  await db.query('UPDATE accounts SET role = $2 WHERE id = $1', [account.id, roleArg]);
  await recordAudit(db, { actor: null, action: 'cli.set_role', target: String(account.id), details: { username: account.username, from: account.role, to: roleArg }, ip: 'cli' });
  console.log(`[cli] ${account.username}: ${account.role} -> ${roleArg}`);
  await db.close();
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
