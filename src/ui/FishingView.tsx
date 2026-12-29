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
import { TopHud } from './TopHud';

export type FishingPanel = 'tas' | 'fishdex' | 'karakter' | 'settings' | 'dev';

const HINTS: Record<string, string> = {
  idle: 'Tahan LEMPAR, lalu lepas saat jarum di zona emas.',
  casting: 'Lepas di zona emas untuk lemparan sempurna!',
  waiting: 'Perhatikan bobber. Jangan berkedip!',
  bite: 'Ada ikan! Tekan TARIK sekarang!',
  reeling: 'Tahan ULUR untuk menarik, lepas untuk mengendurkan.',
};

/**
 * Fishing screen for the currently visited location. Shows stamina, bag, Fishdex, gear and the
 * casting controls. Leaving goes through the Ojek Pancing (return trip), handled by the shell.
 */
export function FishingView({
  controller,
  store,
  onOpen,
  onGoHome,
  onSettings,
  isDev = false,
  night = false,
}: {
  controller: GameController;
  store: GameStore;
  isDev?: boolean;
  /** Malam: ikan tak dikenal dan senter di perahu. */
  night?: boolean;
  onOpen: (panel: FishingPanel) => void;
  onGoHome: () => void;
  onSettings: () => void;
}) {
  const state = useStoreState(store);
  const snap = useControllerSnapshot(controller);
  const now = useNow(1000);
  const [showCatch, setShowCatch] = useState(false);

  const phase = snap.phase;
  const busy = phase !== 'idle' && phase !== 'escaped' && phase !== 'line_broken';
  const stamina = Math.floor(regenStamina(state, now).stamina);
  const location = LOCATIONS[controller.session.location];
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

  const message = snap.lastMessage ?? HINTS[phase] ?? '';

  return (
    <div className={`game fishing phase-${phase}`}>
      <PondView controller={controller} night={night} />

      <TopHud username={state.username} place={`${location.name} · ${rod.name}`} coins={state.coins} stamina={stamina} onSettings={onSettings}>
        <div className="stat" title={bait.name}>
          <span className="stat-label">{bait.name}</span>
          <strong>{baitCount}</strong>
        </div>
        <div className="stat" title="Ketahanan joran">
          <span className="stat-label">Joran</span>
          <strong>{state.rodDurability}%</strong>
        </div>
      </TopHud>

      <div className="hud-mid">
        {phase === 'casting' && <CastMeter controller={controller} />}
        {phase === 'reeling' && <ReelMeter controller={controller} night={night} />}
        {message && (
          <div className={`toast ${snap.lastMessage ? 'toast-alert' : ''}`} role="status" aria-live="polite">
            {message}
          </div>
        )}
      </div>

      <nav className="hud-nav" aria-label="Menu memancing">
        <button type="button" className="nav-btn" onClick={() => onOpen('tas')}>
          <span className="nav-icon">🎒</span>
          <span>Tas</span>
          <small>{state.inventory.length}/{ECONOMY.inventoryCapacityFish}</small>
        </button>
        <button type="button" className="nav-btn" onClick={() => onOpen('fishdex')}>
          <span className="nav-icon">📖</span>
          <span>Fishdex</span>
        </button>
        <button type="button" className="nav-btn" onClick={() => onOpen('karakter')} disabled={busy}>
          <span className="nav-icon">🎣</span>
          <span>Perlengkapan</span>
        </button>
        {isDev && (
          <button type="button" className="nav-btn nav-dev" onClick={() => onOpen('dev')}>
            <span className="nav-icon">🛠️</span>
            <span>DEV</span>
          </button>
        )}
        <button type="button" className="nav-btn" onClick={onGoHome} disabled={busy} title={busy ? 'Selesaikan memancing dulu' : 'Pulang naik ojek'}>
          <span className="nav-icon">🛵</span>
          <span>Pulang</span>
        </button>
      </nav>

      <footer className="hud-bottom">
        <ActionButton controller={controller} phase={phase} disabled={showCatch && !!snap.caught} />
        <p className="hint">{busy ? '' : `Umpan: ${bait.name} (${baitCount}) · Biaya ${location.staminaCost} stamina`}</p>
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
    </div>
  );
}
