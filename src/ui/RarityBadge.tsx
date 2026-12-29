import { RARITIES } from '../game/config/rarity';
import type { RarityId } from '../game/types';

export function RarityBadge({ rarity }: { rarity: RarityId }) {
  const r = RARITIES[rarity];
  return (
    <span className={`rarity rarity-${rarity}`} style={{ background: `#${r.color.toString(16).padStart(6, '0')}` }}>
      {r.label}
    </span>
  );
}
