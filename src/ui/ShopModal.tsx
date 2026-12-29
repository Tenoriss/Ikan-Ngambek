import { useState } from 'react';
import { Modal } from './Modal';
import type { GameController } from '../game/gameController';
import { BAITS, FREE_WORM_AMOUNT, FREE_WORM_COOLDOWN_MS } from '../game/config/equipment';
import { canClaimFreeWorms, type PlayerState } from '../game/state/playerState';
import { useAudio } from './audioContext';
import { useNow } from './hooks';

export function ShopModal({ state, controller, onClose }: { state: PlayerState; controller: GameController; onClose: () => void }) {
  const audio = useAudio();
  const now = useNow(1000);
  const [message, setMessage] = useState<string | null>(null);
  const buyable = Object.values(BAITS).filter((b) => !b.free);
  const canDig = canClaimFreeWorms(state, now);
  const waitSec = state.lastFreeWormAt === null ? 0 : Math.ceil((state.lastFreeWormAt + FREE_WORM_COOLDOWN_MS - now) / 1000);

  const run = (fn: () => void, ok: string) => {
    try {
      fn();
      audio.playSfx('sfx/coin');
      setMessage(ok);
    } catch (e) {
      audio.playSfx('sfx/error');
      setMessage(e instanceof Error ? e.message : 'Transaksi gagal.');
    }
  };

  return (
    <Modal title="Toko Pancing" onClose={onClose}>
      <p className="muted">Koin kamu: <strong>{state.coins}</strong></p>

      <section className="shop-section">
        <h3>Gali Cacing (gratis)</h3>
        <p className="muted">Dapatkan {FREE_WORM_AMOUNT} cacing setiap 30 detik. Kamu punya {state.baits.worm ?? 0} cacing.</p>
        <button type="button" className="btn btn-primary" disabled={!canDig} onClick={() => run(() => controller.claimWorms(), `+${FREE_WORM_AMOUNT} cacing!`)}>
          {canDig ? `Gali ${FREE_WORM_AMOUNT} cacing` : `Tunggu ${waitSec} dtk`}
        </button>
      </section>

      <section className="shop-section">
        <h3>Umpan</h3>
        <ul className="shop-list">
          {buyable.map((b) => (
            <li key={b.id} className="shop-item">
              <div>
                <strong>{b.name}</strong>
                <div className="muted">Harga {b.price} Coins · efektivitas ×{b.effectiveness.toFixed(1)} · kamu punya {state.baits[b.id] ?? 0}</div>
              </div>
              <div className="shop-actions">
                <button type="button" className="btn btn-small" disabled={state.coins < b.price} onClick={() => run(() => controller.buy(b.id, 1), `Membeli 1 ${b.name}`)}>+1</button>
                <button type="button" className="btn btn-small" disabled={state.coins < b.price * 5} onClick={() => run(() => controller.buy(b.id, 5), `Membeli 5 ${b.name}`)}>+5</button>
              </div>
            </li>
          ))}
        </ul>
      </section>
      {message && <p className="notice" role="status">{message}</p>}
    </Modal>
  );
}
