import type { PlayerState } from '../game/state/playerState';
import { BAITS, RODS } from '../game/config/equipment';
import { ECONOMY } from '../game/config/economy';
import { Modal } from './Modal';
import { Mascot } from './Mascot';

/** Character & equipment overview. Customization slots are part of Phase 3; they are shown but locked. */
export function EquipmentModal({ state, onClose }: { state: PlayerState; onClose: () => void }) {
  const rod = RODS[state.rodId];
  const durabilityPct = Math.round((state.rodDurability / rod.maxDurability) * 100);
  const slots = ['Topi', 'Baju', 'Rambut', 'Aksesori'];
  return (
    <Modal title="Karakter & Perlengkapan" onClose={onClose} wide>
      <div className="equip-layout">
        <section className="equip-card">
          <div className="equip-avatar"><Mascot size={80} /></div>
          <h3>{state.username}</h3>
          <p className="muted">Kostum karakter berlapis akan hadir di Phase 3. Saat ini semua slot memakai pakaian dasar.</p>
          <ul className="plain slot-list">
            {slots.map((s) => (
              <li key={s}><span>{s}</span><span className="muted">Dasar · segera hadir</span></li>
            ))}
          </ul>
        </section>

        <section className="equip-card">
          <h3>Joran: {rod.name}</h3>
          <dl className="stat-grid">
            <div><dt>Jarak lempar</dt><dd>×{rod.castDistance.toFixed(1)}</dd></div>
            <div><dt>Toleransi senar</dt><dd>{rod.tensionTolerance}</dd></div>
            <div><dt>Tenaga ulur</dt><dd>{rod.reelPower}</dd></div>
            <div><dt>Tingkat</dt><dd>{rod.tier}</dd></div>
          </dl>
          <p className="muted">Ketahanan {state.rodDurability}/{rod.maxDurability} ({durabilityPct}%). Berkurang 1 setiap trip memancing.</p>
          <div className="bar"><div className="bar-fill progress" style={{ width: `${durabilityPct}%` }} /></div>

          <h3>Umpan</h3>
          <ul className="plain">
            {Object.values(BAITS).map((b) => (
              <li key={b.id}>
                <strong>{b.name}</strong> — {state.baits[b.id] ?? 0} buah · efektivitas ×{b.effectiveness.toFixed(1)}{b.free ? ' · gratis' : ''}
              </li>
            ))}
          </ul>
          <p className="muted">Stamina maksimal {ECONOMY.maxStamina}. Pulih perlahan seiring waktu.</p>
        </section>
      </div>
    </Modal>
  );
}
