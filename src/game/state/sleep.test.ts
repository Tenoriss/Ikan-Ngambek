import { describe, expect, it } from 'vitest';
import { ECONOMY } from '../config/economy';
import { SLEEP_OPTIONS, SLEEP_STAMINA_PER_SECOND, sleepOptionsFor, sleepOutcome, sleepStaminaAt } from './sleep';

const morning = SLEEP_OPTIONS.find((o) => o.id === 'morning')!;
const nap = SLEEP_OPTIONS.find((o) => o.id === 'nap')!;

describe('progres stamina saat tidur', () => {
  it('naik bertahap, tidak langsung penuh', () => {
    const at2 = sleepStaminaAt(10, 2);
    expect(at2).toBeCloseTo(10 + 2 * SLEEP_STAMINA_PER_SECOND, 5);
    expect(at2).toBeLessThan(ECONOMY.maxStamina);
  });

  it('tidak melewati maksimum', () => {
    expect(sleepStaminaAt(90, 1000)).toBe(ECONOMY.maxStamina);
  });

  it('waktu negatif dianggap nol', () => {
    expect(sleepStaminaAt(40, -5)).toBe(40);
  });
});

describe('opsi tidur', () => {
  it('siang: bisa tidur sampai pagi atau sebentar sampai malam', () => {
    expect(sleepOptionsFor('day').map((o) => o.id)).toEqual(['morning', 'nap']);
  });

  it('malam: hanya tidur sampai pagi', () => {
    expect(sleepOptionsFor('night').map((o) => o.id)).toEqual(['morning']);
  });
});

describe('hasil bangun', () => {
  it('tidur sampai selesai: waktu berganti ke target dan stamina sesuai durasi', () => {
    const out = sleepOutcome('night', morning, 20, morning.durationSec + 10);
    expect(out.completed).toBe(true);
    expect(out.clock).toBe('day');
    expect(out.stamina).toBe(sleepStaminaAt(20, morning.durationSec));
  });

  it('bangun lebih awal: waktu tidak berganti, stamina sebagian', () => {
    const out = sleepOutcome('night', morning, 20, 3);
    expect(out.completed).toBe(false);
    expect(out.clock).toBe('night');
    expect(out.stamina).toBeCloseTo(20 + 3 * SLEEP_STAMINA_PER_SECOND, 5);
  });

  it('tidur sebentar dari siang sampai malam', () => {
    const out = sleepOutcome('day', nap, 30, nap.durationSec);
    expect(out.clock).toBe('night');
    expect(out.stamina).toBeLessThan(ECONOMY.maxStamina);
  });

  it('bangun cepat dari tidur sebentar tetap siang', () => {
    const out = sleepOutcome('day', nap, 30, 1);
    expect(out.clock).toBe('day');
  });
});
