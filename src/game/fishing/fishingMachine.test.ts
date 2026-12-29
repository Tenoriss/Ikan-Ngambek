import { describe, expect, it } from 'vitest';
import { BAITS, RODS } from '../config/equipment';
import { FISH_SPECIES } from '../config/fish';
import { LOCATIONS } from '../config/locations';
import { createRng } from '../core/rng';
import { FishingMachine, TUNING } from './fishingMachine';
import type { FishingPhase } from '../types';

/** Reads the phase through a function so TypeScript does not narrow it across mutating calls. */
const phaseOf = (m: FishingMachine): FishingPhase => m.phase;

const make = (seed = 1, pool = FISH_SPECIES) =>
  new FishingMachine({ location: LOCATIONS.empang, rod: RODS.bambu_sederhana, bait: BAITS.worm, rng: createRng(seed), fishPool: pool });

/** Casts and lands on the sweet spot, then waits until bite (or until the machine leaves waiting). */
function castAndWaitForBite(m: FishingMachine): void {
  m.beginCast();
  // Advance the power meter until it sits in the middle of the sweet spot, then release.
  for (let i = 0; i < 5000; i++) {
    m.step(1 / 120, { holding: false, tap: false });
    if (m.castPower >= 0.5 && m.castPower <= 0.52) break;
  }
  m.releaseCast();
  for (let i = 0; i < 10000 && phaseOf(m) === 'waiting'; i++) m.step(0.05, { holding: false, tap: false });
}

describe('FishingMachine phases', () => {
  it('starts idle and can cast', () => {
    const m = make();
    expect(phaseOf(m)).toBe('idle');
    expect(m.beginCast()).toBe(true);
    expect(phaseOf(m)).toBe('casting');
  });

  it('releasing at the bank cancels the cast without a bite', () => {
    const m = make();
    m.beginCast();
    m.castPower = 0.05;
    m.releaseCast();
    expect(phaseOf(m)).toBe('idle');
    expect(m.landing).toBe('bank');
  });

  it('a landed cast reaches bite or no-bite and never skips the bite window', () => {
    const m = make(5);
    castAndWaitForBite(m);
    expect(['bite', 'idle']).toContain(phaseOf(m));
  });

  it('tapping during bite hooks the fish and starts reeling', () => {
    // Find a seed where the fish bites.
    for (let seed = 1; seed < 200; seed++) {
      const m = make(seed);
      castAndWaitForBite(m);
      if (phaseOf(m) === 'bite') {
        m.step(0.016, { holding: false, tap: true });
        expect(phaseOf(m)).toBe('reeling');
        expect(m.hooked).not.toBeNull();
        return;
      }
    }
    throw new Error('no bite found in 200 seeds');
  });

  it('missing the bite window lets the fish escape', () => {
    for (let seed = 1; seed < 200; seed++) {
      const m = make(seed);
      castAndWaitForBite(m);
      if (phaseOf(m) === 'bite') {
        m.step(TUNING.biteWindowSeconds + 0.1, { holding: false, tap: false });
        expect(phaseOf(m)).toBe('idle');
        return;
      }
    }
    throw new Error('no bite found');
  });
});

/** A simple human-like controller: hold reel while tension is below the target band, release above it. */
function playReel(m: FishingMachine, maxSeconds: number): void {
  const dt = 1 / 60;
  for (let t = 0; t < maxSeconds && phaseOf(m) === 'reeling'; t += dt) {
    const target = m.context.rod.tensionTolerance * 0.55;
    m.step(dt, { holding: m.tension < target, tap: false });
  }
}

describe('reeling', () => {
  it('a skilled controller can land an easy fish', () => {
    const easy = FISH_SPECIES.filter((f) => f.id === 'ikan_mujair');
    let caught = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const m = make(seed, easy);
      castAndWaitForBite(m);
      if (phaseOf(m) !== 'bite') continue;
      m.step(0.01, { holding: false, tap: true });
      playReel(m, 120);
      if (m.phase === 'caught') caught++;
    }
    expect(caught).toBeGreaterThanOrEqual(12);
  });

  it('holding the reel forever breaks the line', () => {
    const pool = FISH_SPECIES.filter((f) => f.id === 'ikan_mas_koki');
    for (let seed = 1; seed < 300; seed++) {
      const m = make(seed, pool);
      castAndWaitForBite(m);
      if (phaseOf(m) !== 'bite') continue;
      m.step(0.01, { holding: false, tap: true });
      for (let i = 0; i < 60 * 30 && phaseOf(m) === 'reeling'; i++) m.step(1 / 60, { holding: true, tap: false });
      expect(phaseOf(m)).toBe('line_broken');
      return;
    }
    throw new Error('no bite');
  });

  it('never reeling lets the fish escape (slack or escape meter)', () => {
    const pool = FISH_SPECIES.filter((f) => f.id === 'ikan_gurami');
    for (let seed = 1; seed < 300; seed++) {
      const m = make(seed, pool);
      castAndWaitForBite(m);
      if (phaseOf(m) !== 'bite') continue;
      m.step(0.01, { holding: false, tap: true });
      for (let i = 0; i < 60 * 60 && phaseOf(m) === 'reeling'; i++) m.step(1 / 60, { holding: false, tap: false });
      expect(phaseOf(m)).toBe('escaped');
      return;
    }
    throw new Error('no bite');
  });
});
