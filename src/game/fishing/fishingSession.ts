import { BAITS, RODS } from '../config/equipment';
import { LOCATIONS } from '../config/locations';
import { isFishEnabled, isLocationAvailable } from '../config/runtimeOverrides';
import { FISH_SPECIES } from '../config/fish';
import type { CatchResult, FishSpecies, LocationId } from '../types';
import type { Rng } from '../core/rng';
import { FishingMachine, type FishingInput } from './fishingMachine';
import type { FishingPhase } from '../types';
import { applyCatch, consumeBait, spendStamina, speciesName, type PlayerState } from '../state/playerState';
import type { GameStore } from '../state/gameStore';

/**
 * Connects the pure FishingMachine to the player state.
 * Resource commits (stamina, bait, catch rewards) happen here, never in the UI.
 */

export type SessionEvent =
  | { type: 'cast_started' }
  | { type: 'cast_rejected'; message: string }
  | { type: 'cast_released'; landing: string }
  | { type: 'bite' }
  | { type: 'hooked'; speciesId: string }
  | { type: 'caught'; result: CatchResult; notices: string[]; stored: boolean; message: string }
  | { type: 'failed'; reason: 'escaped' | 'line_broken' | 'no_bite' | 'bank'; message: string };

export interface SessionDeps {
  store: GameStore;
  rng: Rng;
  now: () => number;
  fishPool?: readonly FishSpecies[];
  onEvent?: (event: SessionEvent) => void;
  /** Generates unique ids for inventory items / trips. */
  newId?: () => string;
}

const defaultId = (): string => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** Reads the phase through a function so TypeScript does not narrow it across mutating calls. */
const phaseOf = (m: FishingMachine): FishingPhase => m.phase;

const TERMINAL_PHASES = new Set(['caught', 'escaped', 'line_broken', 'idle']);

export class FishingSession {
  private machine: FishingMachine | null = null;
  private locationId: LocationId;
  private readonly deps: SessionDeps & { newId: () => string; fishPool: readonly FishSpecies[]; onEvent: (e: SessionEvent) => void };

  /** Ikan tambahan dari turnamen aktif (dipasang lewat setTournamentFish). Tidak diubah oleh gameplay. */
  private extraPool: FishSpecies[] = [];

  /** Mengganti ikan tambahan turnamen. Dipanggil setiap kali data room dimuat ulang. */
  setTournamentFish(list: readonly FishSpecies[]): void {
    this.extraPool = [...list];
  }

  constructor(locationId: LocationId, deps: SessionDeps) {
    this.locationId = locationId;
    this.deps = {
      ...deps,
      newId: deps.newId ?? defaultId,
      fishPool: deps.fishPool ?? FISH_SPECIES,
      onEvent: deps.onEvent ?? (() => undefined),
    };
  }

  get phase() {
    return this.machine?.phase ?? 'idle';
  }

  /** The live machine, for rendering. Null until the first cast. */
  get current(): FishingMachine | null {
    return this.machine;
  }

  get location(): LocationId {
    return this.locationId;
  }

  setLocation(id: LocationId): void {
    if (!TERMINAL_PHASES.has(this.phase)) throw new Error('Tidak bisa pindah lokasi saat memancing');
    this.locationId = id;
    this.machine = null;
  }

  /** Bait used for casting: worms first, then any other bait the player owns. */
  pickBaitId(state: PlayerState): string {
    if ((state.baits.worm ?? 0) > 0) return 'worm';
    const other = Object.keys(state.baits).find((id) => (state.baits[id] ?? 0) > 0 && BAITS[id]);
    return other ?? 'worm';
  }

  /** Returns a human-readable reason why casting is not possible right now, or null. */
  castBlocker(state: PlayerState): string | null {
    if (this.phase !== 'idle') return 'Sedang memancing';
    const location = LOCATIONS[this.locationId];
    if (!isLocationAvailable(this.locationId)) return 'Lokasi ini belum tersedia';
    if (state.rodDurability <= 0) return 'Joran rusak. Perbaiki atau ganti joran.';
    if (state.stamina < location.staminaCost) return 'Stamina habis. Pulang ke rumah lalu tidur untuk memulihkan stamina.';
    if ((state.baits[this.pickBaitId(state)] ?? 0) <= 0) return 'Umpan habis. Gali cacing atau beli umpan di toko.';
    return null;
  }

  beginCast(): boolean {
    const state = this.deps.store.getState();
    const blocker = this.castBlocker(state);
    if (blocker) {
      this.deps.onEvent({ type: 'cast_rejected', message: blocker });
      return false;
    }
    this.machine = new FishingMachine({
      location: LOCATIONS[this.locationId],
      rod: RODS[state.rodId],
      bait: BAITS[this.pickBaitId(state)],
      rng: this.deps.rng,
      fishPool: [...this.deps.fishPool, ...this.extraPool].filter((f) => isFishEnabled(f.id)),
    });
    this.machine.beginCast();
    this.deps.onEvent({ type: 'cast_started' });
    return true;
  }

  /** Releases the power meter. Costs are committed only when the bobber lands in the water. */
  releaseCast(): void {
    const machine = this.machine;
    if (!machine || machine.phase !== 'casting') return;
    machine.releaseCast();
    if (phaseOf(machine) === 'idle') {
      this.deps.onEvent({ type: 'failed', reason: 'bank', message: machine.message });
      return;
    }
    const now = this.deps.now();
    const { staminaCost } = machine.context.location;
    const baitId = machine.context.bait.id;
    this.deps.store.update((s) => consumeBait(spendStamina(s, staminaCost, now), baitId));
    this.deps.onEvent({ type: 'cast_released', landing: machine.landing ?? 'good' });
  }

  /** Called every frame by the game loop. */
  step(dt: number, input: FishingInput): void {
    const machine = this.machine;
    if (!machine) return;
    const before = machine.phase;
    machine.step(dt, input);
    const after = machine.phase;
    if (before === after) return;

    if (before === 'waiting' && after === 'bite') this.deps.onEvent({ type: 'bite' });
    else if (before === 'waiting' && after === 'idle') this.deps.onEvent({ type: 'failed', reason: 'no_bite', message: machine.message });
    else if (before === 'bite' && after === 'reeling' && machine.hooked) this.deps.onEvent({ type: 'hooked', speciesId: machine.hooked.id });
    else if (before === 'bite' && after === 'idle') this.deps.onEvent({ type: 'failed', reason: 'escaped', message: machine.message });
    else if (before === 'reeling' && (after === 'escaped' || after === 'line_broken')) this.deps.onEvent({ type: 'failed', reason: after, message: machine.message });
    else if (before === 'reeling' && after === 'caught') this.settleCatch(machine);
  }

  private settleCatch(machine: FishingMachine): void {
    const roll = machine.result;
    if (!roll) return;
    const now = this.deps.now();
    const tripId = `trip-${this.deps.newId()}`;
    const base = {
      uid: this.deps.newId(),
      tripId,
      speciesId: roll.species.id,
      weight: roll.weight,
      value: roll.value,
      rarity: roll.rarity,
      locationId: this.locationId,
    };
    const outcome = applyCatch(this.deps.store.getState(), { ...base, isNewSpecies: false, isPersonalRecord: false }, now);
    this.deps.store.set(outcome.state);
    this.deps.onEvent({
      type: 'caught',
      result: { ...base, isNewSpecies: outcome.isNewSpecies, isPersonalRecord: outcome.isPersonalRecord },
      notices: outcome.notices,
      stored: outcome.stored,
      message: `${speciesName(roll.species.id)} ${roll.weight} kg`,
    });
  }

  /** Returns to idle once the result has been shown to the player. */
  acknowledge(): void {
    if (this.machine && TERMINAL_PHASES.has(this.machine.phase)) {
      this.machine.reset();
    }
  }
}
