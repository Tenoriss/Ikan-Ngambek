import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import { PRESENCE_INTERVAL_MS } from '../shared/contracts';
import type { GameStore } from '../game/state/gameStore';
import type { CatchResult } from '../game/types';

/**
 * Presence: heartbeat berkala ke server. Server menentukan room (bukan klien).
 * Mengembalikan room yang ditetapkan server (null di rumah).
 */
export function usePresence(scene: 'home' | 'fishing', locationId: string): string | null {
  const [roomId, setRoomId] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    const beat = () =>
      api
        .heartbeat(scene, scene === 'fishing' ? locationId : undefined)
        .then((r) => {
          if (!cancelled) setRoomId(r.roomId);
        })
        .catch(() => {
          /* jaringan atau pemeliharaan: game tetap berjalan offline */
        });
    void beat();
    const id = setInterval(beat, PRESENCE_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [scene, locationId]);
  return roomId;
}

/** Melaporkan tangkapan baru ke telemetri (satu kali per hasil). */
export function useCatchTelemetry(caught: CatchResult | null): void {
  const last = useRef<CatchResult | null>(null);
  useEffect(() => {
    if (!caught || caught === last.current) return;
    last.current = caught;
    api
      .reportCatch({ speciesId: caught.speciesId, locationId: caught.locationId, rarity: caught.rarity, weight: caught.weight })
      .catch(() => {
        /* telemetri non-kritis */
      });
  }, [caught]);
}

/** Melaporkan penjualan ikan (entri ledger fish_sale baru) ke telemetri. */
export function useSaleTelemetry(store: GameStore): void {
  useEffect(() => {
    const reported = new Set(store.getState().ledger.map((e) => e.id));
    return store.subscribe(() => {
      for (const entry of store.getState().ledger) {
        if (entry.type !== 'fish_sale' || reported.has(entry.id)) continue;
        reported.add(entry.id);
        api.reportSale(entry.id, entry.amount).catch(() => {
          /* telemetri non-kritis */
        });
      }
    });
  }, [store]);
}
