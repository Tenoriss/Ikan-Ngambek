import type { FishSpecies } from '../types';
import { findTournamentFish, type TournamentFish } from '../../shared/tournamentFish';
import { FISH_SPECIES } from './fish';
import { LOCATION_ORDER } from './locations';

/** Mengubah ikan turnamen menjadi bentuk FishSpecies agar bisa dipakai mesin memancing dan UI. */
export function tournamentSpecies(f: TournamentFish, locationId: string): FishSpecies {
  return {
    id: f.id,
    name: f.name,
    description: `Ikan turnamen. Hanya dari tebaran admin${f.seedOnly ? '' : ' atau acak selama turnamen'}. Tidak bisa dijual.`,
    rarity: f.rarity,
    locations: [locationId as FishSpecies['locations'][number]],
    minWeight: f.minWeight,
    maxWeight: f.maxWeight,
    pricePerKg: f.pricePerKg,
    resistance: f.rarity === 'legendary' ? 74 : f.rarity === 'rare' ? 52 : 26,
    difficulty: f.rarity === 'legendary' ? 5 : f.rarity === 'rare' ? 3 : 1,
    spawnWeight: 100,
    preferredBaits: ['fish_bait', 'small_bait'],
    bodyColor: 0xf2c46d,
    finColor: 0xd9893b,
    traits: ['Ikan turnamen'],
  };
}

/** Pencarian spesies untuk UI: katalog biasa dulu, lalu ikan turnamen. */
export function findAnySpecies(id: string): FishSpecies | undefined {
  const normal = FISH_SPECIES.find((f) => f.id === id);
  if (normal) return normal;
  const t = findTournamentFish(id);
  return t ? tournamentSpecies(t, LOCATION_ORDER[0]) : undefined;
}
