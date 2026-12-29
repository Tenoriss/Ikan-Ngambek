import { describe, expect, it } from 'vitest';
import { createNewPlayer, drainWalkStamina, setTimeOfDay, sleepThrough, timeOfDayOf } from './playerState';
import { ECONOMY } from '../config/economy';

const T0 = 1_000_000;
const DAY = '2026-12-29';

describe('stamina berjalan dan tidur', () => {
  it('berjalan menguras stamina', () => {
    const s = createNewPlayer('Uji', T0, DAY);
    const after = drainWalkStamina(s, 10, T0);
    expect(after.stamina).toBeCloseTo(ECONOMY.startingStamina - 10 * ECONOMY.walkStaminaPerSecond, 5);
  });

  it('stamina tidak pernah turun di bawah 0', () => {
    const s = createNewPlayer('Uji', T0, DAY);
    const after = drainWalkStamina(s, 10_000, T0);
    expect(after.stamina).toBe(0);
  });

  it('tidur memulihkan stamina penuh dan mengubah waktu ke siang', () => {
    let s = createNewPlayer('Uji', T0, DAY);
    s = drainWalkStamina(s, 80, T0);
    s = setTimeOfDay(s, 'night');
    const slept = sleepThrough(s, T0 + 5000);
    expect(slept.stamina).toBe(ECONOMY.maxStamina);
    expect(timeOfDayOf(slept)).toBe('day');
  });
});

describe('siklus siang dan malam', () => {
  it('save lama tanpa field clock dianggap siang', () => {
    const s = createNewPlayer('Uji', T0, DAY);
    delete s.clock;
    expect(timeOfDayOf(s)).toBe('day');
  });

  it('setTimeOfDay menyimpan malam dan tidak mengubah stamina', () => {
    const s = createNewPlayer('Uji', T0, DAY);
    const night = setTimeOfDay(s, 'night');
    expect(timeOfDayOf(night)).toBe('night');
    expect(night.stamina).toBe(s.stamina);
  });
});
