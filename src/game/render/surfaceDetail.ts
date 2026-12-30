import type { Graphics } from 'pixi.js';

/**
 * Detail tekstur prosedural untuk pohon, rumput, dan gunung. Digambar sekali saat scene dibangun
 * (statis), jadi tidak menambah biaya per frame. `rnd` harus deterministik agar hasilnya stabil.
 */

export type Rnd = () => number;

/** Bintik daun gelap dan terang di dalam kanopi lingkaran. */
export function canopySpeckle(g: Graphics, cx: number, cy: number, r: number, rnd: Rnd, count = 36): void {
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * r * 0.9;
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d;
    const size = 1.5 + rnd() * 2.5;
    const dark = rnd() < 0.55;
    g.circle(x, y, size).fill({ color: dark ? 0x1f5a24 : 0x7fd17a, alpha: dark ? 0.45 : 0.4 });
  }
}

/** Guratan kulit kayu pada batang vertikal. */
export function barkLines(g: Graphics, x: number, y0: number, y1: number, width: number, rnd: Rnd, count = 4): void {
  for (let i = 0; i < count; i++) {
    const lx = x + rnd() * width;
    const ly = y0 + rnd() * (y1 - y0);
    const len = 6 + rnd() * 12;
    g.moveTo(lx, ly).lineTo(lx + (rnd() - 0.5) * 2, ly + len).stroke({ width: 1, color: 0x4a2c16, alpha: 0.45 });
  }
}

/** Helai rumput kecil di area persegi panjang. */
export function grassBlades(g: Graphics, x0: number, x1: number, y0: number, y1: number, rnd: Rnd, count: number, colors: readonly number[]): void {
  for (let i = 0; i < count; i++) {
    const x = x0 + rnd() * (x1 - x0);
    const y = y0 + rnd() * (y1 - y0);
    const h = 4 + rnd() * 7;
    const lean = (rnd() - 0.5) * 4;
    const color = colors[Math.floor(rnd() * colors.length)];
    g.moveTo(x, y).lineTo(x + lean, y - h).stroke({ width: 1.2, color, alpha: 0.75 });
  }
}

/** Guratan dan sisi terang-gelap di sepanjang punggung gunung (polyline). */
export function mountainFacets(g: Graphics, ridge: readonly number[], rnd: Rnd, baseY: number): void {
  for (let i = 0; i + 3 < ridge.length; i += 2) {
    const x0 = ridge[i];
    const y0 = ridge[i + 1];
    const x1 = ridge[i + 2];
    const y1 = ridge[i + 3];
    const segs = 4;
    for (let k = 0; k < segs; k++) {
      const t = (k + rnd() * 0.5) / segs;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      const len = 14 + rnd() * 26;
      const lit = rnd() < 0.5;
      g.moveTo(x, y).lineTo(x + (lit ? 4 : -4), y + len).stroke({ width: 2, color: lit ? 0xb9e6b0 : 0x3f7a3f, alpha: lit ? 0.22 : 0.3 });
    }
  }
  // Bintik batu kecil di kaki gunung.
  for (let i = 0; i < 40; i++) {
    const x = rnd() * 2400;
    const y = baseY - rnd() * 30;
    g.circle(x, y, 1 + rnd() * 1.5).fill({ color: 0x2f5f3a, alpha: 0.3 });
  }
}

/** Cahaya tepi di sisi kanan atas kanopi (arah matahari atau bulan). Digambar ulang saat waktu berganti. */
export function canopyRim(g: Graphics, cx: number, cy: number, r: number, color: number, alpha: number): void {
  g.arc(cx, cy, r * 0.92, -Math.PI * 0.8, -Math.PI * 0.15).stroke({ width: 3, color, alpha });
}

/** Cahaya tepi di punggung gunung (polyline atas). */
export function ridgeRim(g: Graphics, ridge: readonly number[], color: number, alpha: number): void {
  for (let i = 0; i + 3 < ridge.length; i += 2) {
    g.moveTo(ridge[i], ridge[i + 1] - 1).lineTo(ridge[i + 2], ridge[i + 3] - 1).stroke({ width: 2.5, color, alpha });
  }
}

/** Warna cahaya tepi: hangat saat siang, dingin saat malam (bulan). */
export function rimColor(night: boolean): { color: number; alpha: number } {
  return night ? { color: 0xbcd4ff, alpha: 0.34 } : { color: 0xfff3c4, alpha: 0.3 };
}
