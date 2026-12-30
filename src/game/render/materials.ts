import type { Graphics } from 'pixi.js';
import { mixTowards } from './subsurface';

/**
 * Material PBR 2D. Tidak ada shading fisik; roughness dipakai untuk mengatur seberapa tajam
 * dan terang kilap di tepi permukaan (highlight). Angka ini per material, bukan per objek.
 */
export type MaterialId = 'wood' | 'metal' | 'clay' | 'stone' | 'cloth';

export const MATERIAL_ROUGHNESS: Readonly<Record<MaterialId, number>> = {
  wood: 0.6,
  metal: 0.2,
  clay: 0.85,
  stone: 0.9,
  cloth: 0.95,
};

/** Highlight tipis di tepi atas: makin rendah roughness, makin tajam dan terang. */
export function glossEdge(g: Graphics, material: MaterialId, x: number, y: number, width: number): void {
  const gloss = 1 - MATERIAL_ROUGHNESS[material];
  g.rect(x, y, width, 1 + gloss * 2).fill({ color: 0xffffff, alpha: 0.08 + gloss * 0.5 });
}

/** Sisi gelap (shadow side) untuk kesan volume sederhana, dengan cahaya dari kanan atas. */
export function shadeSide(color: number, amount = 0.25): number {
  return mixTowards(color, 0x000000, amount);
}

/** Warna sisi terang (lit side). */
export function shadeLit(color: number, amount = 0.2): number {
  return mixTowards(color, 0xffffff, amount);
}
