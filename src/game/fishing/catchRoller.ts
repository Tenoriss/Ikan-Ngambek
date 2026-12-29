import { RARITIES } from '../config/rarity';
import type { BaitConfig, FishSpecies, LocationConfig, RarityId } from '../types';
import { weightedPick, type Rng } from '../core/rng';

export const roundTo = (n: number, digits: number): number => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};

/**
 * Chance weight of one species at a location with a given bait.
 * Pure function so it can be audited and balanced in tests.
 */
export function speciesWeight(species: FishSpecies, bait: BaitConfig): number {
  const rarityWeight = RARITIES[species.rarity].spawnWeight;
  const baitBoost = species.preferredBaits.includes(bait.id) ? bait.effectiveness : 1;
  return rarityWeight * species.spawnWeight * baitBoost;
}

/** Picks a species available at the location. Server-authoritative in later phases. */
export function rollSpecies(rng: Rng, pool: readonly FishSpecies[], location: LocationConfig, bait: BaitConfig): FishSpecies {
  const candidates = pool.filter((f) => f.locations.includes(location.id));
  return weightedPick(rng, candidates, (f) => speciesWeight(f, bait));
}

/** Weight skewed toward the lower end: most fish are small, a few are big. */
export function rollWeight(rng: Rng, species: FishSpecies): number {
  const skewed = rng() ** 1.6;
  const w = species.minWeight + (species.maxWeight - species.minWeight) * skewed;
  return roundTo(Math.max(species.minWeight, Math.min(species.maxWeight, w)), 2);
}

export function valueOf(species: FishSpecies, weight: number, location: LocationConfig): number {
  const mult = RARITIES[species.rarity].valueMultiplier * location.priceMultiplier;
  return Math.max(1, Math.round(species.pricePerKg * weight * mult));
}

export interface RolledCatch {
  species: FishSpecies;
  weight: number;
  value: number;
  rarity: RarityId;
}

export function rollCatch(rng: Rng, pool: readonly FishSpecies[], location: LocationConfig, bait: BaitConfig): RolledCatch {
  const species = rollSpecies(rng, pool, location, bait);
  const weight = rollWeight(rng, species);
  return { species, weight, value: valueOf(species, weight, location), rarity: species.rarity };
}

