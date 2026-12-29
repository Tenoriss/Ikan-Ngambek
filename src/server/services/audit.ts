import type { Db } from '../db/database';

export interface AuditEntry {
  actor: { id: number; username: string } | null;
  action: string;
  target?: string | null;
  details?: Record<string, unknown>;
  ip?: string | null;
}

/** Semua tindakan admin dan dev yang sensitif wajib memanggil fungsi ini. */
export async function recordAudit(db: Db, entry: AuditEntry): Promise<void> {
  await db.query(
    'INSERT INTO audit_logs (actor_account_id, actor_username, action, target, details, ip) VALUES ($1, $2, $3, $4, $5::jsonb, $6)',
    [entry.actor?.id ?? null, entry.actor?.username ?? null, entry.action, entry.target ?? null, JSON.stringify(entry.details ?? {}), entry.ip ?? null],
  );
}
