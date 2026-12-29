import { createHash, randomBytes } from 'node:crypto';
import type { Db } from '../db/database';
import { SESSION_TTL_DAYS, type Role } from '../../shared/contracts';

export interface SessionAccount {
  id: number;
  username: string;
  role: Role;
  banned: boolean;
}

/** Token mentah hanya ada di cookie klien; database menyimpan hash SHA-256-nya. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function createSession(db: Db, accountId: number, ip: string, userAgent: string, now = new Date()): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  const expires = new Date(now.getTime() + SESSION_TTL_DAYS * 24 * 3600_000);
  await db.query(
    'INSERT INTO sessions (token_hash, account_id, created_at, expires_at, ip, user_agent) VALUES ($1, $2, $3, $4, $5, $6)',
    [hashToken(token), accountId, now, expires, ip, userAgent.slice(0, 200)],
  );
  return token;
}

/** Mengembalikan akun hanya jika sesi belum kedaluwarsa. Role dibaca dari database setiap kali. */
export async function findSessionAccount(db: Db, token: string, now = new Date()): Promise<SessionAccount | null> {
  const rows = await db.query<{ id: number; username: string; role: Role; banned: boolean }>(
    `SELECT a.id, a.username, a.role, a.banned
       FROM sessions s JOIN accounts a ON a.id = s.account_id
      WHERE s.token_hash = $1 AND s.expires_at > $2`,
    [hashToken(token), now],
  );
  return rows[0] ?? null;
}

export async function deleteSession(db: Db, token: string): Promise<void> {
  await db.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
}

export async function deleteAccountSessions(db: Db, accountId: number): Promise<void> {
  await db.query('DELETE FROM sessions WHERE account_id = $1', [accountId]);
}
