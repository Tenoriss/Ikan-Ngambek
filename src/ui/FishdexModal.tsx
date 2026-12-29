import { FISH_SPECIES } from '../game/config/fish';
import { LOCATIONS } from '../game/config/locations';
import { RARITY_ORDER } from '../game/config/rarity';
import type { PlayerState } from '../game/state/playerState';
import { Modal } from './Modal';
import { RarityBadge } from './RarityBadge';
import { FishPreview } from './FishPreview';

export function FishdexModal({ state, onClose }: { state: PlayerState; onClose: () => void }) {
  const found = FISH_SPECIES.filter((f) => state.fishdex[f.id]).length;
  const sorted = [...FISH_SPECIES].sort((a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity));
  const pct = Math.round((found / FISH_SPECIES.length) * 100);
  return (
    <Modal title="Fishdex" onClose={onClose} wide>
      <div className="dex-progress">
        <div className="bar"><div className="bar-fill progress" style={{ width: `${pct}%` }} /></div>
        <span>{found} / {FISH_SPECIES.length} ditemukan ({pct}%)</span>
      </div>
      <div className="dex-grid">
        {sorted.map((f) => {
          const entry = state.fishdex[f.id];
          if (!entry) {
            return (
              <article key={f.id} className="dex-card locked">
                <FishSilhouette />
                <h3>???</h3>
                <RarityBadge rarity={f.rarity} />
                <p className="muted">Belum ditemukan. Habitat: {f.locations.map((l) => LOCATIONS[l].name).join(', ')}.</p>
              </article>
            );
          }
          return (
            <article key={f.id} className="dex-card">
              <div className="dex-art"><FishPreview speciesId={f.id} size={104} /></div>
              <h3>{f.name}</h3>
              <RarityBadge rarity={f.rarity} />
              <p className="dex-desc">{f.description}</p>
              <dl className="dex-stats">
                <div><dt>Berat terbaik</dt><dd>{entry.bestWeight.toFixed(2)} kg</dd></div>
                <div><dt>Total tangkapan</dt><dd>{entry.catches}</dd></div>
                <div><dt>Habitat</dt><dd>{f.locations.map((l) => LOCATIONS[l].name).join(', ')}</dd></div>
                <div><dt>Sifat</dt><dd>{f.traits.join(', ')}</dd></div>
              </dl>
            </article>
          );
        })}
      </div>
    </Modal>
  );
}

function FishSilhouette() {
  return (
    <svg width="72" height="44" viewBox="-40 -24 80 48" aria-hidden="true" className="silhouette">
      <path d="M-26 0 L-46 -13 L-42 0 L-46 13 Z" fill="#2b2f36" />
      <ellipse cx="0" cy="0" rx="30" ry="14" fill="#2b2f36" />
      <path d="M-6 -12 L8 -12 L1 -25 Z" fill="#2b2f36" />
    </svg>
  );
}
