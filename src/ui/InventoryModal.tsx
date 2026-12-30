import { useMemo, useState } from 'react';
import { Modal } from './Modal';
import { RarityBadge } from './RarityBadge';
import type { GameController } from '../game/gameController';
import { LOCATIONS } from '../game/config/locations';
import { RARITY_ORDER, RARITIES } from '../game/config/rarity';
import { ECONOMY } from '../game/config/economy';
import { remainingSellAllowance, type PlayerState } from '../game/state/playerState';
import { useAudio } from './audioContext';
import { findAnySpecies } from '../game/config/tournamentSpecies';
import { isTournamentFishId } from '../shared/tournamentFish';

type SortKey = 'recent' | 'value' | 'weight' | 'rarity';

export function InventoryModal({ state, controller, onClose }: { state: PlayerState; controller: GameController; onClose: () => void }) {
  const audio = useAudio();
  const [sort, setSort] = useState<SortKey>('recent');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState<string | null>(null);
  const today = controller.today();
  const allowance = remainingSellAllowance(state, today);

  const items = useMemo(() => {
    const list = [...state.inventory];
    switch (sort) {
      case 'value': return list.sort((a, b) => b.value - a.value);
      case 'weight': return list.sort((a, b) => b.weight - a.weight);
      case 'rarity': return list.sort((a, b) => RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity));
      default: return list.sort((a, b) => b.caughtAt - a.caughtAt);
    }
  }, [state.inventory, sort]);

  const chosen = items.filter((f) => selected.has(f.uid));
  const chosenValue = chosen.reduce((s, f) => s + f.value, 0);
  const toggle = (uid: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  };

  const sell = (uids: string[]) => {
    try {
      const out = controller.sell(uids);
      setSelected(new Set());
      audio.playSfx('sfx/coin');
      setMessage(
        out.capped
          ? `Terjual! +${out.coinsGained} Coins. Batas jual harian (${ECONOMY.dailySellCap} Coins) tercapai.`
          : `Terjual! +${out.coinsGained} Coins.`,
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Gagal menjual ikan.');
    }
  };

  return (
    <Modal title={`Tas Ikan (${state.inventory.length}/${ECONOMY.inventoryCapacityFish})`} onClose={onClose} wide>
      <div className="toolbar">
        <label className="sort">
          Urutkan
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            <option value="recent">Terbaru</option>
            <option value="value">Nilai</option>
            <option value="weight">Berat</option>
            <option value="rarity">Rarity</option>
          </select>
        </label>
        <button type="button" className="btn btn-small" disabled={items.length === 0} onClick={() => setSelected(new Set(items.map((f) => f.uid)))}>
          Pilih semua
        </button>
        <button type="button" className="btn btn-small" disabled={selected.size === 0} onClick={() => setSelected(new Set())}>
          Batal pilih
        </button>
      </div>

      {items.length === 0 ? (
        <div className="empty-state">
          <p>Ember masih kosong. Lempar kailmu dan ikan pertamamu akan muncul di sini.</p>
        </div>
      ) : (
        <ul className="fish-list">
          {items.map((f) => {
            const sp = findAnySpecies(f.speciesId);
            const isOn = selected.has(f.uid);
            return (
              <li key={f.uid} className={`fish-row ${isOn ? 'on' : ''}`}>
                <label>
                  <input type="checkbox" checked={isOn} disabled={isTournamentFishId(f.speciesId)} title={isTournamentFishId(f.speciesId) ? 'Ikan turnamen tidak bisa dijual' : undefined} onChange={() => toggle(f.uid)} />
                  <span className="fish-row-main">
                    <strong>{sp?.name ?? f.speciesId}</strong>
                    <RarityBadge rarity={f.rarity} />
                  </span>
                </label>
                <span className="fish-row-meta">
                  {f.weight.toFixed(2)} kg · {LOCATIONS[f.locationId as keyof typeof LOCATIONS]?.name ?? f.locationId} · {RARITIES[f.rarity].label}
                </span>
                <span className="fish-row-value">{f.value} C</span>
                <button type="button" className="btn btn-small" onClick={() => sell([f.uid])}>Jual</button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="sell-bar">
        <div>
          <div>Pilihan: {chosen.length} ikan · {chosenValue} Coins</div>
          <div className="muted">Batas jual hari ini tersisa: {allowance} / {ECONOMY.dailySellCap} Coins (reset 00:00 WIB)</div>
        </div>
        <button type="button" className="btn btn-primary" disabled={chosen.length === 0} onClick={() => sell(chosen.map((f) => f.uid))}>
          Jual terpilih
        </button>
      </div>
      {message && <p className="notice" role="status">{message}</p>}

      <h3>Riwayat Coins terakhir</h3>
      <ul className="ledger">
        {state.ledger.slice(-8).reverse().map((l) => (
          <li key={l.id}>
            <span>{l.note}</span>
            <strong className={l.amount >= 0 ? 'plus' : 'minus'}>{l.amount >= 0 ? '+' : ''}{l.amount}</strong>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
