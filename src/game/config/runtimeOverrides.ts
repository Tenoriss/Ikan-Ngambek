import { FISH_SPECIES } from './fish';
import { LOCATIONS } from './locations';
import type { LocationId } from '../types';

/**
 * Override konten dari server (diatur admin). Kosong = pakai nilai bawaan di kode.
 * Diisi saat aplikasi memuat konfigurasi publik dan disegarkan berkala.
 */
let locationOverrides: Record<string, boolean> = {};
let fishOverrides: Record<string, boolean> = {};

export function applyRuntimeOverrides(next: { locations?: Record<string, boolean>; fish?: Record<string, boolean> }): void {
  if (next.locations) locationOverrides = { ...next.locations };
  if (next.fish) fishOverrides = { ...next.fish };
}

export function isLocationAvailable(id: LocationId): boolean {
  return locationOverrides[id] ?? LOCATIONS[id].available;
}

export function isFishEnabled(id: string): boolean {
  return fishOverrides[id] ?? true;
}

/** Ikan yang boleh muncul saat memancing; dipakai setiap lemparan, bukan sekali saat start. */
export function enabledFishPool() {
  return FISH_SPECIES.filter((f) => isFishEnabled(f.id));
}
