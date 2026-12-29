import { useEffect, useState } from 'react';
import type { GameController } from '../game/gameController';
import type { GameStore } from '../game/state/gameStore';
import { regenStamina } from '../game/state/playerState';
import { ECONOMY } from '../game/config/economy';
import { BAITS, RODS } from '../game/config/equipment';
import { LOCATIONS } from '../game/config/locations';
import { useControllerSnapshot, useNow, useStoreState } from './hooks';
import { PondView } from './PondView';
import { ActionButton } from './ActionButton';
import { CastMeter, ReelMeter } from './Meters';
import { CatchModal } from './CatchModal';
import { InventoryModal } from './InventoryModal';
import { FishdexModal } from './FishdexModal';
import { ShopModal } from './ShopModal';
import { TravelModal } from './TravelModal';
import { SettingsModal } from './SettingsModal';
import { Mascot } from './Mascot';

type Panel = null | 'tas' | 'fishdex' | 'toko' | 'ojek' | 'settings';

const HINTS: Record<string, string> = {
  idle: 'Tahan LEMPAR, lalu lepas saat jarum di zona emas.',
  casting: 'Lepas di zona emas untuk lemparan sempurna!',
  waiting: 'Perhatikan bobber. Jangan berkedip!',
  bite: 'Ada ikan! Tekan TARIK sekarang!',
  reeling: 'Tahan ULUR untuk menarik, lepas untuk mengendurkan.',
};

export function GameScreen({ controller, store, onReset }: { controller: GameController; store: GameStore; onReset: () => void }) {
  const state = useStoreState(store);
  const snap = useControllerSnapshot(controller);
  const now = useNow(1000);
  const [panel, setPanel] = useState<Panel>(null);
  const [showCatch, setShowCatch] = useState(false);

  const phase = snap.phase;
  const busy = phase !== 'idle' && phase !== 'escaped' && phase !== 'line_broken';
  const stamina = Math.floor(regenStamina(state, now).stamina);
  const location = LOCATIONS.empang;
  const rod = RODS[state.rodId];
  const baitId = controller.session.pickBaitId(state);
  const bait = BAITS[baitId];
  const baitCount = state.baits[baitId] ?? 0;

  // Delay the catch card so the player sees the fish fly out first.
  useEffect(() => {
    if (!snap.caught) {
      setShowCatch(false);
      return;
    }
    const t = setTimeout(() => setShowCatch(true), 1600);
    return () => clearTimeout(t);
  }, [snap.caught]);

  const openPanel = (p: Panel) => {
    if (busy && (p === 'ojek' || p === 'toko')) return;
    setPanel(p);
  };

  const message = snap.lastMessage ?? HINTS[phase] ?? '';
  const lowStamina = stamina < location.staminaCost;

  return (
    <div className={`game phase-${phase}`}>
      <PondView controller={controller} />

      <header className="hud-top">
        <div className="player-card">
          <Mascot size={44} />
          <div>
            <div className="player-name">{state.username}</div>
            <div className="player-meta">{location.name} · {rod.name}</div>
          </div>
        </div>
        <div className="hud-stats">
          <div className="stat coin" title="Koin">
            <span className="coin-icon" aria-hidden="true" />
            <strong>{state.coins}</strong>
          </div>
          <div className={`stat stamina ${lowStamina ? 'low' : ''}`} title={`Stamina ${stamina}/${ECONOMY.maxStamina}`}>
            <span className="stat-label">Stamina</span>
            <div className="bar"><div className="bar-fill stamina" style={{ width: `${(state.stamina / ECONOMY.maxStamina) * 100}%` }} /></div>
            <strong>{stamina}</strong>
          </div>
          <div className="stat" title={bait.name}>
            <span className="stat-label">{bait.name}</span>
            <strong>{baitCount}</strong>
          </div>
          <div className="stat" title="Ketahanan joran">
            <span className="stat-label">Joran</span>
            <strong>{state.rodDurability}%</strong>
          </div>
        </div>
        <button type="button" className="icon-btn hud-settings" onClick={() => setPanel('settings')} aria-label="Pengaturan">⚙</button>
      </header>

      <div className="hud-mid">
        {phase === 'casting' && <CastMeter controller={controller} />}
        {phase === 'reeling' && <ReelMeter controller={controller} />}
        {message && (
          <div className={`toast ${snap.lastMessage ? 'toast-alert' : ''}`} role="status" aria-live="polite">
            {message}
          </div>
        )}
      </div>

      <nav className="hud-nav" aria-label="Menu utama">
        <button type="button" className="nav-btn" onClick={() => openPanel('tas')}>
          <span className="nav-icon">🎒</span>
          <span>Tas</span>
          <small>{state.inventory.length}/{ECONOMY.inventoryCapacityFish}</small>
        </button>
        <button type="button" className="nav-btn" onClick={() => openPanel('fishdex')}>
          <span className="nav-icon">📖</span>
          <span>Fishdex</span>
        </button>
        <button type="button" className="nav-btn" onClick={() => openPanel('toko')} disabled={busy}>
          <span className="nav-icon">🏪</span>
          <span>Toko</span>
        </button>
        <button type="button" className="nav-btn" onClick={() => openPanel('ojek')} disabled={busy}>
          <span className="nav-icon">🛵</span>
          <span>Ojek</span>
        </button>
      </nav>

      <footer className="hud-bottom">
        <ActionButton controller={controller} phase={phase} disabled={showCatch && !!snap.caught} />
        <p className="hint">{busy ? '' : `Umpan: ${bait.name} (${baitCount})`}</p>
      </footer>

      {snap.caught && showCatch && (
        <CatchModal
          result={snap.caught}
          notices={snap.caughtNotices}
          stored={snap.caughtStored}
          onClose={() => {
            setShowCatch(false);
            controller.dismissCatch();
          }}
        />
      )}
      {panel === 'tas' && <InventoryModal state={state} controller={controller} onClose={() => setPanel(null)} />}
      {panel === 'fishdex' && <FishdexModal state={state} onClose={() => setPanel(null)} />}
      {panel === 'toko' && <ShopModal state={state} controller={controller} onClose={() => setPanel(null)} />}
      {panel === 'ojek' && <TravelModal current={controller.session.location} controller={controller} onClose={() => setPanel(null)} />}
      {panel === 'settings' && <SettingsModal onReset={onReset} onClose={() => setPanel(null)} />}
    </div>
  );
}
