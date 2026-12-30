import { describe, expect, it } from 'vitest';
import { tournamentFishPool, type TournamentPoolSource } from './tournamentPool';
import { createNewPlayer, sellFish } from '../state/playerState';
import { isTournamentFishId } from '../../shared/tournamentFish';
import { findAnySpecies } from '../config/tournamentSpecies';

const NOW = Date.parse('2026-12-30T10:00:00Z');
const active = (over: Partial<TournamentPoolSource> = {}): TournamentPoolSource => ({
  status: 'active',
  locationId: 'empang',
  endsAt: new Date(NOW + 60_000).toISOString(),
  seeds: [],
  ...over,
});

describe('pool ikan turnamen', () => {
  it('tanpa room aktif atau lokasi lain, pool kosong', () => {
    expect(tournamentFishPool(null, 'empang', NOW)).toEqual([]);
    expect(tournamentFishPool(active({ status: 'waiting' }), 'empang', NOW)).toEqual([]);
    expect(tournamentFishPool(active({ locationId: 'laut' }), 'empang', NOW)).toEqual([]);
    expect(tournamentFishPool(active({ endsAt: new Date(NOW - 1).toISOString() }), 'empang', NOW)).toEqual([]);
  });

  it('ikan biasa turnamen selalu ikut; ikan langka hanya jika ada tebaran tersisa', () => {
    const ids = tournamentFishPool(active(), 'empang', NOW).map((f) => f.id);
    expect(ids).toEqual(['tf_sepat_emas', 'tf_tambakan']);
    const withSeed = tournamentFishPool(active({ seeds: [{ fishId: 'tf_arwana', caught: false }] }), 'empang', NOW).map((f) => f.id);
    expect(withSeed).toContain('tf_arwana');
    expect(withSeed).not.toContain('tf_toman');
  });

  it('tebaran yang sudah tertangkap tidak lagi masuk pool', () => {
    const ids = tournamentFishPool(active({ seeds: [{ fishId: 'tf_toman', caught: true }] }), 'empang', NOW).map((f) => f.id);
    expect(ids).not.toContain('tf_toman');
  });
});

describe('ikan turnamen', () => {
  it('bisa dicari namanya dan ditandai sebagai ikan turnamen', () => {
    expect(findAnySpecies('tf_patin')?.name).toBe('Patin Kampung');
    expect(isTournamentFishId('tf_patin')).toBe(true);
    expect(isTournamentFishId('ikan_mujair')).toBe(false);
  });

  it('tidak bisa dijual; ikan biasa di sebelahnya tetap terjual', () => {
    const base = createNewPlayer('uji', NOW, '2026-12-30');
    const state = {
      ...base,
      inventory: [
        { uid: 'a', speciesId: 'tf_patin', weight: 2, value: 50, rarity: 'rare', caughtAt: NOW, locationId: 'empang' },
        { uid: 'b', speciesId: 'ikan_mujair', weight: 0.5, value: 10, rarity: 'common', caughtAt: NOW, locationId: 'empang' },
      ] as typeof base.inventory,
    };
    expect(() => sellFish(state, ['a'], NOW, '2026-12-30')).toThrow('Ikan turnamen tidak bisa dijual');
    const out = sellFish(state, ['a', 'b'], NOW, '2026-12-30');
    expect(out.coinsGained).toBe(10);
    expect(out.state.inventory.map((f) => f.uid)).toEqual(['a']);
  });
});
