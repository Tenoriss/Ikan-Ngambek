import type { Graphics } from 'pixi.js';
import type { CharacterPalette } from './drawCharacter';

/**
 * Subsurface scattering (pendekatan 2D murah). Cahaya yang menembus bagian tipis (sirip, tepi tubuh)
 * tampak sebagai tepi hangat. Caranya: sprite digambar ulang sedikit lebih besar, di belakang sprite
 * asli, dengan warna yang sudah dicampur ke warna cahaya dan blend additive. Sprite asli yang
 * opak menutupi bagian tengah, sehingga yang terlihat hanya tepinya.
 */

export const SSS_WARM = 0xffc777;
export const SSS_COOL = 0x9fc4ff;

/** Warna cahaya yang menembus: hangat di siang, dingin di bawah bulan. */
export function scatterTint(night: boolean): number {
  return night ? SSS_COOL : SSS_WARM;
}

/** Campur warna `c` ke `tint` sebanyak `t` (0..1). */
export function mixTowards(c: number, tint: number, t: number): number {
  const ar = (c >> 16) & 255;
  const ag = (c >> 8) & 255;
  const ab = c & 255;
  const br = (tint >> 16) & 255;
  const bg = (tint >> 8) & 255;
  const bb = tint & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const b = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | b;
}

/** Palet karakter untuk lapisan halo: semua warna dicampur ke warna cahaya. */
export function scatterPalette(p: CharacterPalette, tint: number, t = 0.55): CharacterPalette {
  return {
    shirt: mixTowards(p.shirt, tint, t),
    shirtDark: mixTowards(p.shirtDark, tint, t),
    hat: mixTowards(p.hat, tint, t),
    hatBand: mixTowards(p.hatBand, tint, t),
    pants: mixTowards(p.pants, tint, t),
    hair: mixTowards(p.hair, tint, t),
  };
}

/** Setup halo: blend additive dan transparansi tetap. Dipanggil sekali saat membuat Graphics. */
export function configureHalo(g: Graphics, alpha: number): void {
  g.blendMode = 'add';
  g.alpha = alpha;
}
