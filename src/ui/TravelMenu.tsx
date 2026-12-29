import { useState, type CSSProperties } from 'react';
import { Modal } from './Modal';
import { LOCATIONS, LOCATION_ORDER } from '../game/config/locations';
import { isLocationAvailable } from '../game/config/runtimeOverrides';
import { FISH_SPECIES } from '../game/config/fish';
import { RARITIES, RARITY_ORDER } from '../game/config/rarity';
import type { LocationId } from '../game/types';
import type { TimeOfDay } from '../game/state/playerState';
import { LocationPreview } from './LocationPreview';
import { RarityBadge } from './RarityBadge';
import { Mascot } from './Mascot';

/*
 * Layout kritis dipasang inline agar daftar lokasi tidak bergantung pada urutan cascade stylesheet
 * (sebelumnya daftar tampil sebagai bullet bertumpuk di beberapa browser).
 */
const LIST_RESET: CSSProperties = { listStyle: 'none', padding: 0, margin: 0 };
const CARDS_GRID: CSSProperties = { ...LIST_RESET, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 };
const CARD_BUTTON: CSSProperties = { width: '100%', display: 'grid', gap: 4, padding: 6, textAlign: 'left', background: '#fff', border: '2px solid var(--ink)', borderRadius: 14, boxShadow: '0 3px 0 var(--ink)', color: 'inherit', font: 'inherit' };
const FISH_LIST: CSSProperties = { ...LIST_RESET, display: 'grid', gap: 4, fontSize: 14 };

/**
 * Ojek Pancing trip menu. Lists all six locations with preview, traits, fish, rarity, facilities
 * and sell prices. Locations that are not built yet are shown but cannot be ordered.
 */
/** `current` is null while the player is at home: no location counts as "here" then. */
export function TravelMenu({
  current,
  clock,
  onOrder,
  onClose,
}: {
  current: LocationId | null;
  clock: TimeOfDay;
  onOrder: (id: LocationId, clock: TimeOfDay) => void;
  onClose: () => void;
}) {
  const [departAt, setDepartAt] = useState<TimeOfDay>(clock);
  const [selected, setSelected] = useState<LocationId>('empang');
  const loc = LOCATIONS[selected];
  const fish = FISH_SPECIES.filter((f) => f.locations.includes(selected)).sort((a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity));
  const rarityMix = RARITY_ORDER.map((r) => ({ r, n: fish.filter((f) => f.rarity === r).length })).filter((x) => x.n > 0);
  const open = (id: LocationId) => isLocationAvailable(id);
  const canOrder = open(selected) && selected !== current;

  return (
    <Modal title="Ojek Pancing — Pilih Lokasi" onClose={onClose} wide>
      <div className="travel-head">
        <Mascot size={58} />
        <p>Perjalanan gratis. Pilih tujuanmu, Bang Ojek siap jalan.</p>
      </div>

      <div className="travel-layout">
        <ul className="location-cards" style={CARDS_GRID} aria-label="Daftar lokasi">
          {LOCATION_ORDER.map((id) => {
            const l = LOCATIONS[id];
            const isOpen = open(id);
            return (
              <li key={id}>
                <button
                  type="button"
                  className={`loc-card ${selected === id ? 'on' : ''} ${isOpen ? '' : 'locked'}`}
                  style={{ ...CARD_BUTTON, background: isOpen ? '#fff' : '#eef1f3', outline: selected === id ? '3px solid var(--gold)' : undefined }}
                  onClick={() => setSelected(id)}
                  aria-pressed={selected === id}
                >
                  <LocationPreview id={id} locked={!isOpen} />
                  <span className="loc-card-name">{l.name}</span>
                  <span className="loc-card-meta">
                    {isOpen ? (id === current ? 'Kamu di sini' : 'Tersedia') : 'Belum tersedia'}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <article className="loc-detail" aria-live="polite">
          <h3>{loc.name}</h3>
          <p className="loc-tagline">{loc.tagline}</p>
          <LocationPreview id={loc.id} locked={!open(loc.id)} />
          <p>{loc.description}</p>

          <div className="detail-grid">
            <div>
              <h4>Karakteristik</h4>
              <ul className="plain">{loc.characteristics.map((c) => <li key={c}>{c}</li>)}</ul>
            </div>
            <div>
              <h4>Tingkat kesulitan</h4>
              <p className="stars" aria-label={`${loc.difficulty} dari 5`}>{'★'.repeat(loc.difficulty)}{'☆'.repeat(5 - loc.difficulty)}</p>
              <h4>Harga jual</h4>
              <p>×{loc.priceMultiplier.toFixed(1)} dari harga dasar</p>
              <h4>Biaya stamina</h4>
              <p>{loc.staminaCost} per lemparan</p>
            </div>
            <div>
              <h4>Fasilitas</h4>
              <ul className="plain">
                {loc.facilities.map((f) => (
                  <li key={f.name} className={f.available ? '' : 'muted'}>
                    {f.available ? '✓' : '○'} {f.name}{f.available ? '' : ' (segera)'}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <h4>Ikan yang bisa ditemukan</h4>
          <div className="rarity-mix">
            {rarityMix.map((x) => (
              <span key={x.r} className="mix-chip"><RarityBadge rarity={x.r} /> {x.n}</span>
            ))}
          </div>
          <ul className="loc-fish" style={FISH_LIST}>
            {fish.map((f) => (
              <li key={f.id}>
                <strong>{f.name}</strong> <RarityBadge rarity={f.rarity} />
                <span className="muted"> {f.minWeight}–{f.maxWeight} kg · {RARITIES[f.rarity].label}</span>
              </li>
            ))}
          </ul>

          <div className="order-bar">
            {!open(selected) && <span className="muted">Lokasi ini belum bisa dikunjungi.</span>}
            {open(selected) && selected === current && <span className="muted">Kamu sudah berada di sini.</span>}
            {open(selected) && (
              <div className="time-pick" role="group" aria-label="Waktu berangkat">
                <span className="muted">Berangkat:</span>
                <button type="button" className={`chip-btn ${departAt === 'day' ? 'on' : ''}`} aria-pressed={departAt === 'day'} onClick={() => setDepartAt('day')}>
                  ☀️ Siang
                </button>
                <button type="button" className={`chip-btn ${departAt === 'night' ? 'on' : ''}`} aria-pressed={departAt === 'night'} onClick={() => setDepartAt('night')}>
                  🌙 Malam
                </button>
                {departAt === 'night' && <span className="muted">Ikan malam tak dikenal. Bawa senter di perahu.</span>}
              </div>
            )}
            <button type="button" className="btn btn-primary btn-large" disabled={!canOrder} onClick={() => onOrder(selected, departAt)}>
              {!open(selected) ? 'Belum tersedia' : selected === current ? 'Sudah di sini' : `Pesan ke ${loc.name}`}
            </button>
          </div>
        </article>
      </div>
    </Modal>
  );
}
