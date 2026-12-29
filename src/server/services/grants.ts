import { randomUUID } from 'node:crypto';
import type { Db } from '../db/database';
import type { GrantView } from '../../shared/contracts';

/**
 * Grant = instruksi terverifikasi dari server ("beri ikan X seberat Y"). Klien mengambilnya
 * saat masuk dan menerapkannya ke save lokal, lalu menandainya diklaim. Klaim atomik di database
 * memastikan satu grant tidak pernah diterapkan dua kali walau dua tab terbuka.
 */
export async function createFishGrant(
  db: Db,
  input: { accountId: number; speciesId: string; weight: number; createdBy: number },
  now = new Date(),
): Promise<GrantView> {
  const id = randomUUID();
  await db.query(
    'INSERT INTO grants (id, account_id, kind, species_id, weight, created_by, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)',
    [id, input.accountId, 'fish', input.speciesId, input.weight, input.createdBy, now],
  );
  return { id, kind: 'fish', speciesId: input.speciesId, weight: input.weight, createdAt: now.toISOString() };
}

export async function pendingGrants(db: Db, accountId: number): Promise<GrantView[]> {
  const rows = await db.query<{ id: string; kind: 'fish'; species_id: string; weight: number; created_at: Date }>(
    'SELECT id, kind, species_id, weight, created_at FROM grants WHERE account_id = $1 AND claimed_at IS NULL ORDER BY created_at LIMIT 50',
    [accountId],
  );
  return rows.map((r) => ({ id: r.id, kind: r.kind, speciesId: r.species_id, weight: Number(r.weight), createdAt: new Date(r.created_at).toISOString() }));
}

/** Mengembalikan grant jika klaim berhasil; null jika sudah diklaim atau bukan milik akun ini. */
export async function claimGrant(db: Db, accountId: number, grantId: string, now = new Date()): Promise<GrantView | null> {
  const rows = await db.query<{ id: string; kind: 'fish'; species_id: string; weight: number; created_at: Date }>(
    `UPDATE grants SET claimed_at = $3 WHERE id = $1 AND account_id = $2 AND claimed_at IS NULL
     RETURNING id, kind, species_id, weight, created_at`,
    [grantId, accountId, now],
  );
  const r = rows[0];
  if (!r) return null;
  return { id: r.id, kind: r.kind, speciesId: r.species_id, weight: Number(r.weight), createdAt: new Date(r.created_at).toISOString() };
}
