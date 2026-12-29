import type { BaitConfig, RodConfig } from '../types';

export const RODS: Record<string, RodConfig> = {
  bambu_sederhana: {
    id: 'bambu_sederhana',
    name: 'Joran Bambu',
    tier: 1,
    castDistance: 1,
    tensionTolerance: 70,
    reelPower: 26,
    maxDurability: 100,
    price: 0,
  },
};

export const BAITS: Record<string, BaitConfig> = {
  worm: { id: 'worm', name: 'Cacing', price: 0, effectiveness: 1, usesPerUnit: 1, free: true },
  small_bait: { id: 'small_bait', name: 'Umpan Kecil', price: 15, effectiveness: 1.3, usesPerUnit: 1, free: false },
  fish_bait: { id: 'fish_bait', name: 'Umpan Ikan', price: 35, effectiveness: 1.6, usesPerUnit: 1, free: false },
  special_bait: { id: 'special_bait', name: 'Umpan Spesial', price: 90, effectiveness: 2.2, usesPerUnit: 1, free: false },
};

export const STARTING_ROD_ID = 'bambu_sederhana';
export const STARTING_WORMS = 15;
export const FREE_WORM_AMOUNT = 5;
export const FREE_WORM_COOLDOWN_MS = 30_000;
