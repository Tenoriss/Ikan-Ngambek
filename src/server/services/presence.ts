import type { Db } from '../db/database';
import { LOCATION_ORDER, LOCATIONS } from '../../game/config/locations';
import { PRESENCE_TTL_MS, ROOMS_PER_LOCATION, type Role } from '../../shared/contracts';
import type { LocationId } from '../../game/types';
import { conflict } from '../http/errors';

export type PresenceRow = {
  account_id: number;
  username: string;
  role: Role;
  scene: 'home' | 'fishing';
  location_id: string | null;
  room_id: string | null;
  last_seen: Date;
};

export function roomIdFor(locationId: LocationId, index: number): string {
  return `${locationId}-${index}`;
}

/** Semua room yang ada: setiap lokasi memiliki ROOMS_PER_LOCATION instans. */
export function allRoomIds(): { id: string; locationId: LocationId }[] {
  const out: { id: string; locationId: LocationId }[] = [];
  for (const locationId of LOCATION_ORDER) {
    for (let i = 1; i <= ROOMS_PER_LOCATION; i++) out.push({ id: roomIdFor(locationId, i), locationId });
  }
  return out;
}

export function parseRoom(roomId: string): { locationId: LocationId; index: number } | null {
  const match = /^([a-z_]+)-([1-9])$/.exec(roomId);
  if (!match) return null;
  const locationId = match[1] as LocationId;
  if (!LOCATION_ORDER.includes(locationId)) return null;
  const index = Number(match[2]);
  if (index > ROOMS_PER_LOCATION) return null;
  return { locationId, index };
}

export async function activePresence(db: Db, now = new Date()): Promise<PresenceRow[]> {
  return db.query<PresenceRow>(
    `SELECT p.account_id, a.username, a.role, p.scene, p.location_id, p.room_id, p.last_seen
       FROM presence p JOIN accounts a ON a.id = p.account_id
      WHERE p.last_seen > $1
      ORDER BY p.last_seen DESC`,
    [new Date(now.getTime() - PRESENCE_TTL_MS)],
  );
}

/**
 * Heartbeat pemain. Di rumah tidak ada room. Di lokasi, pemain diberi room dengan penghuni
 * paling sedikit; room yang sudah ditempati tetap dipertahankan selama pemain masih di lokasi yang sama.
 */
export async function heartbeat(
  db: Db,
  account: { id: number },
  scene: 'home' | 'fishing',
  locationId: LocationId | null,
  now = new Date(),
): Promise<{ scene: 'home' | 'fishing'; locationId: LocationId | null; roomId: string | null }> {
  if (scene === 'home' || !locationId) {
    await upsertPresence(db, account.id, 'home', null, null, now);
    return { scene: 'home', locationId: null, roomId: null };
  }
  if (!LOCATIONS[locationId]) throw new Error('lokasi tidak dikenal');

  const current = await db.query<{ location_id: string | null; room_id: string | null }>(
    'SELECT location_id, room_id FROM presence WHERE account_id = $1',
    [account.id],
  );
  const cur = current[0];
  if (cur && cur.location_id === locationId && cur.room_id) {
    await upsertPresence(db, account.id, 'fishing', locationId, cur.room_id, now);
    return { scene: 'fishing', locationId, roomId: cur.room_id };
  }

  const occupancy = await roomOccupancy(db, now, account.id);
  const candidates = Array.from({ length: ROOMS_PER_LOCATION }, (_, i) => roomIdFor(locationId, i + 1));
  const roomId = candidates.reduce((best, id) => ((occupancy.get(id) ?? 0) < (occupancy.get(best) ?? 0) ? id : best));
  await upsertPresence(db, account.id, 'fishing', locationId, roomId, now);
  return { scene: 'fishing', locationId, roomId };
}

/** Room hopping (DEV): memindahkan pemain ke room lain di lokasi yang sama. */
export async function hopRoom(db: Db, accountId: number, roomId: string, now = new Date()): Promise<string> {
  const parsed = parseRoom(roomId);
  if (!parsed) throw conflict('Room tidak dikenal');
  const current = await db.query<{ scene: string; location_id: string | null }>(
    'SELECT scene, location_id FROM presence WHERE account_id = $1',
    [accountId],
  );
  if (current[0]?.scene !== 'fishing' || !current[0].location_id) throw conflict('Masuk ke lokasi memancing dulu sebelum pindah room');
  if (current[0].location_id !== parsed.locationId) throw conflict('Room harus berada di lokasi yang sama');
  await upsertPresence(db, accountId, 'fishing', parsed.locationId, roomId, now);
  return roomId;
}

async function upsertPresence(db: Db, accountId: number, scene: 'home' | 'fishing', locationId: string | null, roomId: string | null, now: Date) {
  await db.query(
    `INSERT INTO presence (account_id, scene, location_id, room_id, last_seen) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (account_id) DO UPDATE SET scene = EXCLUDED.scene, location_id = EXCLUDED.location_id,
       room_id = EXCLUDED.room_id, last_seen = EXCLUDED.last_seen`,
    [accountId, scene, locationId, roomId, now],
  );
}

async function roomOccupancy(db: Db, now: Date, excludeAccountId: number): Promise<Map<string, number>> {
  const rows = await db.query<{ room_id: string; n: number }>(
    `SELECT room_id, count(*)::int AS n FROM presence
      WHERE room_id IS NOT NULL AND last_seen > $1 AND account_id <> $2 GROUP BY room_id`,
    [new Date(now.getTime() - PRESENCE_TTL_MS), excludeAccountId],
  );
  return new Map(rows.map((r) => [r.room_id, r.n]));
}

