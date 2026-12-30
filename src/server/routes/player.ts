import { heartbeat } from '../services/presence';
import { recordCatch, recordSale } from '../services/telemetry';
import { pendingGrants, claimGrant } from '../services/grants';
import { effectiveLocationAvailable, findLocation, findSpecies, loadOverrides } from '../services/catalog';
import { badRequest, conflict, notFound } from '../http/errors';
import { asInt, asNumber, asOneOf, asString } from '../http/validate';
import type { HandlerResult } from '../http/app';
import type { RouteDef, RouteDeps } from './index';
import { ECONOMY } from '../../game/config/economy';
import type { LocationId } from '../../game/types';
import { LOCATION_ORDER } from '../../game/config/locations';
import { findTournamentFish } from '../../shared/tournamentFish';

/** Endpoint pemain. Dilindungi sesi dan mode pemeliharaan. */
export function playerRoutes({ db }: RouteDeps): RouteDef[] {
  return [
    {
      method: 'POST' as const,
      path: '/api/presence',
      access: 'player' as const,
      handler: async ({ body, actor }): Promise<HandlerResult> => {
        const scene = asOneOf(body.scene, 'scene', ['home', 'fishing'] as const);
        let locationId: LocationId | null = null;
        if (scene === 'fishing') {
          const id = asString(body.locationId, 'locationId', 1, 40);
          const loc = findLocation(id);
          if (!loc) throw badRequest('Lokasi tidak dikenal');
          // Ketersediaan efektif = override admin, atau nilai bawaan jika tidak ada override.
          // ADMIN (karakter DEV) boleh masuk ke lokasi yang belum dibuka untuk pengujian.
          const overrides = await loadOverrides(db);
          if (!effectiveLocationAvailable(overrides, loc.id) && actor!.role !== 'ADMIN') {
            throw conflict('Lokasi ini belum tersedia');
          }
          locationId = loc.id;
        }
        return { body: await heartbeat(db, { id: actor!.id }, scene, locationId) };
      },
    },
    {
      method: 'POST' as const,
      path: '/api/telemetry/catch',
      access: 'player' as const,
      handler: async ({ body, actor }): Promise<HandlerResult> => {
        const speciesId = asString(body.speciesId, 'speciesId', 1, 60);
        const tournament = findTournamentFish(speciesId);
        // Ikan turnamen tidak ada di katalog biasa; rentang berat dan rarity-nya dari daftar turnamen.
        const species = tournament
          ? { locations: LOCATION_ORDER as readonly string[], rarity: tournament.rarity, minWeight: tournament.minWeight, maxWeight: tournament.maxWeight }
          : findSpecies(speciesId);
        if (!species) throw badRequest('Spesies tidak dikenal');
        const locationId = asString(body.locationId, 'locationId', 1, 40);
        if (!(species.locations as readonly string[]).includes(locationId)) throw badRequest('Spesies tidak ada di lokasi itu');
        const rarity = asOneOf(body.rarity, 'rarity', [species.rarity] as const);
        const weight = asNumber(body.weight, 'weight', species.minWeight - 0.01, species.maxWeight + 0.01);
        await recordCatch(db, actor!.id, { speciesId, locationId, rarity, weight: Math.round(weight * 100) / 100 });
        return { body: { ok: true } };
      },
    },
    {
      method: 'POST' as const,
      path: '/api/telemetry/sale',
      access: 'player' as const,
      handler: async ({ body, actor }): Promise<HandlerResult> => {
        const ledgerRef = asString(body.ledgerRef, 'ledgerRef', 1, 80);
        const coins = asInt(body.coins, 'coins', 1, ECONOMY.dailySellCap);
        const recorded = await recordSale(db, actor!.id, ledgerRef, coins);
        return { body: { recorded } };
      },
    },
    {
      method: 'GET' as const,
      path: '/api/me/grants',
      access: 'player' as const,
      handler: async ({ actor }): Promise<HandlerResult> => ({ body: { grants: await pendingGrants(db, actor!.id) } }),
    },
    {
      method: 'POST' as const,
      path: '/api/me/grants/:id/claim',
      access: 'player' as const,
      handler: async ({ params, actor }): Promise<HandlerResult> => {
        const grant = await claimGrant(db, actor!.id, params.id);
        if (!grant) throw notFound('Grant tidak ditemukan atau sudah diklaim');
        return { body: { grant } };
      },
    },
  ];
}

