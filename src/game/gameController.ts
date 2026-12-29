import { BAITS } from './config/equipment';
import { isLocationAvailable } from './config/runtimeOverrides';
import type { CatchResult, LocationId } from './types';
import { FishingSession, type SessionEvent } from './fishing/fishingSession';
import type { FishingInput } from './fishing/fishingMachine';
import { claimFreeWorms, buyBait, sellFish, drainWalkStamina, setTimeOfDay, finishSleep, type PlayerState, type TimeOfDay } from './state/playerState';
import { GameStore } from './state/gameStore';
import { wibDayKey } from './state/dayKey';
import { createRng, randomSeed, type Rng } from './core/rng';

/**
 * UI-agnostic controller. The Pixi loop calls tick(); React calls press/release and actions.
 * It owns the input latch (hold/tap) and forwards session events to listeners.
 */

export interface ControllerSnapshot {
  version: number;
  phase: string;
  lastMessage: string | null;
  caught: CatchResult | null;
  caughtNotices: string[];
  caughtStored: boolean;
}

export interface ControllerOptions {
  store: GameStore;
  now?: () => number;
  rng?: Rng;
  onEvent?: (event: SessionEvent) => void;
}

export class GameController {
  readonly store: GameStore;
  readonly session: FishingSession;
  private readonly now: () => number;
  private holding = false;
  private tapQueued = false;
  private version = 0;
  private listeners = new Set<() => void>();
  private snapshot: ControllerSnapshot;
  private externalEvent?: (event: SessionEvent) => void;

  constructor(opts: ControllerOptions) {
    this.store = opts.store;
    this.now = opts.now ?? (() => Date.now());
    this.externalEvent = opts.onEvent;
    this.session = new FishingSession('empang', {
      store: this.store,
      rng: opts.rng ?? createRng(randomSeed()),
      now: this.now,
      onEvent: (e) => this.handleEvent(e),
    });
    this.snapshot = { version: 0, phase: 'idle', lastMessage: null, caught: null, caughtNotices: [], caughtStored: false };
    this.store.subscribe(() => this.emit());
  }

  /** Lets the renderer listen to session events (splashes, catch animation). */
  setEventListener(fn: ((event: SessionEvent) => void) | undefined): void {
    this.externalEvent = fn;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): ControllerSnapshot => this.snapshot;

  private emit(): void {
    this.version += 1;
    this.snapshot = { ...this.snapshot, version: this.version, phase: this.session.phase };
    for (const l of this.listeners) l();
  }

  private handleEvent(e: SessionEvent): void {
    this.externalEvent?.(e);
    let lastMessage = this.snapshot.lastMessage;
    let caught = this.snapshot.caught;
    let caughtNotices = this.snapshot.caughtNotices;
    let caughtStored = this.snapshot.caughtStored;
    switch (e.type) {
      case 'cast_rejected':
        lastMessage = e.message;
        break;
      case 'bite':
        lastMessage = 'Ada yang menyambar! Tekan TARIK!';
        break;
      case 'hooked':
        lastMessage = 'Kena! Tahan ULUR untuk menarik, lepas untuk mengendurkan.';
        break;
      case 'failed':
        lastMessage = e.message;
        break;
      case 'caught':
        caught = e.result;
        caughtNotices = e.notices;
        caughtStored = e.stored;
        lastMessage = null;
        break;
      default:
        break;
    }
    this.snapshot = { ...this.snapshot, lastMessage, caught, caughtNotices, caughtStored };
    this.emit();
  }

  /** Pointer / key down on the main action button. */
  press(): void {
    this.holding = true;
    this.tapQueued = true;
    // A lost fish leaves the rod in a terminal state; pressing again starts a fresh cast.
    if (this.session.phase === 'escaped' || this.session.phase === 'line_broken') {
      this.session.acknowledge();
      this.emit();
    }
    if (this.session.phase === 'idle') {
      this.session.beginCast();
    }
  }

  /** Pointer / key up. Releases a cast, or stops reeling. */
  release(): void {
    this.holding = false;
    if (this.session.phase === 'casting') {
      this.session.releaseCast();
      this.emit();
    }
  }

  /** Advances the simulation by dt seconds. Called once per frame by the renderer. */
  tick(dt: number): void {
    const input: FishingInput = { holding: this.holding, tap: this.tapQueued };
    this.tapQueued = false;
    const before = this.session.phase;
    this.session.step(Math.min(dt, 0.1), input);
    if (this.session.phase !== before) this.emit();
  }

  /** Closes the catch result and returns the rod to idle. */
  dismissCatch(): void {
    this.session.acknowledge();
    this.snapshot = { ...this.snapshot, caught: null, caughtNotices: [], caughtStored: false };
    this.emit();
  }

  isHolding(): boolean {
    return this.holding;
  }

  clearMessage(): void {
    this.snapshot = { ...this.snapshot, lastMessage: null };
    this.emit();
  }

  // ----- Actions that change player state (validated in the state layer) -----

  today(): string {
    return wibDayKey(new Date(this.now()));
  }

  sell(uids: string[]): { coinsGained: number; capped: boolean } {
    const out = sellFish(this.store.getState(), uids, this.now(), this.today());
    this.store.set(out.state);
    return { coinsGained: out.coinsGained, capped: out.capped };
  }

  buy(baitId: string, quantity: number): void {
    this.store.set(buyBait(this.store.getState(), baitId, quantity, this.now()));
  }

  claimWorms(): void {
    this.store.set(claimFreeWorms(this.store.getState(), this.now()));
  }

  /** DEV only: pindah lokasi tanpa cek ketersediaan. Pemanggil wajib sudah mendapat izin dari server. */
  teleport(locationId: LocationId): void {
    this.session.setLocation(locationId);
    this.emit();
  }

  /** Dipanggil saat pemain berjalan di rumah (dalam detik). Throttle dilakukan pemanggil. */
  drainWalk(seconds: number): void {
    this.store.set(drainWalkStamina(this.store.getState(), seconds, this.now()));
  }

  /** Dipanggil saat pemain bangun dari tidur di rumah (selesai atau dibangunkan lebih awal). */
  finishSleep(outcome: { clock: TimeOfDay; stamina: number }): void {
    this.store.set(finishSleep(this.store.getState(), outcome, this.now()));
  }

  /** Waktu dalam game (siang/malam). Dipilih saat berangkat memancing. */
  setTimeOfDay(clock: TimeOfDay): void {
    this.store.set(setTimeOfDay(this.store.getState(), clock));
  }

  travel(locationId: LocationId): void {
    if (!isLocationAvailable(locationId)) throw new Error('Lokasi ini belum tersedia');
    this.session.setLocation(locationId);
    this.emit();
  }

  baitName(state: PlayerState): string {
    return BAITS[this.session.pickBaitId(state)]?.name ?? 'Umpan';
  }
}
