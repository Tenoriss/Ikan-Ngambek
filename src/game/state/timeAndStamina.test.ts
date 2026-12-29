import { describe, expect, it } from 'vitest';
import { createNewPlayer, drainWalkStamina, finishSleep, setTimeOfDay, timeOfDayOf } from './playerState';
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

  it('hasil tidur menulis stamina dan waktu', () => {
    let s = createNewPlayer('Uji', T0, DAY);
    s = drainWalkStamina(s, 80, T0);
    s = setTimeOfDay(s, 'night');
    const woke = finishSleep(s, { clock: 'day', stamina: 70 }, T0 + 5000);
    expect(woke.stamina).toBe(70);
    expect(timeOfDayOf(woke)).toBe('day');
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
