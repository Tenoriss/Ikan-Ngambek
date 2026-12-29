import { describe, expect, it } from 'vitest';
import { BAITS } from '../config/equipment';
import { FISH_SPECIES } from '../config/fish';
import { LOCATIONS } from '../config/locations';
import { createRng } from '../core/rng';
import { rollCatch, speciesWeight, valueOf } from './catchRoller';

describe('catchRoller', () => {
  it('only rolls species that live in the location', () => {
    const rng = createRng(3);
    const pool = [...FISH_SPECIES, { ...FISH_SPECIES[0], id: 'ikan_laut_test', locations: ['laut' as const] }];
    for (let i = 0; i < 500; i++) {
      const roll = rollCatch(rng, pool, LOCATIONS.empang, BAITS.worm);
      expect(roll.species.locations).toContain('empang');
    }
  });

  it('keeps weight inside the species range', () => {
    const rng = createRng(9);
    for (let i = 0; i < 500; i++) {
      const roll = rollCatch(rng, FISH_SPECIES, LOCATIONS.empang, BAITS.worm);
      expect(roll.weight).toBeGreaterThanOrEqual(roll.species.minWeight);
      expect(roll.weight).toBeLessThanOrEqual(roll.species.maxWeight);
    }
  });

  it('rarer fish appear less often with plain worms', () => {
    const rng = createRng(11);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 20000; i++) {
      const id = rollCatch(rng, FISH_SPECIES, LOCATIONS.empang, BAITS.worm).species.id;
      counts[id] = (counts[id] ?? 0) + 1;
    }
    expect(counts.ikan_mujair).toBeGreaterThan(counts.ikan_nila);
    expect(counts.ikan_nila).toBeGreaterThan(counts.ikan_gurami);
    expect(counts.ikan_gurami).toBeGreaterThan(counts.ikan_mas_koki);
  });

  it('special bait boosts species that prefer it', () => {
    const gurami = FISH_SPECIES.find((f) => f.id === 'ikan_gurami')!;
    expect(speciesWeight(gurami, BAITS.special_bait)).toBeGreaterThan(speciesWeight(gurami, BAITS.worm));
  });

  it('value scales with weight, rarity and location', () => {
    const mas = FISH_SPECIES.find((f) => f.id === 'ikan_mas_koki')!;
    const low = valueOf(mas, 1, LOCATIONS.empang);
    const high = valueOf(mas, 2, LOCATIONS.empang);
    expect(high).toBeGreaterThan(low);
    expect(low).toBeGreaterThanOrEqual(1);
  });
});
