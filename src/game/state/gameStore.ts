import type { PlayerState } from './playerState';

/** Minimal observable store (framework-agnostic). React binds to it with useSyncExternalStore. */
export class GameStore {
  private state: PlayerState;
  private listeners = new Set<() => void>();

  constructor(initial: PlayerState) {
    this.state = initial;
  }

  getState = (): PlayerState => this.state;

  set(next: PlayerState): void {
    if (next === this.state) return;
    this.state = next;
    for (const l of this.listeners) l();
  }

  update(fn: (s: PlayerState) => PlayerState): void {
    this.set(fn(this.state));
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
}
