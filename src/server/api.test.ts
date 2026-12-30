import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openDatabase, type Db } from './db/database';
import { SCHEMA_SQL } from './db/schema';
import { createApp } from './http/app';
import { LoginLimiter } from './auth/rateLimit';
import { SESSION_COOKIE } from '../shared/contracts';
import { FISH_SPECIES } from '../game/config/fish';

/**
 * Tes integrasi: server HTTP sungguhan, PostgreSQL (PGlite) in-memory, dan cookie sesi sungguhan.
 * Memastikan kontrol akses ditegakkan di server, bukan di frontend.
 */

let server: Server;
let db: Db;
let base: string;
let limiter: LoginLimiter;

interface Res {
  status: number;
  body: any;
  cookie: string | null;
}

async function call(method: string, path: string, opts: { body?: unknown; cookie?: string | null; headers?: Record<string, string>; raw?: string } = {}): Promise<Res> {
  const headers: Record<string, string> = { ...(opts.headers ?? {}) };
  if (opts.cookie) headers.cookie = `${SESSION_COOKIE}=${opts.cookie}`;
  let payload: string | undefined;
  if (opts.raw !== undefined) {
    payload = opts.raw;
    headers['content-type'] ??= 'application/json';
  } else if (opts.body !== undefined) {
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
async function register(prefix = 'pemain'): Promise<{ cookie: string; id: number; username: string }> {
  counter += 1;
  const username = `${prefix}${counter}`;
  const res = await call('POST', '/api/auth/register', { body: { username, password: 'kata-sandi-aman-1' } });
  expect(res.status).toBe(201);
  return { cookie: res.cookie!, id: res.body.account.id, username };
}

async function promote(username: string, role: 'ADMIN' | 'PLAYER' = 'ADMIN') {
  await db.query('UPDATE accounts SET role = $2 WHERE lower(username) = lower($1)', [username, role]);
}

async function makeAdmin(): Promise<{ cookie: string; id: number; username: string }> {
  const p = await register('admin');
  await promote(p.username, 'ADMIN');
  return p;
}

beforeAll(async () => {
  db = await openDatabase('memory');
  await db.exec(SCHEMA_SQL);
  limiter = new LoginLimiter(10, 60_000);
  const app = createApp({ db, config: { port: 0, databasePath: 'memory', distDir: null, databaseUrl: null, cookieSecure: false }, limiter });
  server = createServer((req, res) => void app.handle(req, res));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  server.close();
  await db.close();
});

describe('autentikasi', () => {
  it('menolak akses admin tanpa sesi', async () => {
    const r = await call('GET', '/api/admin/overview');
    expect(r.status).toBe(401);
  });

  it('pendaftaran selalu membuat PLAYER, meskipun body mengirim role ADMIN', async () => {
    const res = await call('POST', '/api/auth/register', { body: { username: 'nakalRole', password: 'kata-sandi-aman-1', role: 'ADMIN' } });
    expect(res.status).toBe(201);
    expect(res.body.account.role).toBe('PLAYER');
  });

  it('menolak kata sandi pendek dan nama tidak valid', async () => {
    expect((await call('POST', '/api/auth/register', { body: { username: 'pendek', password: 'pendek' } })).status).toBe(400);
    expect((await call('POST', '/api/auth/register', { body: { username: 'ab', password: 'kata-sandi-aman-1' } })).status).toBe(400);
    expect((await call('POST', '/api/auth/register', { body: { username: 'bad name!', password: 'kata-sandi-aman-1' } })).status).toBe(400);
  });

  it('nama tidak peka huruf besar-kecil dan tidak bisa dipakai dua kali', async () => {
    const first = await register('Unik');
    const dup = await call('POST', '/api/auth/register', { body: { username: first.username.toUpperCase(), password: 'kata-sandi-aman-1' } });
    expect(dup.status).toBe(409);
  });

  it('login gagal memberi pesan generik, login berhasil memberi cookie httpOnly', async () => {
    const p = await register('login');
    const bad = await call('POST', '/api/auth/login', { body: { username: p.username, password: 'salah-total-123' } });
    expect(bad.status).toBe(401);
    expect(bad.body.message).toBe('Nama atau kata sandi salah');
    const ok = await call('POST', '/api/auth/login', { body: { username: p.username, password: 'kata-sandi-aman-1' } });
    expect(ok.status).toBe(200);
    expect(ok.cookie).toBeTruthy();
  });

  it('login dibatasi setelah terlalu banyak percobaan gagal', async () => {
    const p = await register('brute');
    let last = 0;
    for (let i = 0; i < 11; i++) {
      last = (await call('POST', '/api/auth/login', { body: { username: p.username, password: 'salah-salah-1' } })).status;
    }
    expect(last).toBe(429);
  });

  it('logout mencabut sesi di server', async () => {
    const p = await register('logout');
    expect((await call('GET', '/api/auth/me', { cookie: p.cookie })).status).toBe(200);
    await call('POST', '/api/auth/logout', { cookie: p.cookie });
    expect((await call('GET', '/api/auth/me', { cookie: p.cookie })).status).toBe(401);
  });
});

describe('kontrol akses admin', () => {
  it('PLAYER tidak bisa membuka endpoint admin maupun DEV', async () => {
    const p = await register('pemainBiasa');
    for (const path of ['/api/admin/overview', '/api/admin/players', '/api/admin/audit', '/api/admin/settings', '/api/dev/monitor']) {
      const r = await call('GET', path, { cookie: p.cookie });
      expect(r.status, path).toBe(403);
    }
  });

  it('role tidak bisa dipalsukan lewat query atau header', async () => {
    const p = await register('palsu');
    const q = await call('GET', '/api/admin/overview?role=ADMIN', { cookie: p.cookie, headers: { 'x-role': 'ADMIN' } });
    expect(q.status).toBe(403);
  });

  it('penolakan admin dicatat di audit log', async () => {
    const p = await register('tercatat');
    await call('GET', '/api/admin/players', { cookie: p.cookie });
    const admin = await makeAdmin();
    const logs = await call('GET', '/api/admin/audit?action=security', { cookie: admin.cookie });
    expect(logs.body.rows.some((r: any) => r.actor_username === p.username && r.action === 'security.forbidden')).toBe(true);
  });

  it('perubahan role di database berlaku langsung pada sesi yang sudah ada', async () => {
    const p = await register('naikPangkat');
    expect((await call('GET', '/api/admin/overview', { cookie: p.cookie })).status).toBe(403);
    await promote(p.username, 'ADMIN');
    expect((await call('GET', '/api/admin/overview', { cookie: p.cookie })).status).toBe(200);
    await promote(p.username, 'PLAYER');
  });

  it('akun yang diblokir kehilangan sesinya', async () => {
    const admin = await makeAdmin();
    const victim = await register('diblokir');
    expect((await call('POST', `/api/admin/players/${victim.id}/ban`, { cookie: admin.cookie, body: { banned: true } })).status).toBe(200);
    expect((await call('GET', '/api/auth/me', { cookie: victim.cookie })).status).toBe(401);
    expect((await call('POST', '/api/auth/login', { body: { username: victim.username, password: 'kata-sandi-aman-1' } })).status).toBe(403);
  });

  it('admin tidak bisa menurunkan role atau memblokir dirinya sendiri', async () => {
    const admin = await makeAdmin();
    expect((await call('POST', `/api/admin/players/${admin.id}/role`, { cookie: admin.cookie, body: { role: 'PLAYER' } })).status).toBe(409);
    expect((await call('POST', `/api/admin/players/${admin.id}/ban`, { cookie: admin.cookie, body: { banned: true } })).status).toBe(409);
  });

  it('endpoint mengubah role membatasi nilai ke PLAYER atau ADMIN', async () => {
    const admin = await makeAdmin();
    const p = await register('targetRole');
    expect((await call('POST', `/api/admin/players/${p.id}/role`, { cookie: admin.cookie, body: { role: 'SUPERUSER' } })).status).toBe(400);
    const ok = await call('POST', `/api/admin/players/${p.id}/role`, { cookie: admin.cookie, body: { role: 'ADMIN' } });
    expect(ok.status).toBe(200);
    const logs = await call('GET', '/api/admin/audit?action=player.set_role', { cookie: admin.cookie });
    expect(logs.body.rows.some((r: any) => r.target === String(p.id))).toBe(true);
  });
});

describe('perlindungan permintaan', () => {
  it('menolak mutasi lintas origin', async () => {
    const p = await register('csrf');
    const r = await call('POST', '/api/presence', { cookie: p.cookie, body: { scene: 'home' }, headers: { origin: 'http://situs-jahat.example' } });
    expect(r.status).toBe(403);
  });

  it('menolak body non-JSON', async () => {
    const p = await register('mime');
    const r = await call('POST', '/api/presence', { cookie: p.cookie, raw: 'scene=home', headers: { 'content-type': 'text/plain' } });
    expect(r.status).toBe(415);
  });

  it('menolak JSON rusak', async () => {
    const p = await register('rusak');
    const r = await call('POST', '/api/presence', { cookie: p.cookie, raw: '{bukan json' });
    expect(r.status).toBe(400);
  });
});

describe('mode pemeliharaan', () => {
  it('memblokir pemain, tetapi admin tetap bisa masuk', async () => {
    const admin = await makeAdmin();
    const p = await register('pemeliharaan');
    expect((await call('POST', '/api/admin/settings', { cookie: admin.cookie, body: { maintenanceMode: true } })).status).toBe(200);
    try {
      expect((await call('POST', '/api/presence', { cookie: p.cookie, body: { scene: 'home' } })).status).toBe(503);
      expect((await call('POST', '/api/auth/login', { body: { username: p.username, password: 'kata-sandi-aman-1' } })).status).toBe(503);
      expect((await call('GET', '/api/admin/overview', { cookie: admin.cookie })).status).toBe(200);
      const cfg = await call('GET', '/api/public/config');
      expect(cfg.body.maintenance).toBe(true);
    } finally {
      await call('POST', '/api/admin/settings', { cookie: admin.cookie, body: { maintenanceMode: false } });
    }
  });
});

describe('Room, presence, dan room hopping', () => {
  it('pemain di lokasi yang sama disebar ke room berbeda; lokasi terkunci ditolak untuk pemain', async () => {
    const a = await register('roomA');
    const b = await register('roomB');
    const ra = await call('POST', '/api/presence', { cookie: a.cookie, body: { scene: 'fishing', locationId: 'empang' } });
    const rb = await call('POST', '/api/presence', { cookie: b.cookie, body: { scene: 'fishing', locationId: 'empang' } });
    expect(ra.body.roomId).toBe('empang-1');
    expect(rb.body.roomId).toBe('empang-2');
    const locked = await call('POST', '/api/presence', { cookie: a.cookie, body: { scene: 'fishing', locationId: 'laut' } });
    expect(locked.status).toBe(409);
  });

  it('admin bisa masuk lokasi terkunci untuk DEV dan room hop hanya dalam lokasi yang sama', async () => {
    const admin = await makeAdmin();
    const join = await call('POST', '/api/presence', { cookie: admin.cookie, body: { scene: 'fishing', locationId: 'laut' } });
    expect(join.status).toBe(200);
    expect((await call('POST', '/api/dev/room-hop', { cookie: admin.cookie, body: { roomId: 'laut-3' } })).status).toBe(200);
    expect((await call('POST', '/api/dev/room-hop', { cookie: admin.cookie, body: { roomId: 'empang-1' } })).status).toBe(409);
    expect((await call('POST', '/api/dev/room-hop', { cookie: admin.cookie, body: { roomId: 'bukan-room' } })).status).toBe(409);
  });

  it('room monitoring menampilkan penghuni aktif', async () => {
    const admin = await makeAdmin();
    const p = await register('penghuni');
    await call('POST', '/api/presence', { cookie: p.cookie, body: { scene: 'home' } });
    const r = await call('GET', '/api/admin/rooms', { cookie: admin.cookie });
    expect(r.status).toBe(200);
    expect(r.body.home.some((o: any) => o.username === p.username)).toBe(true);
    expect(r.body.rooms.length).toBe(18);
  });
});

describe('DEV: spawn ikan', () => {
  it('menolak spesies tidak dikenal, berat di luar rentang, dan akun tidak ada', async () => {
    const admin = await makeAdmin();
    expect((await call('POST', '/api/dev/spawn', { cookie: admin.cookie, body: { speciesId: 'ikan_palsu', weight: 1 } })).status).toBe(400);
    expect((await call('POST', '/api/dev/spawn', { cookie: admin.cookie, body: { speciesId: 'ikan_mujair', weight: 999 } })).status).toBe(400);
    expect((await call('POST', '/api/dev/spawn', { cookie: admin.cookie, body: { speciesId: 'ikan_mujair', weight: 0.5, accountId: 999999 } })).status).toBe(404);
  });

  it('ikan terakhir yang aktif di suatu lokasi tidak bisa dinonaktifkan', async () => {
    const admin = await makeAdmin();
    // Menonaktifkan ikan terakhir yang aktif di Empang harus ditolak.
    const r = await call('POST', '/api/admin/fish/ikan_mujair', { cookie: admin.cookie, body: { enabled: true } });
    expect(r.status).toBe(200);
    const locs = FISH_SPECIES.filter((f) => f.locations.includes('empang')).map((f) => f.id);
    for (const id of locs.slice(1)) await call('POST', `/api/admin/fish/${id}`, { cookie: admin.cookie, body: { enabled: false } });
    try {
      const last = await call('POST', `/api/admin/fish/${locs[0]}`, { cookie: admin.cookie, body: { enabled: false } });
      expect(last.status).toBe(409);
    } finally {
      for (const id of locs.slice(1)) await call('POST', `/api/admin/fish/${id}`, { cookie: admin.cookie, body: { enabled: true } });
    }
  });

  it('spesies yang dinonaktifkan admin tidak bisa di-spawn', async () => {
    const admin = await makeAdmin();
    await call('POST', '/api/admin/fish/ikan_lele', { cookie: admin.cookie, body: { enabled: false } });
    try {
      expect((await call('POST', '/api/dev/spawn', { cookie: admin.cookie, body: { speciesId: 'ikan_lele', weight: 0.5 } })).status).toBe(400);
      const cfg = await call('GET', '/api/public/config');
      expect(cfg.body.fish.ikan_lele).toBe(false);
    } finally {
      await call('POST', '/api/admin/fish/ikan_lele', { cookie: admin.cookie, body: { enabled: true } });
    }
  });

  it('spawn valid membuat grant, dicatat audit, dan hanya bisa diklaim sekali oleh pemilik', async () => {
    const admin = await makeAdmin();
    const player = await register('penerimaGrant');
    const spawn = await call('POST', '/api/dev/spawn', { cookie: admin.cookie, body: { speciesId: 'ikan_mujair', weight: 0.75, accountId: player.id } });
    expect(spawn.status).toBe(201);
    const grantId = spawn.body.grant.id as string;

    const pending = await call('GET', '/api/me/grants', { cookie: player.cookie });
    expect(pending.body.grants.map((g: any) => g.id)).toContain(grantId);

    const other = await register('orangLain');
    expect((await call('POST', `/api/me/grants/${grantId}/claim`, { cookie: other.cookie })).status).toBe(404);

    const claim = await call('POST', `/api/me/grants/${grantId}/claim`, { cookie: player.cookie });
    expect(claim.status).toBe(200);
    expect((await call('POST', `/api/me/grants/${grantId}/claim`, { cookie: player.cookie })).status).toBe(404);

    const audit = await call('GET', '/api/admin/audit?action=dev.spawn', { cookie: admin.cookie });
    expect(audit.body.rows.some((r: any) => r.details.grantId === grantId && r.actor_username === admin.username)).toBe(true);
  });

  it('pemain biasa tidak bisa spawn ikan', async () => {
    const p = await register('curang');
    const r = await call('POST', '/api/dev/spawn', { cookie: p.cookie, body: { speciesId: 'ikan_mujair', weight: 0.5 } });
    expect(r.status).toBe(403);
  });
});

describe('DEV: teleport dan monitor', () => {
  it('teleport divalidasi dan dicatat', async () => {
    const admin = await makeAdmin();
    expect((await call('POST', '/api/dev/teleport', { cookie: admin.cookie, body: { locationId: 'lokasi_tidak_ada' } })).status).toBe(400);
    const ok = await call('POST', '/api/dev/teleport', { cookie: admin.cookie, body: { locationId: 'waduk_dalam' } });
    expect(ok.status).toBe(200);
    const logs = await call('GET', '/api/admin/audit?action=dev.teleport', { cookie: admin.cookie });
    expect(logs.body.rows.some((r: any) => r.target === 'waduk_dalam')).toBe(true);
  });

  it('monitor DEV menampilkan pemain aktif dan turnamen aktif beserta papan peringkat', async () => {
    const admin = await makeAdmin();
    const t = await call('POST', '/api/admin/tournaments', {
      cookie: admin.cookie,
      body: { name: 'Lomba Empang', locationId: 'empang', startsAt: new Date(Date.now() - 3600_000).toISOString(), endsAt: new Date(Date.now() + 3600_000).toISOString(), status: 'active' },
    });
    expect(t.status).toBe(201);
    const pl = await register('lomba');
    const catchRes = await call('POST', '/api/telemetry/catch', { cookie: pl.cookie, body: { speciesId: 'ikan_mujair', locationId: 'empang', rarity: 'common', weight: 0.8 } });
    expect(catchRes.status).toBe(200);
    const monitor = await call('GET', '/api/dev/monitor', { cookie: admin.cookie });
    expect(monitor.status).toBe(200);
    expect(monitor.body.tournaments.some((x: any) => x.name === 'Lomba Empang' && x.leaderboard.some((r: any) => r.username === pl.username))).toBe(true);
  });
});

describe('telemetri dan ekonomi', () => {
  it('menolak data tangkapan yang tidak konsisten dengan katalog', async () => {
    const p = await register('telemetri');
    expect((await call('POST', '/api/telemetry/catch', { cookie: p.cookie, body: { speciesId: 'ikan_mujair', locationId: 'laut', rarity: 'common', weight: 0.5 } })).status).toBe(400);
    expect((await call('POST', '/api/telemetry/catch', { cookie: p.cookie, body: { speciesId: 'ikan_mujair', locationId: 'empang', rarity: 'mythical', weight: 0.5 } })).status).toBe(400);
    expect((await call('POST', '/api/telemetry/catch', { cookie: p.cookie, body: { speciesId: 'ikan_mujair', locationId: 'empang', rarity: 'common', weight: 50 } })).status).toBe(400);
  });

  it('penjualan yang sama tidak tercatat dua kali', async () => {
    const p = await register('jual');
    const a = await call('POST', '/api/telemetry/sale', { cookie: p.cookie, body: { ledgerRef: 'fish_sale-1', coins: 20 } });
    const b = await call('POST', '/api/telemetry/sale', { cookie: p.cookie, body: { ledgerRef: 'fish_sale-1', coins: 20 } });
    expect(a.body.recorded).toBe(true);
    expect(b.body.recorded).toBe(false);
  });

  it('economy snapshot dan audit mencerminkan data nyata', async () => {
    const admin = await makeAdmin();
    const r = await call('GET', '/api/admin/economy', { cookie: admin.cookie });
    expect(r.status).toBe(200);
    expect(r.body.today.catches).toBeGreaterThanOrEqual(1);
    expect(r.body.config.economy.dailySellCap).toBe(60);
  });
});

describe('lokasi, turnamen, event, pengaturan', () => {
  it('lokasi awal tidak bisa dinonaktifkan; override lokasi langsung terlihat di konfigurasi publik', async () => {
    const admin = await makeAdmin();
    expect((await call('POST', '/api/admin/locations/empang', { cookie: admin.cookie, body: { available: false } })).status).toBe(409);
    expect((await call('POST', '/api/admin/locations/danau_tenang', { cookie: admin.cookie, body: { available: true } })).status).toBe(200);
    try {
      const cfg = await call('GET', '/api/public/config');
      expect(cfg.body.locations.danau_tenang).toBe(true);
      const p = await register('danau');
      expect((await call('POST', '/api/presence', { cookie: p.cookie, body: { scene: 'fishing', locationId: 'danau_tenang' } })).status).toBe(200);
    } finally {
      await call('POST', '/api/admin/locations/danau_tenang', { cookie: admin.cookie, body: { available: false } });
    }
  });

  it('turnamen menolak durasi terbalik dan lokasi tidak dikenal', async () => {
    const admin = await makeAdmin();
    const now = Date.now();
    const bad = await call('POST', '/api/admin/tournaments', {
      cookie: admin.cookie,
      body: { name: 'Terbalik', locationId: 'empang', startsAt: new Date(now + 3600_000).toISOString(), endsAt: new Date(now).toISOString() },
    });
    expect(bad.status).toBe(400);
    const unknown = await call('POST', '/api/admin/tournaments', {
      cookie: admin.cookie,
      body: { name: 'Lokasi', locationId: 'mars', startsAt: new Date(now).toISOString(), endsAt: new Date(now + 3600_000).toISOString() },
    });
    expect(unknown.status).toBe(400);
  });

  it('event aktif muncul di konfigurasi publik dan bisa dimatikan admin', async () => {
    const admin = await makeAdmin();
    const ev = await call('POST', '/api/admin/events', {
      cookie: admin.cookie,
      body: { title: 'Hujan Ikan', kind: 'bonus_rarity', description: 'Rarity naik', startsAt: new Date(Date.now() - 60_000).toISOString(), endsAt: new Date(Date.now() + 3600_000).toISOString() },
    });
    expect(ev.status).toBe(201);
    let cfg = await call('GET', '/api/public/config');
    expect(cfg.body.events.some((e: any) => e.title === 'Hujan Ikan')).toBe(true);
    await call('POST', `/api/admin/events/${ev.body.event.id}`, { cookie: admin.cookie, body: { active: false } });
    cfg = await call('GET', '/api/public/config');
    expect(cfg.body.events.some((e: any) => e.title === 'Hujan Ikan')).toBe(false);
  });

  it('pengaturan kosong ditolak; pengumuman tersimpan dan tercatat', async () => {
    const admin = await makeAdmin();
    expect((await call('POST', '/api/admin/settings', { cookie: admin.cookie, body: {} })).status).toBe(400);
    const ok = await call('POST', '/api/admin/settings', { cookie: admin.cookie, body: { announcement: 'Selamat datang!' } });
    expect(ok.body.settings.announcement).toBe('Selamat datang!');
    const cfg = await call('GET', '/api/public/config');
    expect(cfg.body.announcement).toBe('Selamat datang!');
    await call('POST', '/api/admin/settings', { cookie: admin.cookie, body: { announcement: '' } });
  });

  it('daftar pemain mendukung pencarian dan dibatasi halaman', async () => {
    const admin = await makeAdmin();
    const r = await call('GET', `/api/admin/players?q=${encodeURIComponent('penghuni')}`, { cookie: admin.cookie });
    expect(r.status).toBe(200);
    expect(r.body.rows.every((x: any) => x.username.includes('penghuni'))).toBe(true);
  });
});
