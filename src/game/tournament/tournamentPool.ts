import type { FishSpecies } from '../types';
import { TOURNAMENT_FISH } from '../../shared/tournamentFish';
import { tournamentSpecies } from '../config/tournamentSpecies';

/** Bagian room yang dibutuhkan untuk menentukan ikan turnamen di lokasi tertentu. */
export interface TournamentPoolSource {
  status: 'waiting' | 'active' | 'finished' | 'cancelled';
  locationId: string;
  endsAt: string | null;
  seeds: { fishId: string; caught: boolean }[];
}

/**
 * Ikan tambahan untuk lemparan di lokasi turnamen yang sedang aktif.
 * - Ikan biasa turnamen (bukan seedOnly) ikut muncul acak.
 * - Ikan langka hanya ada jika masih ada tebaran admin yang belum tertangkap (sumber: server).
 * Di luar room aktif atau lokasi lain, daftar kosong dan memancing berjalan seperti biasa.
 */
export function tournamentFishPool(room: TournamentPoolSource | null, locationId: string, nowMs: number): FishSpecies[] {
  if (!room || room.status !== 'active' || room.locationId !== locationId) return [];
  if (room.endsAt && Date.parse(room.endsAt) <= nowMs) return [];
  const pool: FishSpecies[] = [];
  for (const f of TOURNAMENT_FISH) {
    if (!f.seedOnly) {
      pool.push(tournamentSpecies(f, locationId));
    } else if (room.seeds.some((s) => s.fishId === f.id && !s.caught)) {
      pool.push(tournamentSpecies(f, locationId));
    }
  }
  return pool;
}
