import { describe, expect, it } from 'vitest';
import { ECONOMY } from '../config/economy';
import { FREE_WORM_COOLDOWN_MS } from '../config/equipment';
import {
  applyCatch,
  buyBait,
  claimFreeWorms,
  createNewPlayer,
  remainingSellAllowance,
  regenStamina,
  sellFish,
  spendStamina,
  type PlayerState,
  type CaughtFish,
  isStateValid,
} from './playerState';
import { wibDayKey } from './dayKey';
import { loadState, saveState, type KeyValueStorage } from './storage';

const NOW = Date.UTC(2026, 11, 29, 3, 0, 0);
const DAY = '2026-12-29';

const catchOf = (tripId: string, speciesId: string, weight: number, value: number) => ({
  uid: `uid-${tripId}`,
  tripId,
  speciesId,
  weight,
  value,
  rarity: 'common' as const,
  locationId: 'empang' as const,
  isNewSpecies: false,
  isPersonalRecord: false,
});

const fish = (uid: string, value: number): CaughtFish => ({
  uid, speciesId: 'ikan_lele', weight: 1, value, rarity: 'common', locationId: 'empang', caughtAt: NOW,
});

function withFish(state: PlayerState, items: CaughtFish[]): PlayerState {
  return { ...state, inventory: items };
}

describe('player state: catches', () => {
  it('stores a catch and grants discovery reward only once per species', () => {
    let s = createNewPlayer('Aten', NOW, DAY);
    const first = applyCatch(s, catchOf('t1', 'ikan_lele', 0.8, 10), NOW);
    expect(first.stored).toBe(true);
    expect(first.isNewSpecies).toBe(true);
    expect(first.state.coins).toBe(s.coins + 5);
    s = first.state;
    const second = applyCatch(s, catchOf('t2', 'ikan_lele', 0.5, 6), NOW);
    expect(second.isNewSpecies).toBe(false);
    expect(second.state.coins).toBe(s.coins);
    expect(second.state.fishdex.ikan_lele.catches).toBe(2);
  });

  it('rejects a duplicate trip id (idempotency)', () => {
    const s = createNewPlayer('Aten', NOW, DAY);
    const once = applyCatch(s, catchOf('dup', 'ikan_lele', 0.8, 10), NOW).state;
    const twice = applyCatch(once, catchOf('dup', 'ikan_lele', 0.8, 10), NOW);
    expect(twice.state.inventory.length).toBe(1);
    expect(twice.state.coins).toBe(once.coins);
  });

  it('awards a personal record bonus when weight beats the best', () => {
    let s = createNewPlayer('Aten', NOW, DAY);
    s = applyCatch(s, catchOf('a', 'ikan_lele', 0.8, 10), NOW).state;
    const record = applyCatch(s, catchOf('b', 'ikan_lele', 1.1, 14), NOW);
    expect(record.isPersonalRecord).toBe(true);
    expect(record.state.coins).toBe(s.coins + ECONOMY.personalRecordReward);
    expect(record.state.fishdex.ikan_lele.bestWeight).toBe(1.1);
  });

  it('does not store fish when the bucket is full and tells the player', () => {
    let s = createNewPlayer('Aten', NOW, DAY);
    s = withFish(s, Array.from({ length: ECONOMY.inventoryCapacityFish }, (_, i) => fish(`f${i}`, 1)));
    const out = applyCatch(s, catchOf('full', 'ikan_lele', 0.8, 10), NOW);
    expect(out.stored).toBe(false);
    expect(out.state.inventory.length).toBe(ECONOMY.inventoryCapacityFish);
    expect(out.notices.join(' ')).toMatch(/penuh/);
  });

  it('a catch wears the rod by one durability point', () => {
    const s = createNewPlayer('Aten', NOW, DAY);
    const out = applyCatch(s, catchOf('w', 'ikan_lele', 0.8, 10), NOW);
    expect(out.state.rodDurability).toBe(s.rodDurability - 1);
  });
});

describe('player state: selling and daily cap', () => {
  it('sells fish and adds coins', () => {
    const s = withFish(createNewPlayer('Aten', NOW, DAY), [fish('a', 20), fish('b', 15)]);
    const out = sellFish(s, ['a', 'b'], NOW, DAY);
    expect(out.coinsGained).toBe(35);
    expect(out.capped).toBe(false);
    expect(out.state.inventory).toHaveLength(0);
  });

  it('caps sale coins at the daily limit and removes sold fish', () => {
    let s = withFish(createNewPlayer('Aten', NOW, DAY), [fish('a', 50), fish('b', 50)]);
    const out = sellFish(s, ['a', 'b'], NOW, DAY);
    expect(out.coinsGained).toBe(ECONOMY.dailySellCap);
    expect(out.capped).toBe(true);
    expect(out.state.inventory).toHaveLength(0);
    s = out.state;
    expect(remainingSellAllowance(s, DAY)).toBe(0);
  });

  it('daily cap resets on the WIB day boundary', () => {
    const s = withFish(createNewPlayer('Aten', NOW, DAY), [fish('a', 60), fish('b', 30)]);
    const day1 = sellFish(s, ['a'], NOW, DAY).state;
    const day1b = sellFish(withFish(day1, [fish('b', 30)]), ['b'], NOW, DAY);
    expect(day1b.coinsGained).toBe(0);
    // 2026-12-29 17:00 UTC is 2026-12-30 00:00 WIB.
    const nextDay = wibDayKey(new Date(Date.UTC(2026, 11, 29, 17, 0, 0)));
    expect(nextDay).toBe('2026-12-30');
    const day2 = sellFish(withFish(day1, [fish('c', 30)]), ['c'], NOW, nextDay);
    expect(day2.coinsGained).toBe(30);
  });

  it('refuses to sell nothing', () => {
    expect(() => sellFish(createNewPlayer('Aten', NOW, DAY), [], NOW, DAY)).toThrow();
  });
});

describe('player state: stamina, worms and bait', () => {
  it('regenerates stamina over time and never exceeds max', () => {
    let s = { ...createNewPlayer('Aten', NOW, DAY), stamina: 50 };
    s = regenStamina(s, NOW + 30_000);
    expect(s.stamina).toBeCloseTo(60, 5);
    s = regenStamina(s, NOW + 10_000_000);
    expect(s.stamina).toBe(ECONOMY.maxStamina);
  });

  it('spending stamina validates the balance', () => {
    const s = { ...createNewPlayer('Aten', NOW, DAY), stamina: 3 };
    expect(() => spendStamina(s, 5, NOW)).toThrow();
    expect(spendStamina({ ...s, stamina: 10 }, 5, NOW).stamina).toBe(5);
  });

  it('free worms have a cooldown', () => {
    const s = createNewPlayer('Aten', NOW, DAY);
    const claimed = claimFreeWorms(s, NOW);
    expect(claimed.baits.worm).toBe(s.baits.worm + 5);
    expect(() => claimFreeWorms(claimed, NOW + FREE_WORM_COOLDOWN_MS - 1)).toThrow();
    expect(claimFreeWorms(claimed, NOW + FREE_WORM_COOLDOWN_MS).baits.worm).toBe(s.baits.worm + 10);
  });

  it('buying bait checks coins and records the ledger', () => {
    const s = createNewPlayer('Aten', NOW, DAY);
    expect(() => buyBait(s, 'special_bait', 5, NOW)).toThrow(/Koin/);
    const out = buyBait(s, 'small_bait', 2, NOW);
    expect(out.coins).toBe(s.coins - 30);
    expect(out.baits.small_bait).toBe(2);
    expect(out.ledger.at(-1)?.type).toBe('bait_purchase');
  });

  it('cannot buy the free worm through the shop', () => {
    expect(() => buyBait(createNewPlayer('Aten', NOW, DAY), 'worm', 1, NOW)).toThrow();
  });
});

describe('storage', () => {
  const memory = (): KeyValueStorage & { data: Map<string, string> } => {
    const data = new Map<string, string>();
    return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
  };

  it('round-trips a save', () => {
    const st = memory();
    const s = createNewPlayer('Aten', NOW, DAY);
    saveState(st, s, 'k');
    expect(loadState(st, 'k')).toEqual(s);
  });

  it('ignores corrupt or foreign saves', () => {
    const st = memory();
    st.setItem('k', '{not json');
    expect(loadState(st, 'k')).toBeNull();
    st.setItem('k', JSON.stringify({ version: 99 }));
    expect(loadState(st, 'k')).toBeNull();
    expect(isStateValid(null)).toBe(false);
  });
});
