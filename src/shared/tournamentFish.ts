/**
 * Daftar ikan khusus turnamen (dev). Terpisah dari katalog ikan biasa (keputusan pengguna).
 * - `quota`: jatah tebaran admin per jenis untuk satu room.
 * - `seedOnly`: ikan langka hanya muncul dari tebaran admin; ikan biasa boleh muncul acak.
 * - `tournamentFish` tidak bisa dijual (aturan turnamen).
 */
export interface TournamentFish {
  id: string;
  name: string;
  rarity: 'common' | 'rare' | 'legendary';
  quota: number;
  seedOnly: boolean;
  minWeight: number; // kg
  maxWeight: number; // kg
  pricePerKg: number; // hanya untuk tampilan; ikan turnamen tidak bisa dijual
}

export const TOURNAMENT_FISH: readonly TournamentFish[] = [
  { id: 'tf_sepat_emas', name: 'Sepat Emas', rarity: 'common', quota: 6, seedOnly: false, minWeight: 0.05, maxWeight: 0.3, pricePerKg: 14 },
  { id: 'tf_tambakan', name: 'Tambakan', rarity: 'common', quota: 6, seedOnly: false, minWeight: 0.1, maxWeight: 0.6, pricePerKg: 14 },
  { id: 'tf_patin', name: 'Patin Kampung', rarity: 'rare', quota: 4, seedOnly: true, minWeight: 1.5, maxWeight: 5, pricePerKg: 26 },
  { id: 'tf_arwana', name: 'Arwana Kampung', rarity: 'rare', quota: 2, seedOnly: true, minWeight: 2, maxWeight: 6, pricePerKg: 30 },
  { id: 'tf_toman', name: 'Toman Raksasa', rarity: 'legendary', quota: 1, seedOnly: true, minWeight: 5, maxWeight: 12, pricePerKg: 60 },
];

/** Titik tebar di peta (koordinat 0–1, relatif terhadap area lokasi). */
export const TOURNAMENT_SPOTS: readonly { id: number; label: string; x: number; y: number }[] = [
  { id: 1, label: 'Tepi kiri', x: 0.15, y: 0.4 },
  { id: 2, label: 'Tepi kanan', x: 0.85, y: 0.4 },
  { id: 3, label: 'Tengah', x: 0.5, y: 0.5 },
  { id: 4, label: 'Dekat dermaga', x: 0.3, y: 0.7 },
  { id: 5, label: 'Sudut jauh', x: 0.8, y: 0.75 },
  { id: 6, label: 'Bawah tengah', x: 0.5, y: 0.8 },
];

export const TOURNAMENT_SEED_LIMIT = 12;

export function findTournamentFish(id: string): TournamentFish | undefined {
  return TOURNAMENT_FISH.find((f) => f.id === id);
}

/** ID ikan turnamen selalu berawalan `tf_`. Dipakai server dan klien untuk menolak penjualan. */
export function isTournamentFishId(id: string): boolean {
  return id.startsWith('tf_');
}
