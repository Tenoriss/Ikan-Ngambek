import { LOCATIONS } from '../config/locations';
import { FISH_SPECIES } from '../config/fish';
import { valueOf } from '../fishing/catchRoller';
import { ECONOMY } from '../config/economy';
import type { PlayerState, CaughtFish } from './playerState';
import type { FishSpecies } from '../types';

export interface FishGrant {
  id: string;
  speciesId: string;
  weight: number;
}

export type GrantOutcome =
  | { status: 'applied'; state: PlayerState }
  | { status: 'already_applied'; state: PlayerState }
  | { status: 'inventory_full'; state: PlayerState }
  | { status: 'unknown_species'; state: PlayerState };

/**
 * Menerapkan grant ikan dari server ke save lokal. Tidak mengurangi durabilitas joran dan tidak
 * menambah koin (grant admin bukan hasil memancing). Idempotensi memakai tripId `grant-<id>`
 * yang dicatat di settledTrips.
 */
export function applyFishGrant(state: PlayerState, grant: FishGrant, now: number): GrantOutcome {
  const tripId = `grant-${grant.id}`;
  if (state.settledTrips.includes(tripId)) return { status: 'already_applied', state };
  const species: FishSpecies | undefined = FISH_SPECIES.find((f) => f.id === grant.speciesId);
  if (!species) return { status: 'unknown_species', state };
  if (state.inventory.length >= ECONOMY.inventoryCapacityFish) return { status: 'inventory_full', state };

  const locationId = species.locations[0];
  const location = LOCATIONS[locationId];
  const fish: CaughtFish = {
    uid: `grant-${grant.id}`,
    speciesId: species.id,
    weight: grant.weight,
    value: valueOf(species, grant.weight, location),
    rarity: species.rarity,
    locationId,
    caughtAt: now,
  };
  const prior = state.fishdex[species.id];
  const next: PlayerState = {
    ...state,
    inventory: [...state.inventory, fish],
    fishdex: {
      ...state.fishdex,
      [species.id]: {
        catches: (prior?.catches ?? 0) + 1,
        bestWeight: Math.max(prior?.bestWeight ?? 0, grant.weight),
        firstCaughtAt: prior?.firstCaughtAt ?? now,
      },
    },
    settledTrips: [...state.settledTrips, tripId].slice(-500),
  };
  return { status: 'applied', state: next };
}
