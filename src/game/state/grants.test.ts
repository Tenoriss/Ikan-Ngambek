import { describe, expect, it } from 'vitest';
import { applyFishGrant } from './grants';
import { createNewPlayer } from './playerState';
import { ECONOMY } from '../config/economy';

const base = () => createNewPlayer('Tester', 0, '2026-12-29');

describe('applyFishGrant', () => {
  it('menambah ikan ke tas dan fishdex tanpa koin dan tanpa mengurangi joran', () => {
    const s0 = base();
    const out = applyFishGrant(s0, { id: 'g1', speciesId: 'ikan_mujair', weight: 0.7 }, 100);
    expect(out.status).toBe('applied');
    expect(out.state.inventory).toHaveLength(1);
    expect(out.state.inventory[0].weight).toBe(0.7);
    expect(out.state.fishdex.ikan_mujair.catches).toBe(1);
    expect(out.state.coins).toBe(s0.coins);
    expect(out.state.rodDurability).toBe(s0.rodDurability);
  });

  it('grant yang sama tidak pernah diterapkan dua kali', () => {
    const once = applyFishGrant(base(), { id: 'g2', speciesId: 'ikan_mujair', weight: 0.5 }, 100).state;
    const twice = applyFishGrant(once, { id: 'g2', speciesId: 'ikan_mujair', weight: 0.5 }, 200);
    expect(twice.status).toBe('already_applied');
    expect(twice.state.inventory).toHaveLength(1);
  });

  it('tas penuh menunda grant (tidak hilang)', () => {
    const full = base();
    const filled = {
      ...full,
      inventory: Array.from({ length: ECONOMY.inventoryCapacityFish }, (_, i) => ({
        uid: `u${i}`, speciesId: 'ikan_mujair', weight: 0.4, value: 5, rarity: 'common' as const, locationId: 'empang' as const, caughtAt: 0,
      })),
    };
    expect(applyFishGrant(filled, { id: 'g3', speciesId: 'ikan_mujair', weight: 0.5 }, 1).status).toBe('inventory_full');
  });

  it('menolak spesies yang tidak ada di katalog klien', () => {
    expect(applyFishGrant(base(), { id: 'g4', speciesId: 'ikan_hantu', weight: 1 }, 1).status).toBe('unknown_species');
  });
});
