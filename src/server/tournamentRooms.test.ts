import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openDatabase, type Db } from './db/database';
import { SCHEMA_SQL } from './db/schema';
import { createApp } from './http/app';
import { LoginLimiter } from './auth/rateLimit';
import { SESSION_COOKIE } from '../shared/contracts';
import { generateRoomCode, rankStandings, validateDuration, wibDayStart } from './services/tournamentRooms';

/** Tes aturan room turnamen: kapasitas, admin tidak ikut mancing, putus-sambung, skor, dan durasi. */

let server: Server;
let db: Db;
let base: string;

async function call(method: string, path: string, opts: { body?: unknown; cookie?: string | null } = {}) {
  const headers: Record<string, string> = {};
  if (opts.cookie) headers.cookie = `${SESSION_COOKIE}=${opts.cookie}`;
  let payload: string | undefined;
  if (opts.body !== undefined) {
    payload = JSON.stringify(opts.body);
    headers['content-type'] = 'application/json';
  }
  const res = await fetch(base + path, { method, headers, body: payload });
  const text = await res.text();
  let body: any = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  const setCookie = res.headers.get('set-cookie');
  const match = setCookie?.match(new RegExp(`${SESSION_COOKIE}=([^;]*)`));
  return { status: res.status, body, cookie: match && match[1] ? decodeURIComponent(match[1]) : null };
}

let counter = 0;
async function account(prefix: string, role: 'ADMIN' | 'PLAYER' = 'PLAYER') {
  counter += 1;
  const username = `${prefix}${counter}`;
  const res = await call('POST', '/api/auth/register', { body: { username, password: 'kata-sandi-aman-1' } });
  expect(res.status).toBe(201);
  if (role === 'ADMIN') await db.query('UPDATE accounts SET role = $2 WHERE id = $1', [res.body.account.id, 'ADMIN']);
  return { cookie: res.cookie!, id: res.body.account.id as number, username };
}

beforeAll(async () => {
  db = await openDatabase('memory');
  await db.exec(SCHEMA_SQL);
  const app = createApp({ db, config: { port: 0, databasePath: 'memory', distDir: null, databaseUrl: null, cookieSecure: false }, limiter: new LoginLimiter(100, 60_000) });
  server = createServer((req, res) => void app.handle(req, res));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  server.close();
  await db.close();
});

describe('aturan murni', () => {
  it('kode room 6 karakter tanpa huruf membingungkan (0, O, 1, I, L)', () => {
    const code = generateRoomCode();
    expect(code).toHaveLength(6);
    expect(code).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
  });

  it('durasi hanya 5–7 menit', () => {
    expect(validateDuration(5)).toBe(5);
    expect(validateDuration(7)).toBe(7);
    expect(() => validateDuration(4)).toThrow();
    expect(() => validateDuration(8)).toThrow();
  });

  it('seri total berat: ikan terberat menang', () => {
    const ranked = rankStandings([
      { username: 'a', totalWeight: 3, heaviest: 1 },
      { username: 'b', totalWeight: 3, heaviest: 2 },
      { username: 'c', totalWeight: 5, heaviest: 1 },
    ]);
    expect(ranked.map((r) => r.username)).toEqual(['c', 'b', 'a']);
  });
});

describe('room turnamen lewat server', () => {
  it('pemain biasa tidak bisa membuat room', async () => {
    const p = await account('bukanAdmin');
    const res = await call('POST', '/api/admin/tournament-rooms', { body: { locationId: 'empang', durationMin: 5 }, cookie: p.cookie });
    expect(res.status).toBe(403);
  });

  it('durasi di luar 5–7 menit ditolak server', async () => {
    const admin = await account('adminDur', 'ADMIN');
    const res = await call('POST', '/api/admin/tournament-rooms', { body: { locationId: 'empang', durationMin: 4 }, cookie: admin.cookie });
    expect(res.status).toBe(400);
  });

  it('alur lengkap: buat, gabung, mulai, skor, dan batas pemain', async () => {
    const admin = await account('adminRoom', 'ADMIN');
    const created = await call('POST', '/api/admin/tournament-rooms', { body: { locationId: 'empang', durationMin: 5 }, cookie: admin.cookie });
    expect(created.status).toBe(201);
    const code: string = created.body.room.code;
    const roomId: number = created.body.room.id;
    expect(created.body.room.status).toBe('waiting');
    expect(created.body.room.players).toEqual([]);

    // Admin tidak boleh ikut mancing di room sendiri.
    expect((await call('POST', '/api/tournament-rooms/join', { body: { code }, cookie: admin.cookie })).status).toBe(409);

    // Mulai dengan satu pemain ditolak.
    const p1 = await account('pemainA');
    const p2 = await account('pemainB');
    expect((await call('POST', '/api/tournament-rooms/join', { body: { code }, cookie: p1.cookie })).status).toBe(200);
    expect((await call('POST', `/api/admin/tournament-rooms/${roomId}/start`, { cookie: admin.cookie })).status).toBe(409);

    // Pemain kedua masuk, lalu mulai.
    expect((await call('POST', '/api/tournament-rooms/join', { body: { code }, cookie: p2.cookie })).status).toBe(200);
    const started = await call('POST', `/api/admin/tournament-rooms/${roomId}/start`, { cookie: admin.cookie });
    expect(started.status).toBe(200);
    expect(started.body.room.status).toBe('active');
    expect(started.body.room.players).toEqual([p1.username, p2.username]);
    expect(started.body.room.players).not.toContain(admin.username);

    // Skor: p1 dapat 2.5 kg dan 1.5 kg, p2 dapat 4 kg.
    await db.query(
      "INSERT INTO telemetry_catches (account_id, species_id, location_id, rarity, weight) VALUES ($1,'ikan_test','empang','common',2.5),($1,'ikan_test','empang','common',1.5),($2,'ikan_test','empang','common',4)",
      [p1.id, p2.id],
    );
    const view = await call('GET', `/api/tournament-rooms/${roomId}`, { cookie: p1.cookie });
    expect(view.status).toBe(200);
    // Total sama (4 kg): seri dimenangkan ikan terberat (p2 punya 4 kg, p1 hanya 2.5 kg).
    expect(view.body.room.standings[0]).toMatchObject({ username: p2.username, totalWeight: 4, heaviest: 4 });
    expect(view.body.room.standings[1]).toMatchObject({ username: p1.username, totalWeight: 4, heaviest: 2.5 });

    // Pemain baru tidak bisa masuk setelah mulai; pemain lama bisa join ulang (putus-sambung) dengan skor sama.
    const late = await account('telat');
    expect((await call('POST', '/api/tournament-rooms/join', { body: { code }, cookie: late.cookie })).status).toBe(409);
    const rejoin = await call('POST', '/api/tournament-rooms/join', { body: { code }, cookie: p2.cookie });
    expect(rejoin.status).toBe(200);
    expect(rejoin.body.room.players).toHaveLength(2);

    // Turnamen aktif tidak bisa dibatalkan.
    expect((await call('POST', `/api/admin/tournament-rooms/${roomId}/cancel`, { cookie: admin.cookie })).status).toBe(409);
  });

  it('admin lain tidak bisa memulai room orang lain', async () => {
    const owner = await account('ownerRoom', 'ADMIN');
    const other = await account('otherAdmin', 'ADMIN');
    const created = await call('POST', '/api/admin/tournament-rooms', { body: { locationId: 'empang', durationMin: 6 }, cookie: owner.cookie });
    const roomId = created.body.room.id;
    expect((await call('POST', `/api/admin/tournament-rooms/${roomId}/start`, { cookie: other.cookie })).status).toBe(403);
    expect((await call('POST', `/api/admin/tournament-rooms/${roomId}/cancel`, { cookie: other.cookie })).status).toBe(403);
  });

  it('batal sebelum mulai berhasil, lalu kode tidak bisa dipakai lagi', async () => {
    const admin = await account('adminBatal', 'ADMIN');
    const created = await call('POST', '/api/admin/tournament-rooms', { body: { locationId: 'empang', durationMin: 5 }, cookie: admin.cookie });
    const roomId = created.body.room.id;
    const code = created.body.room.code;
    const cancelled = await call('POST', `/api/admin/tournament-rooms/${roomId}/cancel`, { cookie: admin.cookie });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.room.status).toBe('cancelled');
    const p = await account('pemainBatal');
    expect((await call('POST', '/api/tournament-rooms/join', { body: { code }, cookie: p.cookie })).status).toBe(404);
  });

  it('admin yang masih punya room terbuka tidak bisa membuat room kedua', async () => {
    const admin = await account('adminDouble', 'ADMIN');
    expect((await call('POST', '/api/admin/tournament-rooms', { body: { locationId: 'empang', durationMin: 5 }, cookie: admin.cookie })).status).toBe(201);
    expect((await call('POST', '/api/admin/tournament-rooms', { body: { locationId: 'empang', durationMin: 5 }, cookie: admin.cookie })).status).toBe(409);
  });

  it('aksi admin tercatat di audit log', async () => {
    const rows = await db.query<{ action: string }>("SELECT action FROM audit_logs WHERE action LIKE 'tournament_room.%'");
    const actions = rows.map((r) => r.action);
    expect(actions).toContain('tournament_room.create');
    expect(actions).toContain('tournament_room.start');
    expect(actions).toContain('tournament_room.cancel');
  });
});

describe('hadiah turnamen', () => {
  /** Membuat room, memasukkan pemain, memulai, lalu membuatnya habis lewat database (tanpa menunggu 5 menit). */
  async function finishedRoom(playerCount: number) {
    const admin = await account('adminHadiah', 'ADMIN');
    const created = await call('POST', '/api/admin/tournament-rooms', { body: { locationId: 'empang', durationMin: 5 }, cookie: admin.cookie });
    const code: string = created.body.room.code;
    const roomId: number = created.body.room.id;
    const players = [];
    for (let i = 0; i < playerCount; i++) {
      const p = await account('pemainHadiah');
      players.push(p);
      await call('POST', '/api/tournament-rooms/join', { body: { code }, cookie: p.cookie });
    }
    await call('POST', `/api/admin/tournament-rooms/${roomId}/start`, { cookie: admin.cookie });
    await db.query("UPDATE tournament_rooms SET ends_at = now() - interval '1 second' WHERE id = $1", [roomId]);
    // Pemain ke-1 paling berat, lalu seterusnya.
    for (let i = 0; i < players.length; i++) {
      await db.query(
        "INSERT INTO telemetry_catches (account_id, species_id, location_id, rarity, weight, created_at) VALUES ($1,'ikan_test','empang','common',$2, now() - interval '1 minute')",
        [players[i].id, 10 - i],
      );
    }
    // Memicu penutupan lewat pembacaan room.
    await call('GET', `/api/tournament-rooms/${roomId}`, { cookie: players[0].cookie });
    return { players, roomId };
  }

  it('kurang dari 5 pemain tidak memberi hadiah', async () => {
    const { players } = await finishedRoom(4);
    const claim = await call('POST', '/api/me/tournament-rewards/claim', { cookie: players[0].cookie });
    expect(claim.status).toBe(200);
    expect(claim.body.coins).toBe(0);
  });

  it('5 pemain: juara 1 dapat 500, dan klaim hanya sekali', async () => {
    const { players } = await finishedRoom(5);
    const first = await call('POST', '/api/me/tournament-rewards/claim', { cookie: players[0].cookie });
    expect(first.body.coins).toBe(500);
    expect(first.body.items[0].place).toBe(1);
    const again = await call('POST', '/api/me/tournament-rewards/claim', { cookie: players[0].cookie });
    expect(again.body.coins).toBe(0);
    // Peringkat 2 dan 3 dapat hadiahnya masing-masing.
    expect((await call('POST', '/api/me/tournament-rewards/claim', { cookie: players[1].cookie })).body.coins).toBe(350);
    expect((await call('POST', '/api/me/tournament-rewards/claim', { cookie: players[2].cookie })).body.coins).toBe(150);
    expect((await call('POST', '/api/me/tournament-rewards/claim', { cookie: players[3].cookie })).body.coins).toBe(0);
  });

  it('batas harian WIB dihitung dari awal hari (UTC+7)', () => {
    const now = new Date('2026-12-30T10:00:00+07:00');
    expect(wibDayStart(now).toISOString()).toBe('2026-12-29T17:00:00.000Z');
  });
});

describe('tebaran admin dan pengumuman', () => {
  async function adminRoom() {
    const admin = await account('adminTebar', 'ADMIN');
    const created = await call('POST', '/api/admin/tournament-rooms', { body: { locationId: 'empang', durationMin: 5 }, cookie: admin.cookie });
    expect(created.status).toBe(201);
    return { admin, roomId: created.body.room.id as number, code: created.body.room.code as string };
  }

  it('jatah per jenis dibatasi (Toman hanya 1 ekor)', async () => {
    const { admin, roomId } = await adminRoom();
    const ok = await call('POST', `/api/admin/tournament-rooms/${roomId}/seeds`, { body: { fishId: 'tf_toman', spotId: 3 }, cookie: admin.cookie });
    expect(ok.status).toBe(201);
    expect(ok.body.seeds).toHaveLength(1);
    const over = await call('POST', `/api/admin/tournament-rooms/${roomId}/seeds`, { body: { fishId: 'tf_toman', spotId: 4 }, cookie: admin.cookie });
    expect(over.status).toBe(409);
  });

  it('ikan atau titik yang tidak dikenal ditolak', async () => {
    const { admin, roomId } = await adminRoom();
    const badFish = await call('POST', `/api/admin/tournament-rooms/${roomId}/seeds`, { body: { fishId: 'ikan_mujair', spotId: 1 }, cookie: admin.cookie });
    expect(badFish.status).toBe(400);
    const badSpot = await call('POST', `/api/admin/tournament-rooms/${roomId}/seeds`, { body: { fishId: 'tf_patin', spotId: 42 }, cookie: admin.cookie });
    expect(badSpot.status).toBe(400);
  });

  it('pemain tidak bisa menebar ikan', async () => {
    const { roomId } = await adminRoom();
    const player = await account('pemainTebar');
    const res = await call('POST', `/api/admin/tournament-rooms/${roomId}/seeds`, { body: { fishId: 'tf_patin', spotId: 1 }, cookie: player.cookie });
    expect(res.status).toBe(403);
  });

  it('tebaran muncul di room dan diumumkan ke pemain', async () => {
    const { admin, roomId, code } = await adminRoom();
    const player = await account('pemainUmum');
    await call('POST', '/api/tournament-rooms/join', { body: { code }, cookie: player.cookie });
    await call('POST', `/api/admin/tournament-rooms/${roomId}/seeds`, { body: { fishId: 'tf_arwana', spotId: 2 }, cookie: admin.cookie });
    const view = await call('GET', `/api/tournament-rooms/${roomId}`, { cookie: player.cookie });
    expect(view.body.room.seeds[0]).toMatchObject({ fishId: 'tf_arwana', spotId: 2 });
    const texts: string[] = view.body.room.announcements.map((a: { text: string }) => a.text);
    expect(texts.some((t) => t.includes('Arwana Kampung'))).toBe(true);
    expect(texts.some((t) => t.includes(code))).toBe(true);
  });

  it('tebaran ditolak setelah room selesai', async () => {
    const { admin, roomId, code } = await adminRoom();
    const player = await account('pemainSelesai');
    const second = await account('pemainSelesai2');
    await call('POST', '/api/tournament-rooms/join', { body: { code }, cookie: player.cookie });
    await call('POST', '/api/tournament-rooms/join', { body: { code }, cookie: second.cookie });
    await call('POST', `/api/admin/tournament-rooms/${roomId}/start`, { cookie: admin.cookie });
    await db.query("UPDATE tournament_rooms SET ends_at = now() - interval '1 second' WHERE id = $1", [roomId]);
    await call('GET', `/api/tournament-rooms/${roomId}`, { cookie: player.cookie });
    const late = await call('POST', `/api/admin/tournament-rooms/${roomId}/seeds`, { body: { fishId: 'tf_patin', spotId: 1 }, cookie: admin.cookie });
    expect(late.status).toBe(409);
  });
});

describe('ikan turnamen di telemetri dan klaim tebaran', () => {
  it('tangkapan ikan turnamen diterima dan masuk skor room', async () => {
    const admin = await account('adminTelem', 'ADMIN');
    const created = await call('POST', '/api/admin/tournament-rooms', { body: { locationId: 'empang', durationMin: 5 }, cookie: admin.cookie });
    const { code, id: roomId } = created.body.room;
    const p1 = await account('pemainTelem');
    const p2 = await account('pemainTelem2');
    await call('POST', '/api/tournament-rooms/join', { body: { code }, cookie: p1.cookie });
    await call('POST', '/api/tournament-rooms/join', { body: { code }, cookie: p2.cookie });
    await call('POST', `/api/admin/tournament-rooms/${roomId}/start`, { cookie: admin.cookie });

    const ok = await call('POST', '/api/telemetry/catch', { cookie: p1.cookie, body: { speciesId: 'tf_arwana', locationId: 'empang', rarity: 'rare', weight: 3.2 } });
    expect(ok.status).toBe(200);
    const badLoc = await call('POST', '/api/telemetry/catch', { cookie: p1.cookie, body: { speciesId: 'tf_arwana', locationId: 'empang', rarity: 'common', weight: 3.2 } });
    expect(badLoc.status).toBe(400);

    const view = await call('GET', `/api/tournament-rooms/${roomId}`, { cookie: p2.cookie });
    expect(view.body.room.standings[0].username).toBe(p1.username);
    expect(view.body.room.standings[0].totalWeight).toBeCloseTo(3.2, 1);
  });

  it('tebaran langka hanya bisa diklaim sekali per ekor', async () => {
    const admin = await account('adminKlaim', 'ADMIN');
    const created = await call('POST', '/api/admin/tournament-rooms', { body: { locationId: 'empang', durationMin: 5 }, cookie: admin.cookie });
    const { code, id: roomId } = created.body.room;
    const p1 = await account('pemainKlaim');
    const p2 = await account('pemainKlaim2');
    await call('POST', '/api/tournament-rooms/join', { body: { code }, cookie: p1.cookie });
    await call('POST', '/api/tournament-rooms/join', { body: { code }, cookie: p2.cookie });
    await call('POST', `/api/admin/tournament-rooms/${roomId}/start`, { cookie: admin.cookie });
    await call('POST', `/api/admin/tournament-rooms/${roomId}/seeds`, { body: { fishId: 'tf_arwana', spotId: 1 }, cookie: admin.cookie });

    const first = await call('POST', `/api/tournament-rooms/${roomId}/seeds/claim`, { body: { fishId: 'tf_arwana' }, cookie: p1.cookie });
    expect(first.body.claimed).toBe(true);
    const second = await call('POST', `/api/tournament-rooms/${roomId}/seeds/claim`, { body: { fishId: 'tf_arwana' }, cookie: p2.cookie });
    expect(second.body.claimed).toBe(false);
    const view = await call('GET', `/api/tournament-rooms/${roomId}`, { cookie: p2.cookie });
    expect(view.body.room.seeds[0].caught).toBe(true);
  });

  it('klaim ditolak untuk yang bukan peserta', async () => {
    const admin = await account('adminKlaim2', 'ADMIN');
    const created = await call('POST', '/api/admin/tournament-rooms', { body: { locationId: 'empang', durationMin: 5 }, cookie: admin.cookie });
    const { code, id: roomId } = created.body.room;
    const p1 = await account('pemainKlaim3');
    const p2 = await account('pemainKlaim4');
    await call('POST', '/api/tournament-rooms/join', { body: { code }, cookie: p1.cookie });
    await call('POST', '/api/tournament-rooms/join', { body: { code }, cookie: p2.cookie });
    await call('POST', `/api/admin/tournament-rooms/${roomId}/start`, { cookie: admin.cookie });
    const outsider = await account('orangLuar');
    const res = await call('POST', `/api/tournament-rooms/${roomId}/seeds/claim`, { body: { fishId: 'tf_arwana' }, cookie: outsider.cookie });
    expect(res.status).toBe(403);
  });
});
