import { findSpecies, findLocation, effectiveFishEnabled, loadOverrides } from '../services/catalog';
import { createFishGrant } from '../services/grants';
import { hopRoom, activePresence } from '../services/presence';
import { recordAudit } from '../services/audit';
import { getSettings } from '../services/settings';
import { listTournaments, leaderboardFor } from '../services/tournaments';
import { badRequest, notFound } from '../http/errors';
import { asInt, asNumber, asString } from '../http/validate';
import type { HandlerResult, RequestContext } from '../http/app';
import type { RouteDef, RouteDeps } from './index';
import type { LocationId } from '../../game/types';

/**
 * Alat DEV untuk karakter DEV. Semua rute hanya untuk ADMIN dan setiap tindakan dicatat di audit log.
 */
export function devRoutes({ db }: RouteDeps): RouteDef[] {
  const actorOf = (ctx: RequestContext) => ({ id: ctx.actor!.id, username: ctx.actor!.username });

  return [
    {
      method: 'POST' as const,
      path: '/api/dev/teleport',
      access: 'admin' as const,
      handler: async (ctx): Promise<HandlerResult> => {
        const locationId = asString(ctx.body.locationId, 'Lokasi', 1, 40);
        const loc = findLocation(locationId);
        if (!loc) throw badRequest('Lokasi tidak dikenal');
        // DEV boleh teleport ke lokasi yang belum dibuka; ini tindakan debugging dan selalu diaudit.
        await recordAudit(db, {
          actor: actorOf(ctx),
          action: 'dev.teleport',
          target: loc.id,
          details: { locationAvailableByDefault: loc.available },
          ip: ctx.ip,
        });
        return { body: { locationId: loc.id, name: loc.name } };
      },
    },
    {
      method: 'POST' as const,
      path: '/api/dev/room-hop',
      access: 'admin' as const,
      handler: async (ctx): Promise<HandlerResult> => {
        const roomId = asString(ctx.body.roomId, 'Room', 3, 40);
        const from = await db.query<{ room_id: string | null }>('SELECT room_id FROM presence WHERE account_id = $1', [ctx.actor!.id]);
        const newRoom = await hopRoom(db, ctx.actor!.id, roomId);
        await recordAudit(db, { actor: actorOf(ctx), action: 'dev.room_hop', target: newRoom, details: { from: from[0]?.room_id ?? null }, ip: ctx.ip });
        return { body: { roomId: newRoom } };
      },
    },
    {
      method: 'POST' as const,
      path: '/api/dev/spawn',
      access: 'admin' as const,
      handler: async (ctx): Promise<HandlerResult> => {
        const species = findSpecies(asString(ctx.body.speciesId, 'Spesies', 1, 60));
        if (!species) throw badRequest('Spesies tidak dikenal');
        const overrides = await loadOverrides(db);
        if (!effectiveFishEnabled(overrides, species.id)) throw badRequest('Spesies ini sedang dinonaktifkan oleh admin');
        const weight = Math.round(asNumber(ctx.body.weight, 'Berat', species.minWeight, species.maxWeight) * 100) / 100;
        const accountId = ctx.body.accountId === undefined ? ctx.actor!.id : asInt(ctx.body.accountId, 'accountId', 1, 2_147_483_647);
        const target = await db.query<{ id: number; username: string }>('SELECT id, username FROM accounts WHERE id = $1', [accountId]);
        if (!target[0]) throw notFound('Akun tujuan tidak ditemukan');
        const grant = await createFishGrant(db, { accountId, speciesId: species.id, weight, createdBy: ctx.actor!.id });
        await recordAudit(db, {
          actor: actorOf(ctx),
          action: 'dev.spawn_fish',
          target: String(accountId),
          details: { grantId: grant.id, speciesId: species.id, weight, targetUsername: target[0].username },
          ip: ctx.ip,
        });
        return { status: 201, body: { grant } };
      },
    },
    {
      method: 'GET' as const,
      path: '/api/dev/monitor',
      access: 'admin' as const,
      handler: async (ctx): Promise<HandlerResult> => {
        const now = new Date();
        const [presence, tournaments, settings] = await Promise.all([activePresence(db, now), listTournaments(db), getSettings(db)]);
        const activeTournaments = tournaments.filter((t) => t.status === 'active');
        const leaderboards = await Promise.all(
          activeTournaments.map(async (t) => ({ tournamentId: t.id, name: t.name, locationId: t.locationId as LocationId, leaderboard: await leaderboardFor(db, t) })),
        );
        return {
          body: {
            serverTime: now.toISOString(),
            you: { id: ctx.actor!.id, username: ctx.actor!.username, role: ctx.actor!.role },
            settings,
            players: presence.map((p) => ({
              accountId: p.account_id,
              username: p.username,
              role: p.role,
              scene: p.scene,
              locationId: p.location_id,
              roomId: p.room_id,
              lastSeen: new Date(p.last_seen).toISOString(),
            })),
            tournaments: leaderboards,
            debug: {
              nodeVersion: process.version,
              databaseEngine: 'PostgreSQL (PGlite)',
              presenceTtlSec: 60,
              uptimeSec: Math.round(process.uptime()),
            },
          },
        };
      },
    },
  ];
}
