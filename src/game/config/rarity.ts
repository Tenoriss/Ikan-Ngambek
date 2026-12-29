import type { RarityConfig, RarityId } from '../types';

// Konfigurasi rarity. Nilai spawnWeight dapat diubah tanpa menyentuh logika.
export const RARITIES: Record<RarityId, RarityConfig> = {
  common: { id: 'common', label: 'Common', spawnWeight: 600, color: 0x9aa5b1, valueMultiplier: 1, discoveryReward: 5 },
  uncommon: { id: 'uncommon', label: 'Uncommon', spawnWeight: 250, color: 0x4caf50, valueMultiplier: 1.4, discoveryReward: 10 },
  rare: { id: 'rare', label: 'Rare', spawnWeight: 100, color: 0x2196f3, valueMultiplier: 2, discoveryReward: 25 },
  epic: { id: 'epic', label: 'Epic', spawnWeight: 35, color: 0x9c27b0, valueMultiplier: 3.5, discoveryReward: 60 },
  legendary: { id: 'legendary', label: 'Legendary', spawnWeight: 10, color: 0xff9800, valueMultiplier: 6, discoveryReward: 150 },
  mythical: { id: 'mythical', label: 'Mythical', spawnWeight: 2, color: 0xe91e63, valueMultiplier: 12, discoveryReward: 400 },
};

export const RARITY_ORDER: RarityId[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythical'];
