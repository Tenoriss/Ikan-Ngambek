import type { BaitConfig, FishSpecies, FishingPhase, LocationConfig, RodConfig } from '../types';
import { randomBetween, type Rng } from '../core/rng';
import { rollCatch, type RolledCatch } from './catchRoller';

/**
 * Pure fishing state machine:
 *   idle → casting (power meter) → waiting → bite → reeling → caught | escaped | line_broken
 *
 * Logic only — no rendering, no I/O. Deterministic given the injected Rng.
 * In later phases the same logic runs on the server; the client only sends inputs.
 */

export interface FishingContext {
  location: LocationConfig;
  rod: RodConfig;
  bait: BaitConfig;
  rng: Rng;
  fishPool: readonly FishSpecies[];
}

export interface FishingInput {
  /** True while the player holds the reel button (pulls line in, raises tension). */
  holding: boolean;
  /** True on the frame the player pressed the action button. */
  tap: boolean;
}

export type LandingQuality = 'perfect' | 'good' | 'poor' | 'bank';

export const TUNING = {
  castOscillationHz: 0.9,
  castSweetSpotMin: 0.42,
  castSweetSpotMax: 0.58,
  biteWindowSeconds: 1.6,
  baseBiteChance: 0.82,
  maxBiteChance: 0.95,
  safeTensionMin: 15,
  reelDecayPerSecond: 22,
  slackSeconds: 1.5,
  slackThreshold: 2,
  progressSecondsBase: 7,
  progressSecondsPerDifficulty: 2.5,
  progressDecayPerSecond: 4,
  escapeGainBase: 6,
  escapeGainPerDifficulty: 2,
  escapeRecoverPerSecond: 10,
  burstSeconds: 0.6,
} as const;

export class FishingMachine {
  phase: FishingPhase = 'idle';
  /** Power meter position 0–1 while casting. */
  castPower = 0;
  castElapsed = 0;
  landing: LandingQuality | null = null;
  waitRemaining = 0;
  willBite = false;
  biteRemaining = 0;
  /** Reel state */
  tension = 0;
  progress = 0;
  escapeMeter = 0;
  slackTime = 0;
  reelTime = 0;
  burstRemaining = 0;
  nextBurstIn = 0;
  /** Set when the fish is hooked. */
  hooked: FishSpecies | null = null;
  hookedWeight = 0;
  /** Final result, set when phase becomes caught/escaped/line_broken. */
  result: RolledCatch | null = null;
  /** Human-readable reason for the last terminal state (Indonesian). */
  message = '';
  /** Number of reel attempts finished (for rod durability). */
  finishedTrips = 0;

  constructor(private readonly ctx: FishingContext) {}

  get context(): FishingContext {
    return this.ctx;
  }

  /** Is the player allowed to start casting right now? */
  canCast(): boolean {
    return this.phase === 'idle';
  }

  beginCast(): boolean {
    if (!this.canCast()) return false;
    this.phase = 'casting';
    this.castElapsed = 0;
    this.castPower = 0;
    this.landing = null;
    this.message = '';
    return true;
  }

  /** Releases the cast; sets landing quality and starts waiting for a bite. */
  releaseCast(): void {
    if (this.phase !== 'casting') return;
    const p = this.castPower;
    if (p < 0.15) {
      this.landing = 'bank';
      this.phase = 'idle';
      this.message = 'Kail nyangkut di pinggir. Coba lagi!';
      return;
    }
    if (p >= TUNING.castSweetSpotMin && p <= TUNING.castSweetSpotMax) this.landing = 'perfect';
    else if (p >= 0.3 && p <= 0.75) this.landing = 'good';
    else this.landing = 'poor';

    const { location, bait, rng } = this.ctx;
    const landingWaitFactor = this.landing === 'perfect' ? 0.8 : this.landing === 'good' ? 1 : 1.4;
    const baseWait = randomBetween(rng, location.biteWaitMin, location.biteWaitMax);
    this.waitRemaining = (baseWait * landingWaitFactor) / bait.effectiveness;
    const landingBite = this.landing === 'perfect' ? 1.1 : this.landing === 'good' ? 1 : 0.7;
    const biteChance = Math.min(TUNING.maxBiteChance, TUNING.baseBiteChance * bait.effectiveness * landingBite);
    this.willBite = rng() < biteChance;
    this.phase = 'waiting';
    this.castPower = p;
  }

  /** Advances the simulation. Call every frame with the frame delta in seconds. */
  step(dt: number, input: FishingInput): void {
    switch (this.phase) {
      case 'casting':
        this.castElapsed += dt;
        this.castPower = 0.5 + 0.5 * Math.sin(this.castElapsed * Math.PI * 2 * TUNING.castOscillationHz - Math.PI / 2);
        return;
      case 'waiting':
        this.waitRemaining -= dt;
        if (this.waitRemaining <= 0) {
          if (this.willBite) {
            this.phase = 'bite';
            this.biteRemaining = TUNING.biteWindowSeconds;
          } else {
            this.phase = 'idle';
            this.message = 'Tidak ada ikan yang menyambar.';
          }
        }
        return;
      case 'bite':
        this.biteRemaining -= dt;
        if (input.tap) {
          this.hookFish();
          return;
        }
        if (this.biteRemaining <= 0) {
          this.phase = 'idle';
          this.message = 'Ikan lepas sebelum kamu sempat menarik!';
        }
        return;
      case 'reeling':
        this.stepReeling(dt, input);
        return;
      default:
        return;
    }
  }

  private hookFish(): void {
    const { location, bait, fishPool, rng } = this.ctx;
    const roll = rollCatch(rng, fishPool, location, bait);
    this.hooked = roll.species;
    this.hookedWeight = roll.weight;
    this.result = roll;
    this.tension = 20;
    this.progress = 0;
    this.escapeMeter = 0;
    this.slackTime = 0;
    this.reelTime = 0;
    this.burstRemaining = 0;
    this.nextBurstIn = this.burstInterval();
    this.phase = 'reeling';
    this.message = '';
  }

  private burstInterval(): number {
    const d = this.hooked?.difficulty ?? 1;
    return randomBetween(this.ctx.rng, 2.5, 4.5) / (0.6 + d * 0.2);
  }

  private stepReeling(dt: number, input: FishingInput): void {
    const fish = this.hooked;
    if (!fish) return;
    const { rod } = this.ctx;
    this.reelTime += dt;

    // Fish pulls: smooth wave plus occasional bursts.
    const d = fish.difficulty;
    const wave = 0.5 + 0.5 * Math.sin(this.reelTime * (1.2 + d * 0.5));
    this.nextBurstIn -= dt;
    if (this.nextBurstIn <= 0 && this.burstRemaining <= 0) {
      this.burstRemaining = TUNING.burstSeconds;
      this.nextBurstIn = this.burstInterval();
    }
    let pull = fish.resistance * 0.35 * wave;
    if (this.burstRemaining > 0) {
      this.burstRemaining -= dt;
      pull = fish.resistance * 0.6;
    }

    const reel = input.holding ? rod.reelPower : -TUNING.reelDecayPerSecond;
    this.tension = clamp(this.tension + (reel + pull) * dt, 0, 100);

    const inSafe = this.tension >= TUNING.safeTensionMin && this.tension <= rod.tensionTolerance * 0.8;

    if (inSafe) {
      const secs = TUNING.progressSecondsBase + TUNING.progressSecondsPerDifficulty * (d - 1);
      this.progress = clamp(this.progress + (100 / secs) * dt, 0, 100);
      this.escapeMeter = clamp(this.escapeMeter - TUNING.escapeRecoverPerSecond * dt, 0, 100);
    } else {
      this.progress = clamp(this.progress - TUNING.progressDecayPerSecond * dt, 0, 100);
      this.escapeMeter = clamp(this.escapeMeter + (TUNING.escapeGainBase + TUNING.escapeGainPerDifficulty * d) * dt, 0, 100);
    }

    // Slack line: fish swims off when there is no tension for a while.
    this.slackTime = this.tension < TUNING.slackThreshold ? this.slackTime + dt : 0;

    if (this.tension >= rod.tensionTolerance) {
      this.finish('line_broken', 'Senar putus karena tarikan terlalu kuat!');
      return;
    }
    if (this.slackTime >= TUNING.slackSeconds || this.escapeMeter >= 100) {
      this.finish('escaped', 'Ikan berhasil melarikan diri.');
      return;
    }
    if (this.progress >= 100) {
      this.finish('caught', `${fish.name} berhasil ditangkap!`);
    }
  }

  private finish(phase: 'caught' | 'escaped' | 'line_broken', message: string): void {
    this.phase = phase;
    this.message = message;
    this.finishedTrips += 1;
    if (phase !== 'caught') this.result = null;
  }

  /** Resets to idle after the result is shown. */
  reset(): void {
    this.phase = 'idle';
    this.landing = null;
    this.hooked = null;
    this.result = null;
    this.tension = 0;
    this.progress = 0;
    this.escapeMeter = 0;
    this.slackTime = 0;
    this.willBite = false;
  }
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}
