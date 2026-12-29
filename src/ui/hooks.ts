import { useEffect, useState, useSyncExternalStore } from 'react';
import type { GameController, ControllerSnapshot } from '../game/gameController';
import type { GameStore } from '../game/state/gameStore';
import type { PlayerState } from '../game/state/playerState';

export function useStoreState(store: GameStore): PlayerState {
  return useSyncExternalStore(store.subscribe, store.getState);
}

export function useControllerSnapshot(controller: GameController): ControllerSnapshot {
  return useSyncExternalStore(controller.subscribe, controller.getSnapshot);
}

/** Re-renders at a fixed interval (used for stamina regen and cooldown timers). */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
