import type { CatchResult } from '../game/types';
import { FISH_SPECIES } from '../game/config/fish';
import { LOCATIONS } from '../game/config/locations';
import { RarityBadge } from './RarityBadge';
import { FishPreview } from './FishPreview';

export function CatchModal({ result, notices, stored, onClose }: { result: CatchResult; notices: string[]; stored: boolean; onClose: () => void }) {
  const fish = FISH_SPECIES.find((f) => f.id === result.speciesId);
  const location = LOCATIONS[result.locationId];
  const rare = result.rarity !== 'common' && result.rarity !== 'uncommon';
  return (
    <div className="overlay catch-overlay" role="dialog" aria-modal="true" aria-label="Hasil tangkapan">
      <section className={`catch-card ${rare ? 'catch-rare' : ''} rarity-glow-${result.rarity}`}>
        <p className="catch-kicker">{rare ? 'Tangkapan langka!' : 'Tangkapan!'}</p>
        <h2 className="catch-name">{fish?.name ?? result.speciesId}</h2>
        <div className="catch-preview">
          <FishPreview speciesId={result.speciesId} size={180} />
        </div>
        <RarityBadge rarity={result.rarity} />
        {fish && <p className="catch-desc">{fish.description}</p>}
        <dl className="stat-grid">
          <div><dt>Berat</dt><dd>{result.weight.toFixed(2)} kg</dd></div>
          <div><dt>Nilai</dt><dd>{result.value} Coins</dd></div>
          <div><dt>Lokasi</dt><dd>{location.name}</dd></div>
          <div><dt>Ember</dt><dd>{stored ? 'Tersimpan' : 'Penuh!'}</dd></div>
        </dl>
        {result.isPersonalRecord && <p className="badge-line record">Rekor berat pribadi baru!</p>}
        {result.isNewSpecies && <p className="badge-line discovery">Spesies baru di Fishdex!</p>}
        {notices.map((n) => (
          <p key={n} className="notice">{n}</p>
        ))}
        <button type="button" className="btn btn-primary btn-large" onClick={onClose} autoFocus>
          Lanjut Memancing
        </button>
      </section>
    </div>
  );
}
