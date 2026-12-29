import type { ReactNode } from 'react';
import { Mascot } from './Mascot';
import { ECONOMY } from '../game/config/economy';

/** Shared top bar: player identity, coins, stamina. Used on both home and fishing screens. */
export function TopHud({
  username,
  place,
  coins,
  stamina,
  onSettings,
  children,
}: {
  username: string;
  place: string;
  coins: number;
  stamina: number;
  onSettings: () => void;
  children?: ReactNode;
}) {
  const low = stamina < 5;
  return (
    <header className="hud-top">
      <div className="player-card">
        <Mascot size={40} />
        <div className="player-text">
          <div className="player-name">{username}</div>
          <div className="player-meta">{place}</div>
        </div>
      </div>
      <div className="hud-stats">
        <div className="stat coin" title="Koin">
          <span className="coin-icon" aria-hidden="true" />
          <strong>{coins}</strong>
        </div>
        <div className={`stat stamina ${low ? 'low' : ''}`} title={`Stamina ${stamina}/${ECONOMY.maxStamina}`}>
          <span className="stat-label">Stamina</span>
          <div className="bar"><div className="bar-fill stamina" style={{ width: `${(stamina / ECONOMY.maxStamina) * 100}%` }} /></div>
          <strong>{stamina}</strong>
        </div>
        {children}
      </div>
      <button type="button" className="icon-btn hud-settings" onClick={onSettings} aria-label="Pengaturan">⚙</button>
    </header>
  );
}
