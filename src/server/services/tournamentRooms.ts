import { randomBytes } from 'node:crypto';
import type { Db } from '../db/database';
import { ConflictError, HttpError, badRequest, conflict, notFound } from '../http/errors';
import {
  TOURNAMENT_SEED_LIMIT,
  TOURNAMENT_SPOTS,
  findTournamentFish,
} from '../../shared/tournamentFish';

/**
 * Room turnamen (server sebagai sumber kebenaran). Aturan dari brief:
 * - 2–20 pemain, durasi 5–7 menit.
 * - Admin tidak ikut mancing (admin tidak masuk daftar pemain).
 * - Skor = total berat tangkapan pemain di lokasi room selama room aktif. Seri: ikan terberat menang.
 * - Putus koneksi: join ulang ke room aktif yang sama mengembalikan keanggotaan yang sama (skor tetap).
 * Belum ada di sini: biaya koin, hadiah, tebaran ikan admin, dan pembatasan hadiah harian (menunggu saldo server).
 */

export const ROOM_MIN_PLAYERS = 2;
export const ROOM_MAX_PLAYERS = 20;
export const ROOM_MIN_MINUTES = 5;
export const ROOM_MAX_MINUTES = 7;

/** Huruf tanpa karakter membingungkan (0/O, 1/I/L). */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function generateRoomCode(random: (n: number) => Buffer = randomBytes): string {
  const bytes = random(6);
  let out = '';
  for (let i = 0; i < 6; i++) out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return out;
}

export function validateDuration(minutes: number): number {
  if (!Number.isInteger(minutes) || minutes < ROOM_MIN_MINUTES || minutes > ROOM_MAX_MINUTES) {
    throw badRequest(`Durasi turnamen ${ROOM_MIN_MINUTES}–${ROOM_MAX_MINUTES} menit`);
  }
  return minutes;
}

export interface Standing {
  username: string;
  totalWeight: number;
  heaviest: number;
}

/** Peringkat: total berat tertinggi dulu; seri dimenangkan ikan terberat; lalu nama (stabil). */
export function rankStandings(rows: Standing[]): Standing[] {
  return [...rows].sort(
    (a, b) => b.totalWeight - a.totalWeight || b.heaviest - a.heaviest || a.username.localeCompare(b.username),
  );
}

export interface RoomRow {
  id: number;
  code: string;
  locationId: string;
  adminId: number;
  status: 'waiting' | 'active' | 'finished' | 'cancelled';
  durationMin: number;
  startedAt: string | null;
  endsAt: string | null;
}

export interface SeedView {
  id: number;
  fishId: string;
  spotId: number;
  caught: boolean;
}

export interface AnnouncementView {
  id: number;
  text: string;
  at: string;
}

export interface RoomView extends RoomRow {
  players: string[];
  standings: Standing[];
  seeds: SeedView[];
  announcements: AnnouncementView[];
  isAdmin: boolean;
  isMember: boolean;
}

type RawRoom = {
  id: number; code: string; location_id: string; admin_id: number; status: RoomRow['status'];
  duration_min: number; started_at: Date | null; ends_at: Date | null;
};

const ROOM_COLUMNS = 'id, code, location_id, admin_id, status, duration_min, started_at, ends_at';

function toRow(r: RawRoom): RoomRow {
  return {
    id: r.id,
    code: r.code,
    locationId: r.location_id,
    adminId: r.admin_id,
    status: r.status,
    durationMin: r.duration_min,
    startedAt: r.started_at ? new Date(r.started_at).toISOString() : null,
    endsAt: r.ends_at ? new Date(r.ends_at).toISOString() : null,
  };
}

/** Hadiah 1–3 (koin). Hanya jika minimal 5 pemain. Maksimal 3 hadiah per akun per hari (WIB). */
export const REWARDS = [500, 350, 150] as const;
export const REWARD_MIN_PLAYERS = 5;
export const REWARD_DAILY_LIMIT = 3;

/** Awal hari WIB (UTC+7) untuk batas harian. */
export function wibDayStart(now: Date): Date {
  const offset = 7 * 3600_000;
  const local = new Date(now.getTime() + offset);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - offset);
}

/**
 * Menutup room aktif yang waktunya sudah habis, lalu memberi hadiah peringkat 1–3 bila pemain cukup.
 * Dipanggil sebelum membaca atau mengubah room. Hadiah idempoten (unik per room dan akun).
 */
export async function finishExpiredRooms(db: Db, now = new Date()): Promise<void> {
  const finished = await db.query<RawRoom>(
    `UPDATE tournament_rooms SET status = 'finished' WHERE status = 'active' AND ends_at <= $1 RETURNING ${ROOM_COLUMNS}`,
    [now],
  );
  for (const raw of finished) {
    const room = toRow(raw);
    const members = await playersOf(db, room.id);
    if (members.length < REWARD_MIN_PLAYERS) continue;
    const ranked = await standingsOf(db, room);
    await announce(db, room.id, `Turnamen selesai. Juara: ${ranked[0]?.username ?? '-'}`, now);
    for (let i = 0; i < Math.min(3, ranked.length); i++) {
      const winner = await db.query<{ id: number }>('SELECT id FROM accounts WHERE username = $1', [ranked[i].username]);
      if (!winner[0]) continue;
      const day = await db.query<{ n: number | string }>(
        'SELECT COUNT(*) AS n FROM tournament_rewards WHERE account_id = $1 AND granted_at >= $2',
        [winner[0].id, wibDayStart(now)],
      );
      if (Number(day[0].n) >= REWARD_DAILY_LIMIT) continue;
      await db.query(
        'INSERT INTO tournament_rewards (room_id, account_id, place, coins) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING',
        [room.id, winner[0].id, i + 1, REWARDS[i]],
      );
    }
  }
}

/** Mengambil hadiah yang belum diklaim. Klaim atomik: satu hadiah tidak pernah diberikan dua kali. */
export async function claimRewards(db: Db, accountId: number, now = new Date()): Promise<{ coins: number; items: { roomCode: string; place: number; coins: number }[] }> {
  const rows = await db.query<{ room_code: string; place: number; coins: number }>(
    `UPDATE tournament_rewards r SET claimed_at = $2
       FROM tournament_rooms t
      WHERE r.room_id = t.id AND r.account_id = $1 AND r.claimed_at IS NULL
      RETURNING t.code AS room_code, r.place, r.coins`,
    [accountId, now],
  );
  const items = rows.map((r) => ({ roomCode: r.room_code, place: r.place, coins: r.coins }));
  return { coins: items.reduce((sum, i) => sum + i.coins, 0), items };
}

export async function createRoom(
  db: Db,
  input: { adminId: number; locationId: string; durationMin: number },
  now = new Date(),
): Promise<RoomRow> {
  await finishExpiredRooms(db, now);
  const open = await db.query<{ id: number }>(
    "SELECT id FROM tournament_rooms WHERE admin_id = $1 AND status IN ('waiting', 'active') LIMIT 1",
    [input.adminId],
  );
  if (open.length) throw conflict('Admin ini masih punya turnamen yang belum selesai');
  // Kode bertabrakan jarang; coba beberapa kali (indeks unik menjaga keunikan kode aktif).
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const rows = await db.query<RawRoom>(
        `INSERT INTO tournament_rooms (code, location_id, admin_id, duration_min) VALUES ($1, $2, $3, $4) RETURNING ${ROOM_COLUMNS}`,
        [generateRoomCode(), input.locationId, input.adminId, input.durationMin],
      );
      await announce(db, rows[0].id, `Turnamen dibuat. Kode room ${rows[0].code}`, now);
      return toRow(rows[0]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!/duplicate|unique/i.test(msg)) throw err;
    }
  }
  throw new HttpError(500, 'internal', 'Gagal membuat kode room, coba lagi');
}

async function loadByCode(db: Db, code: string): Promise<RoomRow | null> {
  const rows = await db.query<RawRoom>(
    `SELECT ${ROOM_COLUMNS} FROM tournament_rooms WHERE code = $1 AND status IN ('waiting', 'active') ORDER BY id DESC LIMIT 1`,
    [code.toUpperCase()],
  );
  return rows[0] ? toRow(rows[0]) : null;
}

async function loadById(db: Db, id: number): Promise<RoomRow | null> {
  const rows = await db.query<RawRoom>(`SELECT ${ROOM_COLUMNS} FROM tournament_rooms WHERE id = $1`, [id]);
  return rows[0] ? toRow(rows[0]) : null;
}

async function playersOf(db: Db, roomId: number): Promise<{ accountId: number; username: string }[]> {
  const rows = await db.query<{ account_id: number; username: string }>(
    `SELECT p.account_id, a.username FROM tournament_room_players p JOIN accounts a ON a.id = p.account_id
     WHERE p.room_id = $1 ORDER BY p.joined_at, p.account_id`,
    [roomId],
  );
  return rows.map((r) => ({ accountId: r.account_id, username: r.username }));
}

/** Skor peserta room: total dan ikan terberat dari tangkapan di lokasi room selama room berjalan. */
export async function standingsOf(db: Db, room: RoomRow): Promise<Standing[]> {
  if (!room.startedAt || !room.endsAt) return [];
  const rows = await db.query<{ username: string; total: number | string | null; best: number | string | null }>(
    `SELECT a.username,
            COALESCE(SUM(c.weight), 0)::float8 AS total,
            COALESCE(MAX(c.weight), 0)::float8 AS best
     FROM tournament_room_players p
     JOIN accounts a ON a.id = p.account_id
     LEFT JOIN telemetry_catches c
       ON c.account_id = p.account_id AND c.location_id = $2
      AND c.created_at >= $3 AND c.created_at <= $4
     WHERE p.room_id = $1
     GROUP BY a.username`,
    [room.id, room.locationId, new Date(room.startedAt), new Date(room.endsAt)],
  );
  return rankStandings(rows.map((r) => ({ username: r.username, totalWeight: Number(r.total ?? 0), heaviest: Number(r.best ?? 0) })));
}

/** Pengumuman untuk semua pemain room (dibuat otomatis oleh server, bukan dari klien). */
export async function announce(db: Db, roomId: number, text: string, now = new Date()): Promise<void> {
  await db.query('INSERT INTO tournament_announcements (room_id, text, created_at) VALUES ($1, $2, $3)', [roomId, text, now]);
}

async function announcementsOf(db: Db, roomId: number): Promise<AnnouncementView[]> {
  const rows = await db.query<{ id: number; text: string; created_at: Date }>(
    'SELECT id, text, created_at FROM tournament_announcements WHERE room_id = $1 ORDER BY id DESC LIMIT 10',
    [roomId],
  );
  return rows.reverse().map((r) => ({ id: r.id, text: r.text, at: new Date(r.created_at).toISOString() }));
}

async function seedsOf(db: Db, roomId: number): Promise<SeedView[]> {
  const rows = await db.query<{ id: number; fish_id: string; spot_id: number; caught_by: number | null }>(
    'SELECT id, fish_id, spot_id, caught_by FROM tournament_seeds WHERE room_id = $1 ORDER BY id',
    [roomId],
  );
  return rows.map((r) => ({ id: r.id, fishId: r.fish_id, spotId: r.spot_id, caught: r.caught_by !== null }));
}

export async function viewRoom(db: Db, room: RoomRow, accountId: number): Promise<RoomView> {
  const players = await playersOf(db, room.id);
  return {
    ...room,
    players: players.map((p) => p.username),
    standings: await standingsOf(db, room),
    seeds: await seedsOf(db, room.id),
    announcements: await announcementsOf(db, room.id),
    isAdmin: room.adminId === accountId,
    isMember: players.some((p) => p.accountId === accountId),
  };
}

/** Gabung dengan kode. Join ulang ke room yang sama tidak mengubah skor (putus koneksi aman). */
export async function joinRoom(db: Db, input: { code: string; accountId: number }, now = new Date()): Promise<RoomRow> {
  await finishExpiredRooms(db, now);
  const room = await loadByCode(db, input.code);
  if (!room) throw notFound('Kode room tidak ditemukan atau turnamen sudah selesai');
  if (room.adminId === input.accountId) throw conflict('Admin tidak ikut mancing di turnamennya sendiri');
  const members = await playersOf(db, room.id);
  if (members.some((p) => p.accountId === input.accountId)) return room; // reconnect
  if (room.status === 'active') throw conflict('Turnamen sudah berjalan, tidak bisa bergabung');
  if (members.length >= ROOM_MAX_PLAYERS) throw conflict(`Room penuh (maks ${ROOM_MAX_PLAYERS} pemain)`);
  await db.query(
    'INSERT INTO tournament_room_players (room_id, account_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [room.id, input.accountId],
  );
  return room;
}

export async function leaveRoom(db: Db, input: { roomId: number; accountId: number }): Promise<void> {
  const room = await loadById(db, input.roomId);
  if (!room) throw notFound('Room tidak ditemukan');
  if (room.status !== 'waiting') throw conflict('Tidak bisa keluar saat turnamen sudah dimulai');
  await db.query('DELETE FROM tournament_room_players WHERE room_id = $1 AND account_id = $2', [room.id, input.accountId]);
}

function requireOwner(room: RoomRow, adminId: number): void {
  if (room.adminId !== adminId) throw new HttpError(403, 'forbidden', 'Hanya admin room ini yang bisa mengubahnya');
}

export async function startRoom(db: Db, input: { roomId: number; adminId: number }, now = new Date()): Promise<RoomRow> {
  await finishExpiredRooms(db, now);
  const room = await loadById(db, input.roomId);
  if (!room) throw notFound('Room tidak ditemukan');
  requireOwner(room, input.adminId);
  if (room.status !== 'waiting') throw conflict('Room ini tidak dalam status menunggu');
  const count = (await playersOf(db, room.id)).length;
  if (count < ROOM_MIN_PLAYERS) throw conflict(`Minimal ${ROOM_MIN_PLAYERS} pemain untuk mulai`);
  const ends = new Date(now.getTime() + room.durationMin * 60_000);
  const rows = await db.query<RawRoom>(
    `UPDATE tournament_rooms SET status = 'active', started_at = $2, ends_at = $3 WHERE id = $1 AND status = 'waiting' RETURNING ${ROOM_COLUMNS}`,
    [room.id, now, ends],
  );
  if (!rows[0]) throw conflict('Room sudah berubah status, muat ulang');
  await announce(db, room.id, `Turnamen dimulai dengan ${count} pemain. Waktu ${room.durationMin} menit`, now);
  return toRow(rows[0]);
}

/**
 * Admin menebar ikan turnamen ke titik di peta. Hanya room menunggu/aktif, dibatasi jatah per jenis
 * dan total tebaran. Setiap tebaran diumumkan ke semua pemain.
 */
export async function seedFish(
  db: Db,
  input: { roomId: number; adminId: number; fishId: string; spotId: number },
  now = new Date(),
): Promise<SeedView[]> {
  await finishExpiredRooms(db, now);
  const room = await loadById(db, input.roomId);
  if (!room) throw notFound('Room tidak ditemukan');
  requireOwner(room, input.adminId);
  if (room.status !== 'waiting' && room.status !== 'active') throw conflict('Room ini sudah selesai');
  const fish = findTournamentFish(input.fishId);
  if (!fish) throw badRequest('Ikan turnamen tidak dikenal');
  const spot = TOURNAMENT_SPOTS.find((x) => x.id === input.spotId);
  if (!spot) throw badRequest('Titik tebar tidak dikenal');
  const existing = await seedsOf(db, room.id);
  if (existing.length >= TOURNAMENT_SEED_LIMIT) throw conflict(`Tebaran maksimal ${TOURNAMENT_SEED_LIMIT} ekor per turnamen`);
  const ofSpecies = existing.filter((s) => s.fishId === fish.id).length;
  if (ofSpecies >= fish.quota) throw conflict(`Jatah ${fish.name} sudah habis (${fish.quota} ekor)`);
  await db.query(
    'INSERT INTO tournament_seeds (room_id, fish_id, spot_id, placed_at) VALUES ($1, $2, $3, $4)',
    [room.id, fish.id, spot.id, now],
  );
  await announce(db, room.id, `Admin menebar ${fish.name} di titik ${spot.label}`, now);
  return seedsOf(db, room.id);
}

/**
 * Pemain menangkap ikan tebaran. Tebaran pertama yang belum tertangkap menjadi milik pemain ini (sekali saja).
 * Mengembalikan false jika tidak ada tebaran tersisa (sudah diambil pemain lain).
 */
export async function claimSeed(
  db: Db,
  input: { roomId: number; accountId: number; fishId: string },
  now = new Date(),
): Promise<boolean> {
  await finishExpiredRooms(db, now);
  const room = await loadById(db, input.roomId);
  if (!room) throw notFound('Room tidak ditemukan');
  if (room.status !== 'active') return false;
  const members = await playersOf(db, room.id);
  if (!members.some((p) => p.accountId === input.accountId)) throw new HttpError(403, 'forbidden', 'Kamu bukan peserta room ini');
  const next = await db.query<{ id: number }>(
    'SELECT id FROM tournament_seeds WHERE room_id = $1 AND fish_id = $2 AND caught_by IS NULL ORDER BY id LIMIT 1',
    [room.id, input.fishId],
  );
  if (!next[0]) return false;
  const rows = await db.query<{ id: number }>(
    'UPDATE tournament_seeds SET caught_by = $2, caught_at = $3 WHERE id = $1 AND caught_by IS NULL RETURNING id',
    [next[0].id, input.accountId, now],
  );
  return rows.length > 0;
}

export async function cancelRoom(db: Db, input: { roomId: number; adminId: number }): Promise<RoomRow> {
  const room = await loadById(db, input.roomId);
  if (!room) throw notFound('Room tidak ditemukan');
  requireOwner(room, input.adminId);
  if (room.status !== 'waiting') throw new ConflictError('Turnamen hanya bisa dibatalkan sebelum mulai');
  const rows = await db.query<RawRoom>(
    `UPDATE tournament_rooms SET status = 'cancelled' WHERE id = $1 AND status = 'waiting' RETURNING ${ROOM_COLUMNS}`,
    [room.id],
  );
  if (!rows[0]) throw conflict('Room sudah berubah status, muat ulang');
  return toRow(rows[0]);
}

export async function getRoomForViewer(db: Db, roomId: number, now = new Date()): Promise<RoomRow | null> {
  await finishExpiredRooms(db, now);
  return loadById(db, roomId);
}
