import { useState } from 'react';
import { themeFor } from '../game/render/themes';
import type { LocationId } from '../game/types';

/**
 * Pratinjau lokasi di kartu perjalanan: ilustrasi asli dari public/assets/locations/<id>.png.
 * Jika gambar gagal dimuat, kembali ke pratinjau SVG dari warna tema (tidak ada gambar rusak).
 */
export function LocationPreview({ id, locked }: { id: LocationId; locked?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (!failed) {
    return (
      <img
        src={`/assets/locations/${id}.png`}
        alt=""
        loading="lazy"
        onError={() => setFailed(true)}
        className={`loc-preview loc-preview-art ${locked ? 'locked' : ''}`}
      />
    );
  }
  return <ThemePreview id={id} locked={locked} />;
}

/** Pratinjau SVG dari warna tema (cadangan). */
function ThemePreview({ id, locked }: { id: LocationId; locked?: boolean }) {
  const t = themeFor(id);
  const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
  return (
    <svg viewBox="0 0 320 150" className={`loc-preview ${locked ? 'locked' : ''}`} aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={`sky-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={hex(t.skyTop)} />
          <stop offset="1" stopColor={hex(t.skyBottom)} />
        </linearGradient>
      </defs>
      <rect width="320" height="150" fill={`url(#sky-${id})`} />
      <circle cx="260" cy="30" r="16" fill={hex(t.sunColor)} />
      <path d="M0 62 L60 30 L120 58 L190 22 L260 56 L320 40 L320 70 L0 70 Z" fill={hex(t.bankDark)} opacity="0.8" />
      <rect y="66" width="320" height="16" fill={hex(t.bank)} />
      <rect y="80" width="320" height="70" fill={hex(t.waterDeep)} />
      <path d="M0 96 Q40 90 80 96 T160 96 T240 96 T320 96" stroke={hex(t.waterLight)} strokeWidth="3" fill="none" />
      <path d="M0 116 Q40 110 80 116 T160 116 T240 116 T320 116" stroke={hex(t.waterLight)} strokeWidth="3" fill="none" opacity="0.7" />
      <ellipse cx="70" cy="132" rx="16" ry="6" fill={hex(t.lilyPad)} />
      <ellipse cx="230" cy="110" rx="12" ry="5" fill={hex(t.lilyPad)} />
    </svg>
  );
}
