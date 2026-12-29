import { isStateValid, type PlayerState } from './playerState';

export const SAVE_KEY = 'ikan-ngambek:save:v1';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Loads a save. Returns null when missing or corrupt (corrupt saves are not overwritten silently). */
export function loadState(storage: KeyValueStorage, key = SAVE_KEY): PlayerState | null {
  const raw = storage.getItem(key);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isStateValid(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Save per akun: satu perangkat bisa dipakai beberapa akun tanpa saling menimpa. */
export function saveKeyFor(username: string): string {
  return `${SAVE_KEY}:${username.toLowerCase()}`;
}

export function saveState(storage: KeyValueStorage, state: PlayerState, key = SAVE_KEY): void {
  storage.setItem(key, JSON.stringify(state));
}

export function getBrowserStorage(): KeyValueStorage | null {
  try {
    const s = globalThis.localStorage;
    return s ?? null;
  } catch {
    return null;
  }
}
