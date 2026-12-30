import { recordAudit } from '../services/audit';
import { findLocation } from '../services/catalog';
import {
  cancelRoom,
  claimRewards,
  claimSeed,
  createRoom,
  getRoomForViewer,
  joinRoom,
  leaveRoom,
  seedFish,
  startRoom,
  validateDuration,
  viewRoom,
} from '../services/tournamentRooms';
import { badRequest, notFound } from '../http/errors';
import { asInt, asObject, asString } from '../http/validate';
import type { HandlerResult, RequestContext } from '../http/app';
import type { RouteDef, RouteDeps } from './index';

const actorOf = (ctx: RequestContext) => ({ id: ctx.actor!.id, username: ctx.actor!.username });

/** Parameter id dari URL berupa teks; pastikan bilangan bulat positif. */
function roomIdOf(raw: string | undefined): number {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) throw badRequest('id room tidak valid');
  return n;
}

/**
 * Endpoint room turnamen. Admin membuat, memulai, dan membatalkan room (dicatat di audit log).
 * Pemain gabung dengan kode, keluar sebelum mulai, dan melihat papan skor.
 */
export function tournamentRoomRoutes({ db }: RouteDeps): RouteDef[] {
  return [
    {
      method: 'POST' as const,
      path: '/api/admin/tournament-rooms',
      access: 'admin' as const,
      handler: async (ctx): Promise<HandlerResult> => {
        const body = asObject(ctx.body);
        const locationId = asString(body.locationId, 'locationId', 1, 40);
        if (!findLocation(locationId)) throw badRequest('Lokasi tidak dikenal');
        const durationMin = validateDuration(asInt(body.durationMin, 'durationMin', 5, 7));
        const room = await createRoom(db, { adminId: ctx.actor!.id, locationId, durationMin });
        await recordAudit(db, {
          actor: actorOf(ctx),
          action: 'tournament_room.create',
          target: String(room.id),
          details: { code: room.code, locationId, durationMin },
          ip: ctx.ip,
        });
        return { status: 201, body: { room: await viewRoom(db, room, ctx.actor!.id) } };
      },
    },
    {
      method: 'POST' as const,
      path: '/api/admin/tournament-rooms/:id/start',
      access: 'admin' as const,
      handler: async (ctx): Promise<HandlerResult> => {
        const roomId = roomIdOf(ctx.params.id);
        const room = await startRoom(db, { roomId, adminId: ctx.actor!.id });
        await recordAudit(db, {
          actor: actorOf(ctx),
          action: 'tournament_room.start',
          target: String(room.id),
          details: { code: room.code, endsAt: room.endsAt },
          ip: ctx.ip,
        });
        return { body: { room: await viewRoom(db, room, ctx.actor!.id) } };
      },
    },
    {
      method: 'POST' as const,
      path: '/api/admin/tournament-rooms/:id/seeds',
      access: 'admin' as const,
      handler: async (ctx): Promise<HandlerResult> => {
        const roomId = roomIdOf(ctx.params.id);
        const body = asObject(ctx.body);
        const fishId = asString(body.fishId, 'fishId', 1, 40);
        const spotId = asInt(body.spotId, 'spotId', 1, 99);
        const seeds = await seedFish(db, { roomId, adminId: ctx.actor!.id, fishId, spotId });
        await recordAudit(db, {
          actor: actorOf(ctx),
          action: 'tournament_room.seed',
          target: String(roomId),
          details: { fishId, spotId },
          ip: ctx.ip,
        });
        return { status: 201, body: { seeds } };
      },
    },
    {
      method: 'POST' as const,
      path: '/api/admin/tournament-rooms/:id/cancel',
      access: 'admin' as const,
      handler: async (ctx): Promise<HandlerResult> => {
        const roomId = roomIdOf(ctx.params.id);
        const room = await cancelRoom(db, { roomId, adminId: ctx.actor!.id });
        await recordAudit(db, {
          actor: actorOf(ctx),
          action: 'tournament_room.cancel',
          target: String(room.id),
          details: { code: room.code },
          ip: ctx.ip,
        });
        return { body: { room: await viewRoom(db, room, ctx.actor!.id) } };
      },
    },
    {
      method: 'POST' as const,
      path: '/api/tournament-rooms/join',
      access: 'player' as const,
      handler: async (ctx): Promise<HandlerResult> => {
        const body = asObject(ctx.body);
        const code = asString(body.code, 'code', 4, 8);
        const room = await joinRoom(db, { code, accountId: ctx.actor!.id });
        return { body: { room: await viewRoom(db, room, ctx.actor!.id) } };
      },
    },
    {
      method: 'POST' as const,
      path: '/api/tournament-rooms/:id/seeds/claim',
      access: 'player' as const,
      handler: async (ctx): Promise<HandlerResult> => {
        const roomId = roomIdOf(ctx.params.id);
        const body = asObject(ctx.body);
        const fishId = asString(body.fishId, 'fishId', 1, 40);
        const claimed = await claimSeed(db, { roomId, accountId: ctx.actor!.id, fishId });
        return { body: { claimed } };
      },
    },
    {
      method: 'POST' as const,
      path: '/api/tournament-rooms/:id/leave',
      access: 'player' as const,
      handler: async (ctx): Promise<HandlerResult> => {
        const roomId = roomIdOf(ctx.params.id);
        await leaveRoom(db, { roomId, accountId: ctx.actor!.id });
        return { body: { ok: true } };
      },
    },
    {
      method: 'GET' as const,
      path: '/api/tournament-rooms/:id',
      access: 'player' as const,
      handler: async (ctx): Promise<HandlerResult> => {
        const roomId = roomIdOf(ctx.params.id);
        const room = await getRoomForViewer(db, roomId);
        if (!room) throw notFound('Room tidak ditemukan');
        return { body: { room: await viewRoom(db, room, ctx.actor!.id) } };
      },
    },
      {
      method: 'POST' as const,
      path: '/api/me/tournament-rewards/claim',
      access: 'player' as const,
      handler: async (ctx): Promise<HandlerResult> => {
        const result = await claimRewards(db, ctx.actor!.id);
        return { body: result };
      },
    },
  ];
}
