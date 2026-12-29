import type { Db } from '../db/database';
import { deleteAccountSessions } from '../auth/sessions';
import { recordAudit } from '../services/audit';
import { getSettings, updateSettings, type GameSettings } from '../services/settings';
import { activePresence, allRoomIds } from '../services/presence';
import {
  PROTECTED_LOCATION,
  effectiveFishEnabled,
  effectiveLocationAvailable,
  findLocation,
  findSpecies,
  loadOverrides,
  setFishEnabled,
  setLocationAvailable,
} from '../services/catalog';
import { economySnapshot } from '../services/telemetry';
import { createTournamentRow, getTournament, leaderboardFor, listTournaments, setTournamentStatus } from '../services/tournaments';
import { createEvent, listEvents, setEventActive } from '../services/events';
import { badRequest, conflict, notFound } from '../http/errors';
import { asBoolean, asDate, asObject, asOneOf, asString } from '../http/validate';
import type { HandlerResult, RequestContext } from '../http/app';
import type { RouteDef, RouteDeps } from './index';
import { EVENT_KINDS, ROLES, ROOM_CAPACITY, TOURNAMENT_STATUSES, type Role } from '../../shared/contracts';
import { ECONOMY } from '../../game/config/economy';
import { FISH_SPECIES } from '../../game/config/fish';
import { LOCATIONS, LOCATION_ORDER } from '../../game/config/locations';
import { RODS, BAITS, STARTING_WORMS, FREE_WORM_AMOUNT, FREE_WORM_COOLDOWN_MS } from '../../game/config/equipment';
import { RARITIES, RARITY_ORDER } from '../../game/config/rarity';


const PAGE_SIZE = 25;
const MAX_TOURNAMENT_MS = 14 * 24 * 3600_000;

const pageOf = (raw: string | null): number => {
  const n = raw === null ? 1 : Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 10_000 ? n : 1;
};

const actorOf = (ctx: RequestContext) => ({ id: ctx.actor!.id, username: ctx.actor!.username });

async function roomsView(db: Db) {
  const presence = await activePresence(db);
  const byRoom = new Map<string, typeof presence>();
  for (const p of presence) {
    if (p.room_id) byRoom.set(p.room_id, [...(byRoom.get(p.room_id) ?? []), p]);
  }
  const toOccupant = (p: (typeof presence)[number]) => ({ accountId: p.account_id, username: p.username, role: p.role, lastSeen: new Date(p.last_seen).toISOString() });
  return {
    rooms: allRoomIds().map((r) => ({
      id: r.id,
      locationId: r.locationId,
      capacity: ROOM_CAPACITY,
      occupants: (byRoom.get(r.id) ?? []).map(toOccupant),
    })),
    home: presence.filter((p) => p.scene === 'home').map(toOccupant),
    activeCount: presence.length,
  };
}

export function adminRoutes({ db }: RouteDeps): RouteDef[] {
  return [
    // ---------- Overview ----------
    {
      method: 'GET' as const,
      path: '/api/admin/overview',
      access: 'admin' as const,
      handler: async (): Promise<HandlerResult> => {
        const [counts, presence, econ, tournaments, events, audit, settings, grants] = await Promise.all([
          db.query<{ accounts: number; admins: number; banned: number }>(
            "SELECT count(*)::int AS accounts, count(*) FILTER (WHERE role = 'ADMIN')::int AS admins, count(*) FILTER (WHERE banned)::int AS banned FROM accounts",
          ),
          activePresence(db),
          economySnapshot(db),
          listTournaments(db),
          listEvents(db),
          db.query('SELECT id, actor_username, action, target, created_at FROM audit_logs ORDER BY created_at DESC LIMIT 8'),
          getSettings(db),
          db.query<{ n: number }>('SELECT count(*)::int AS n FROM grants WHERE claimed_at IS NULL'),
        ]);
        const now = Date.now();
        return {
          body: {
            accounts: counts[0],
            activePlayers: presence.length,
            playingNow: presence.filter((p) => p.scene === 'fishing').length,
            catchesToday: econ.today.catches,
            coinsFromSalesToday: econ.today.coinsFromSales,
            activeTournaments: tournaments.filter((t) => t.status === 'active').length,
            activeEvents: events.filter((e) => e.active && new Date(e.startsAt).getTime() <= now && (!e.endsAt || new Date(e.endsAt).getTime() > now)).length,
            pendingGrants: grants[0]?.n ?? 0,
            settings,
            recentAudit: audit,
          },
        };
      },
    },

    // ---------- Player Management ----------
    {
      method: 'GET' as const,
      path: '/api/admin/players',
      access: 'admin' as const,
      handler: async ({ query }): Promise<HandlerResult> => {
        const q = (query.get('q') ?? '').trim().slice(0, 40);
        const page = pageOf(query.get('page'));
        const pattern = `%${q.replace(/[%_]/g, '\\$&')}%`;
        const rows = await db.query(
          `SELECT a.id, a.username, a.role, a.banned, a.created_at, a.last_login_at,
                  (SELECT count(*)::int FROM telemetry_catches c WHERE c.account_id = a.id) AS catches,
                  (SELECT p.scene FROM presence p WHERE p.account_id = a.id AND p.last_seen > now() - interval '60 seconds') AS live_scene
             FROM accounts a
            WHERE a.username ILIKE $1
            ORDER BY a.created_at DESC
            LIMIT $2 OFFSET $3`,
          [pattern, PAGE_SIZE, (page - 1) * PAGE_SIZE],
        );
        const total = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM accounts WHERE username ILIKE $1', [pattern]);
        return { body: { rows, total: total[0]?.n ?? 0, page, pageSize: PAGE_SIZE } };
      },
    },
    {
      method: 'GET' as const,
      path: '/api/admin/players/:id',
      access: 'admin' as const,
      handler: async ({ params }): Promise<HandlerResult> => {
        const id = Number(params.id);
        if (!Number.isInteger(id)) throw notFound();
        const rows = await db.query('SELECT id, username, role, banned, created_at, last_login_at FROM accounts WHERE id = $1', [id]);
        if (!rows[0]) throw notFound();
        const [catches, grants, audit, sessions] = await Promise.all([
          db.query<{ species_id: string; n: number; best: number }>(
            'SELECT species_id, count(*)::int AS n, max(weight)::float AS best FROM telemetry_catches WHERE account_id = $1 GROUP BY species_id ORDER BY n DESC',
            [id],
          ),
          db.query('SELECT id, species_id, weight, created_at, claimed_at FROM grants WHERE account_id = $1 ORDER BY created_at DESC LIMIT 20', [id]),
          db.query('SELECT id, action, target, details, created_at FROM audit_logs WHERE target = $1 OR actor_account_id = $2 ORDER BY created_at DESC LIMIT 30', [String(id), id]),
          db.query<{ n: number }>('SELECT count(*)::int AS n FROM sessions WHERE account_id = $1 AND expires_at > now()', [id]),
        ]);
        return { body: { account: rows[0], catches, grants, audit, activeSessions: sessions[0]?.n ?? 0 } };
      },
    },
    {
      method: 'POST' as const,
      path: '/api/admin/players/:id/role',
      access: 'admin' as const,
      handler: async (ctx): Promise<HandlerResult> => {
        const id = Number(ctx.params.id);
        const role = asOneOf(ctx.body.role, 'role', ROLES);
        const target = await db.query<{ id: number; username: string; role: Role }>('SELECT id, username, role FROM accounts WHERE id = $1', [id]);
        if (!target[0]) throw notFound();
        if (target[0].role === role) return { body: { ok: true, unchanged: true } };
        if (id === ctx.actor!.id && role !== 'ADMIN') throw conflict('Tidak bisa menurunkan role akun sendiri');
        if (role !== 'ADMIN') {
          const admins = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM accounts WHERE role = 'ADMIN'");
          if ((admins[0]?.n ?? 0) <= 1) throw conflict('Harus ada minimal satu ADMIN');
        }
        await db.query('UPDATE accounts SET role = $2 WHERE id = $1', [id, role]);
        await recordAudit(db, { actor: actorOf(ctx), action: 'player.set_role', target: String(id), details: { username: target[0].username, from: target[0].role, to: role }, ip: ctx.ip });
        return { body: { ok: true } };
      },
    },
    {
      method: 'POST' as const,
      path: '/api/admin/players/:id/ban',
      access: 'admin' as const,
      handler: async (ctx): Promise<HandlerResult> => {
        const id = Number(ctx.params.id);
        const banned = asBoolean(ctx.body.banned, 'banned');
        const target = await db.query<{ id: number; username: string; banned: boolean }>('SELECT id, username, banned FROM accounts WHERE id = $1', [id]);
        if (!target[0]) throw notFound();
        if (id === ctx.actor!.id) throw conflict('Tidak bisa memblokir akun sendiri');
        await db.query('UPDATE accounts SET banned = $2 WHERE id = $1', [id, banned]);
        if (banned) await deleteAccountSessions(db, id);
        await recordAudit(db, { actor: actorOf(ctx), action: 'player.set_banned', target: String(id), details: { username: target[0].username, from: target[0].banned, to: banned }, ip: ctx.ip });
        return { body: { ok: true } };
      },
    },

    // ---------- Fish Management ----------
    {
      method: 'GET' as const,
      path: '/api/admin/fish',
      access: 'admin' as const,
      handler: async (): Promise<HandlerResult> => {
        const [overrides, counts] = await Promise.all([
          loadOverrides(db),
          db.query<{ species_id: string; n: number }>('SELECT species_id, count(*)::int AS n FROM telemetry_catches GROUP BY species_id'),
        ]);
        const countMap = new Map(counts.map((c) => [c.species_id, c.n]));
        return {
          body: {
            fish: FISH_SPECIES.map((f) => ({
              id: f.id,
              name: f.name,
              rarity: f.rarity,
              locations: f.locations,
              minWeight: f.minWeight,
              maxWeight: f.maxWeight,
              pricePerKg: f.pricePerKg,
              spawnWeight: f.spawnWeight,
              enabled: effectiveFishEnabled(overrides, f.id),
              overridden: f.id in overrides.fish,
              catches: countMap.get(f.id) ?? 0,
            })),
          },
        };
      },
    },
    {
      method: 'POST' as const,
      path: '/api/admin/fish/:id',
      access: 'admin' as const,
      handler: async (ctx): Promise<HandlerResult> => {
        const species = findSpecies(ctx.params.id);
        if (!species) throw notFound('Ikan tidak ditemukan');
        const enabled = asBoolean(ctx.body.enabled, 'enabled');
        await setFishEnabled(db, species.id, enabled, actorOf(ctx), ctx.ip);
        return { body: { ok: true } };
      },
    },

    // ---------- Location Management ----------
    {
      method: 'GET' as const,
      path: '/api/admin/locations',
      access: 'admin' as const,
      handler: async (): Promise<HandlerResult> => {
        const [overrides, presence, counts, tournaments] = await Promise.all([
          loadOverrides(db),
          activePresence(db),
          db.query<{ location_id: string; n: number }>('SELECT location_id, count(*)::int AS n FROM telemetry_catches GROUP BY location_id'),
          listTournaments(db),
        ]);
        const countMap = new Map(counts.map((c) => [c.location_id, c.n]));
        return {
          body: {
            locations: LOCATION_ORDER.map((id) => {
              const l = LOCATIONS[id];
              return {
                id,
                name: l.name,
                tagline: l.tagline,
                difficulty: l.difficulty,
                priceMultiplier: l.priceMultiplier,
                staminaCost: l.staminaCost,
                defaultAvailable: l.available,
                available: effectiveLocationAvailable(overrides, id),
                overridden: id in overrides.locations,
                protected: id === PROTECTED_LOCATION,
                fishCount: FISH_SPECIES.filter((f) => f.locations.includes(id)).length,
                playersNow: presence.filter((p) => p.location_id === id).length,
                catches: countMap.get(id) ?? 0,
                activeTournaments: tournaments.filter((t) => t.locationId === id && t.status === 'active').length,
              };
            }),
          },
        };
      },
    },
    {
      method: 'POST' as const,
      path: '/api/admin/locations/:id',
      access: 'admin' as const,
      handler: async (ctx): Promise<HandlerResult> => {
        const loc = findLocation(ctx.params.id);
        if (!loc) throw notFound('Lokasi tidak ditemukan');
        const available = asBoolean(ctx.body.available, 'available');
        if (loc.id === PROTECTED_LOCATION && !available) throw conflict('Lokasi awal tidak bisa dinonaktifkan');
        await setLocationAvailable(db, loc.id, available, actorOf(ctx), ctx.ip);
        return { body: { ok: true } };
      },
    },

    // ---------- Game Economy ----------
    {
      method: 'GET' as const,
      path: '/api/admin/economy',
      access: 'admin' as const,
      handler: async (): Promise<HandlerResult> => {
        const snapshot = await economySnapshot(db);
        return {
          body: {
            ...snapshot,
            config: {
              economy: ECONOMY,
              startingWorms: STARTING_WORMS,
              freeWormAmount: FREE_WORM_AMOUNT,
              freeWormCooldownSec: FREE_WORM_COOLDOWN_MS / 1000,
              rods: Object.values(RODS).map((r) => ({ id: r.id, name: r.name, tier: r.tier, price: r.price })),
              baits: Object.values(BAITS).map((b) => ({ id: b.id, name: b.name, price: b.price, effectiveness: b.effectiveness })),
              rarities: RARITY_ORDER.map((id) => ({ id, label: RARITIES[id].label, valueMultiplier: RARITIES[id].valueMultiplier, discoveryReward: RARITIES[id].discoveryReward })),
            },
            note: 'Nilai ekonomi berasal dari konfigurasi kode. Statistik berasal dari telemetri yang dilaporkan klien.',
          },
        };
      },
    },

    // ---------- Tournament Management ----------
    {
      method: 'GET' as const,
      path: '/api/admin/tournaments',
      access: 'admin' as const,
      handler: async (): Promise<HandlerResult> => ({ body: { tournaments: await listTournaments(db) } }),
    },
    {
      method: 'POST' as const,
      path: '/api/admin/tournaments',
      access: 'admin' as const,
      handler: async (ctx): Promise<HandlerResult> => {
        const name = asString(ctx.body.name, 'Nama turnamen', 3, 60);
        const locationId = asString(ctx.body.locationId, 'Lokasi', 1, 40);
        if (!findLocation(locationId)) throw badRequest('Lokasi tidak dikenal');
        const startsAt = asDate(ctx.body.startsAt, 'Waktu mulai');
        const endsAt = asDate(ctx.body.endsAt, 'Waktu selesai');
        const duration = endsAt.getTime() - startsAt.getTime();
        if (duration <= 0) throw badRequest('Waktu selesai harus setelah waktu mulai');
        if (duration > MAX_TOURNAMENT_MS) throw badRequest('Durasi turnamen maksimal 14 hari');
        const status = ctx.body.status === undefined ? 'draft' : asOneOf(ctx.body.status, 'status', TOURNAMENT_STATUSES);
        const row = await createTournamentRow(db, { name, locationId, startsAt, endsAt, status }, ctx.actor!.id);
        await recordAudit(db, { actor: actorOf(ctx), action: 'tournament.create', target: String(row.id), details: { name, locationId, status }, ip: ctx.ip });
        return { status: 201, body: { tournament: row } };
      },
    },
    {
      method: 'GET' as const,
      path: '/api/admin/tournaments/:id',
      access: 'admin' as const,
      handler: async ({ params }): Promise<HandlerResult> => {
        const t = await getTournament(db, Number(params.id));
        if (!t) throw notFound('Turnamen tidak ditemukan');
        return { body: { tournament: t, leaderboard: await leaderboardFor(db, t) } };
      },
    },
    {
      method: 'POST' as const,
      path: '/api/admin/tournaments/:id',
      access: 'admin' as const,
      handler: async (ctx): Promise<HandlerResult> => {
        const id = Number(ctx.params.id);
        const status = asOneOf(ctx.body.status, 'status', TOURNAMENT_STATUSES);
        const before = await getTournament(db, id);
        if (!before) throw notFound('Turnamen tidak ditemukan');
        await setTournamentStatus(db, id, status);
        await recordAudit(db, { actor: actorOf(ctx), action: 'tournament.set_status', target: String(id), details: { from: before.status, to: status }, ip: ctx.ip });
        return { body: { ok: true } };
      },
    },

    // ---------- Room Monitoring ----------
    {
      method: 'GET' as const,
      path: '/api/admin/rooms',
      access: 'admin' as const,
      handler: async (): Promise<HandlerResult> => ({ body: await roomsView(db) }),
    },

    // ---------- Event Management ----------
    {
      method: 'GET' as const,
      path: '/api/admin/events',
      access: 'admin' as const,
      handler: async (): Promise<HandlerResult> => ({ body: { events: await listEvents(db) } }),
    },
    {
      method: 'POST' as const,
      path: '/api/admin/events',
      access: 'admin' as const,
      handler: async (ctx): Promise<HandlerResult> => {
        const title = asString(ctx.body.title, 'Judul event', 3, 80);
        const kind = asOneOf(ctx.body.kind, 'Jenis event', EVENT_KINDS);
        const description = ctx.body.description === undefined ? '' : asString(ctx.body.description, 'Deskripsi', 0, 300);
        const startsAt = asDate(ctx.body.startsAt, 'Waktu mulai');
        const endsAt = ctx.body.endsAt === undefined || ctx.body.endsAt === null || ctx.body.endsAt === '' ? null : asDate(ctx.body.endsAt, 'Waktu selesai');
        if (endsAt && endsAt.getTime() <= startsAt.getTime()) throw badRequest('Waktu selesai harus setelah waktu mulai');
        const row = await createEvent(db, { title, kind, description, startsAt, endsAt }, ctx.actor!.id);
        await recordAudit(db, { actor: actorOf(ctx), action: 'event.create', target: String(row.id), details: { title, kind }, ip: ctx.ip });
        return { status: 201, body: { event: row } };
      },
    },
    {
      method: 'POST' as const,
      path: '/api/admin/events/:id',
      access: 'admin' as const,
      handler: async (ctx): Promise<HandlerResult> => {
        const id = Number(ctx.params.id);
        const active = asBoolean(ctx.body.active, 'active');
        const row = await setEventActive(db, id, active);
        if (!row) throw notFound('Event tidak ditemukan');
        await recordAudit(db, { actor: actorOf(ctx), action: 'event.set_active', target: String(id), details: { active }, ip: ctx.ip });
        return { body: { event: row } };
      },
    },

    // ---------- Audit Logs ----------
    {
      method: 'GET' as const,
      path: '/api/admin/audit',
      access: 'admin' as const,
      handler: async ({ query }): Promise<HandlerResult> => {
        const action = (query.get('action') ?? '').trim().slice(0, 60);
        const page = pageOf(query.get('page'));
        const pattern = `%${action.replace(/[%_]/g, '\\$&')}%`;
        const rows = await db.query(
          `SELECT id, actor_username, action, target, details, ip, created_at FROM audit_logs
            WHERE action ILIKE $1 ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3`,
          [pattern, PAGE_SIZE, (page - 1) * PAGE_SIZE],
        );
        const total = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM audit_logs WHERE action ILIKE $1', [pattern]);
        return { body: { rows, total: total[0]?.n ?? 0, page, pageSize: PAGE_SIZE } };
      },
    },

    // ---------- System Settings ----------
    {
      method: 'GET' as const,
      path: '/api/admin/settings',
      access: 'admin' as const,
      handler: async (): Promise<HandlerResult> => ({ body: { settings: await getSettings(db) } }),
    },
    {
      method: 'POST' as const,
      path: '/api/admin/settings',
      access: 'admin' as const,
      handler: async (ctx): Promise<HandlerResult> => {
        const b = asObject(ctx.body);
        const patch: Partial<GameSettings> = {};
        if (b.maintenanceMode !== undefined) patch.maintenanceMode = asBoolean(b.maintenanceMode, 'maintenanceMode');
        if (b.registrationOpen !== undefined) patch.registrationOpen = asBoolean(b.registrationOpen, 'registrationOpen');
        if (b.announcement !== undefined) patch.announcement = asString(b.announcement, 'Pengumuman', 0, 200);
        if (Object.keys(patch).length === 0) throw badRequest('Tidak ada pengaturan yang diubah');
        const settings = await updateSettings(db, patch, actorOf(ctx), ctx.ip);
        return { body: { settings } };
      },
    },
  ];
}

