import { FISH_SPECIES } from '../game/config/fish';

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/**
 * SVG preview of a fish species. Mirrors the geometry of render/drawFish.ts (the in-water sprite)
 * so the catch card shows the same fish the player reeled in.
 */
export function FishPreview({ speciesId, size = 160 }: { speciesId: string; size?: number }) {
  const species = FISH_SPECIES.find((f) => f.id === speciesId);
  if (!species) return null;
  const body = hex(species.bodyColor);
  const fin = hex(species.finColor);
  const angry = speciesId === 'ikan_mas_koki';
  return (
    <svg
      className="fish-preview"
      viewBox="-52 -30 94 50"
      width={size}
      height={(size * 50) / 94}
      role="img"
      aria-label={`Gambar ${species.name}`}
    >
      <polygon points="-26,0 -46,-13 -42,0 -46,13" fill={fin} />
      <polygon points="-6,-12 8,-12 1,-25" fill={fin} />
      <ellipse cx="0" cy="0" rx="30" ry="14" fill={body} />
      <ellipse cx="2" cy="6" rx="20" ry="6" fill="#ffffff" opacity="0.25" />
      <polygon points="-4,3 8,14 12,3" fill={fin} opacity="0.6" />
      <circle cx="16" cy="-3" r="5" fill="#ffffff" />
      <circle cx="17.5" cy="-3" r="2.6" fill="#1d1d1d" />
      {angry ? (
        <>
          <line x1="9" y1="-10" x2="22" y2="-5" stroke="#1d1d1d" strokeWidth="2.4" />
          <path d="M21 8 Q17 4 13 8" fill="none" stroke="#1d1d1d" strokeWidth="1.8" />
        </>
      ) : (
        <path d="M20 6 Q17 9 14 6" fill="none" stroke="#1d1d1d" strokeWidth="1.4" />
      )}
    </svg>
  );
}
