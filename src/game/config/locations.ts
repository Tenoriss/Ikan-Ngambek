import type { LocationConfig, LocationId } from '../types';

// Enam lokasi sesuai spesifikasi. Hanya EMPANG yang tersedia pada Phase 1.
export const LOCATIONS: Record<LocationId, LocationConfig> = {
  empang: {
    id: 'empang',
    name: 'Empang',
    tagline: 'Kolam tenang untuk belajar memancing.',
    priceMultiplier: 1,
    biteWaitMin: 3,
    biteWaitMax: 8,
    staminaCost: 5,
    available: true,
  },
  danau_tenang: {
    id: 'danau_tenang', name: 'Danau Tenang', tagline: 'Danau luas dengan pemandangan alam.',
    priceMultiplier: 1.2, biteWaitMin: 4, biteWaitMax: 10, staminaCost: 6, available: false,
  },
  sungai_deras: {
    id: 'sungai_deras', name: 'Sungai Deras', tagline: 'Arus kuat, ikan kuat.',
    priceMultiplier: 1.4, biteWaitMin: 3, biteWaitMax: 9, staminaCost: 7, available: false,
  },
  rawa: {
    id: 'rawa', name: 'Rawa', tagline: 'Air gelap dan ikan langka.',
    priceMultiplier: 1.6, biteWaitMin: 5, biteWaitMax: 12, staminaCost: 7, available: false,
  },
  waduk_dalam: {
    id: 'waduk_dalam', name: 'Waduk Dalam', tagline: 'Air dalam, ikan raksasa.',
    priceMultiplier: 1.8, biteWaitMin: 6, biteWaitMax: 14, staminaCost: 8, available: false,
  },
  laut: {
    id: 'laut', name: 'Laut', tagline: 'Ombak besar, rarity tinggi.',
    priceMultiplier: 2.2, biteWaitMin: 6, biteWaitMax: 15, staminaCost: 9, available: false,
  },
};
