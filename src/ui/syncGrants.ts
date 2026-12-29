import { api } from '../api/client';
import type { GameStore } from '../game/state/gameStore';
import { applyFishGrant } from '../game/state/grants';

/**
 * Mengambil grant tertunda dari server dan menerapkannya ke save lokal.
 * Urutan: cek dulu apakah bisa diterapkan, klaim di server (atomik), baru simpan ke state.
 * Grant yang tidak bisa diterapkan sekarang (tas penuh, spesies belum dikenal klien) dibiarkan tertunda.
 */
export async function claimPendingGrants(store: GameStore): Promise<number> {
  const { grants } = await api.pendingGrants();
  let applied = 0;
  for (const g of grants) {
    const grant = { id: g.id, speciesId: g.speciesId, weight: g.weight };
    const preview = applyFishGrant(store.getState(), grant, Date.now());
    if (preview.status === 'inventory_full' || preview.status === 'unknown_species') continue;
    try {
      await api.claimGrant(g.id);
    } catch {
      continue; // sudah diklaim di tab lain atau gagal jaringan; coba lagi nanti
    }
    const outcome = applyFishGrant(store.getState(), grant, Date.now());
    store.set(outcome.state);
    if (outcome.status === 'applied') applied += 1;
  }
  return applied;
}
