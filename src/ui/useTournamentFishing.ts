import { useEffect, useRef } from 'react';
import { api } from '../api/client';
import type { GameController } from '../game/gameController';
import type { CatchResult } from '../game/types';
import type { TournamentRoomView } from '../shared/contracts';
import { findTournamentFish, isTournamentFishId } from '../shared/tournamentFish';
import { tournamentFishPool } from '../game/tournament/tournamentPool';
import { readSavedRoom } from './tournamentSession';

const REFRESH_MS = 5000;

/**
 * Menghubungkan turnamen aktif ke mesin memancing:
 * - memuat room tersimpan dari server dan memasang ikan turnamen ke pool lemparan;
 * - saat ikan langka tangkapan, mengklaim satu tebaran di server (pertama yang sampai yang dapat).
 * Catatan: penentuan ikan masih di klien (sama seperti telemetri); server belum memutuskan gigitan.
 */
export function useTournamentFishing(controller: GameController, locationId: string, caught: CatchResult | null): void {
  const roomRef = useRef<TournamentRoomView | null>(null);

  // Muat ulang room dan perbarui pool lemparan.
  useEffect(() => {
    let alive = true;
    const refresh = () => {
      const saved = readSavedRoom();
      if (!saved) {
        roomRef.current = null;
        controller.session.setTournamentFish([]);
        return;
      }
      api.getTournamentRoom(saved.id)
        .then((res) => {
          if (!alive) return;
          roomRef.current = res.room;
          controller.session.setTournamentFish(tournamentFishPool(res.room, locationId, Date.now()));
        })
        .catch(() => {
          /* offline: pool tetap seperti terakhir, memancing biasa tidak terganggu */
        });
    };
    refresh();
    const id = window.setInterval(refresh, REFRESH_MS);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [controller, locationId]);

  // Ikan langka turnamen tertangkap: klaim tebaran di server, lalu muat ulang pool.
  const last = useRef<CatchResult | null>(null);
  useEffect(() => {
    if (!caught || caught === last.current) return;
    last.current = caught;
    if (!isTournamentFishId(caught.speciesId) || !findTournamentFish(caught.speciesId)?.seedOnly) return;
    const room = roomRef.current;
    if (!room) return;
    api.claimTournamentSeed(room.id, caught.speciesId)
      .then(() => api.getTournamentRoom(room.id))
      .then((res) => {
        roomRef.current = res.room;
        controller.session.setTournamentFish(tournamentFishPool(res.room, locationId, Date.now()));
      })
      .catch(() => {
        /* gagal jaringan: pool diperbarui pada muat ulang berikutnya */
      });
  }, [caught, controller, locationId]);

}
