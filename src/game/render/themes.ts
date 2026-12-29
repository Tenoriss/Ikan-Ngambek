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

export function themeFor(id: LocationId): LocationTheme {
  const t = THEMES[id];
  if (!t) throw new Error(`Tema untuk lokasi ${id} belum tersedia`);
  return t;
}
