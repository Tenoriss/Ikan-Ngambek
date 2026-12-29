import type { LocationId } from '../types';

/** Visual identity per location. Adding a location = adding a theme entry (Part 05: unique backgrounds). */
export interface LocationTheme {
  skyTop: number;
  skyBottom: number;
  bank: number;
  bankDark: number;
  waterDeep: number;
  waterLight: number;
  waterFoam: number;
  dock: number;
  treeLeaf: number;
  reed: number;
  lilyPad: number;
  sunColor: number;
  /** Decorative swimmers. Colours are picked from the location's fish. */
  swimmers: { body: number; fin: number }[];
}

export const THEMES: Partial<Record<LocationId, LocationTheme>> = {
  empang: {
    skyTop: 0x8fd3e8,
    skyBottom: 0xd9f4d0,
    bank: 0x7cb85a,
    bankDark: 0x5a9443,
    waterDeep: 0x2e8b8f,
    waterLight: 0x5cc2b8,
    waterFoam: 0xe9fff5,
    dock: 0xb07a45,
    treeLeaf: 0x3f8f3a,
    reed: 0x6aa84f,
    lilyPad: 0x4fa35a,
    sunColor: 0xfff1a8,
    swimmers: [
      { body: 0x8fb8c9, fin: 0x5d8aa0 },
      { body: 0xff7a3d, fin: 0xffc04d },
      { body: 0x9bb0a0, fin: 0xc07a5a },
    ],
  },
};


const SWIM = (a: number, b: number) => [{ body: a, fin: b }, { body: 0xff7a3d, fin: 0xffc04d }, { body: 0x9bb0a0, fin: 0xc07a5a }];

THEMES.danau_tenang = {
  skyTop: 0x7cc4ef, skyBottom: 0xcfeefa, bank: 0x6fae5a, bankDark: 0x4c8a40, waterDeep: 0x1f6f9c, waterLight: 0x58b5dc, waterFoam: 0xf0fbff,
  dock: 0xa0703d, treeLeaf: 0x3a8a4a, reed: 0x7fb85a, lilyPad: 0x4aa06a, sunColor: 0xfff5c2, swimmers: SWIM(0xdfe6ea, 0x9fb0ba),
};
THEMES.sungai_deras = {
  skyTop: 0x6fa8c9, skyBottom: 0xbcd8e3, bank: 0x8a9a5a, bankDark: 0x5e6e3a, waterDeep: 0x2a5f7a, waterLight: 0x7fc4d6, waterFoam: 0xffffff,
  dock: 0x7a5a3a, treeLeaf: 0x4a7a3a, reed: 0x9ab85a, lilyPad: 0x5a8a5a, sunColor: 0xffe6a0, swimmers: SWIM(0x9ec7b5, 0xd9a441),
};
THEMES.rawa = {
  skyTop: 0x6b7f6a, skyBottom: 0xa8b89a, bank: 0x5a6b3a, bankDark: 0x3a4a24, waterDeep: 0x2b3a2a, waterLight: 0x4f6b4a, waterFoam: 0xb8c8a0,
  dock: 0x5a4030, treeLeaf: 0x2e4a2a, reed: 0x7a8a4a, lilyPad: 0x3e6a3a, sunColor: 0xd8c890, swimmers: SWIM(0x5b6b3a, 0x2e3b1c),
};
THEMES.waduk_dalam = {
  skyTop: 0x5a7fb0, skyBottom: 0xbcd0e8, bank: 0x7f9a6a, bankDark: 0x566e48, waterDeep: 0x1d4a6e, waterLight: 0x3f7fa6, waterFoam: 0xcfe8f6,
  dock: 0x8a6a48, treeLeaf: 0x3e6e52, reed: 0x8fae70, lilyPad: 0x3e8a6a, sunColor: 0xfff0c0, swimmers: SWIM(0x3f6f8a, 0x9ad0e6),
};
THEMES.laut = {
  skyTop: 0x3f8fd6, skyBottom: 0xbfe6f5, bank: 0xe6d28a, bankDark: 0xc4ae68, waterDeep: 0x1565a8, waterLight: 0x3fb0e0, waterFoam: 0xffffff,
  dock: 0x9a7048, treeLeaf: 0x2f9a6a, reed: 0xb8d070, lilyPad: 0x2f8aa0, sunColor: 0xfff8d0, swimmers: SWIM(0x2f5fa8, 0xf2c230),
};

export function themeFor(id: LocationId): LocationTheme {
  const t = THEMES[id];
  if (!t) throw new Error(`Tema untuk lokasi ${id} belum tersedia`);
  return t;
}
