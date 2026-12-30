import { Sprite, Texture } from 'pixi.js';
import { seeded } from './nightSky';

/**
 * Efek permukaan 2D yang ringan. Semua tekstur dibuat sekali (canvas) lalu dipakai ulang oleh sprite.
 * Ini pendekatan 2D untuk ide 3D (PBR, GI, fresnel, caustics), bukan perhitungan fisik penuh.
 */

const cache = new Map<string, Texture>();

function canvasOf(w: number, h: number): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d');
}

function cached(key: string, make: () => Texture): Texture {
  let t = cache.get(key);
  if (!t) {
    t = make();
    cache.set(key, t);
  }
  return t;
}

/** Value noise periodik (0..1), dasar untuk caustics. Nilai diambil dari sel grid `cells`. */
export function valueNoise(size: number, cells: number, seed: number): Float32Array {
  const rnd = seeded(seed);
  const grid = Array.from({ length: cells * cells }, () => rnd());
  const out = new Float32Array(size * size);
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const at = (x: number, y: number) => grid[((((y % cells) + cells) % cells) * cells) + (((x % cells) + cells) % cells)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells;
      const fy = (y / size) * cells;
      const x0 = Math.floor(fx);
      const y0 = Math.floor(fy);
      const tx = smooth(fx - x0);
      const ty = smooth(fy - y0);
      const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx;
      const bottom = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
      out[y * size + x] = top + (bottom - top) * ty;
    }
  }
  return out;
}

/** Pola caustic: garis cahaya tipis dari noise yang "ridged". Berulang (tileable). */
export function causticTexture(): Texture {
  return cached('caustic', () => {
    const size = 256;
    const ctx = canvasOf(size, size);
    if (!ctx) return Texture.WHITE;
    const img = ctx.createImageData(size, size);
    const n1 = valueNoise(size, 6, 41);
    const n2 = valueNoise(size, 12, 43);
    for (let i = 0; i < size * size; i++) {
      const v = 0.6 * n1[i] + 0.4 * n2[i];
      const ridge = 1 - Math.abs(2 * v - 1);
      const c = Math.pow(ridge, 22);
      img.data[i * 4] = 255;
      img.data[i * 4 + 1] = 255;
      img.data[i * 4 + 2] = 255;
      img.data[i * 4 + 3] = Math.round(c * 255);
    }
    ctx.putImageData(img, 0, 0);
    const t = Texture.from(ctx.canvas);
    t.source.style.addressMode = 'repeat';
    return t;
  });
}

/** Radial lembut (putih atau hitam transparan): dipakai untuk bayangan dan glow. */
export function radialTexture(kind: 'shadow' | 'glow'): Texture {
  return cached(`radial-${kind}`, () => {
    const size = 128;
    const ctx = canvasOf(size, size);
    if (!ctx) return Texture.WHITE;
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    if (kind === 'shadow') {
      g.addColorStop(0, 'rgba(0,0,0,0.95)');
      g.addColorStop(0.5, 'rgba(0,0,0,0.5)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      g.addColorStop(0, 'rgba(255,255,255,0.9)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.25)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return Texture.from(ctx.canvas);
  });
}

/** Gradien vertikal untuk fresnel: terang di tepi horizon, pudar ke bawah. */
export function fresnelTexture(): Texture {
  return cached('fresnel', () => {
    const ctx = canvasOf(4, 64);
    if (!ctx) return Texture.WHITE;
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.25)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 64);
    return Texture.from(ctx.canvas);
  });
}

/** Sprite bayangan lembut (soft shadow) berukuran tertentu, dengan opacity awal. */
export function softShadow(width: number, height: number, alpha: number): Sprite {
  const s = new Sprite(radialTexture('shadow'));
  s.anchor.set(0.5);
  s.width = width;
  s.height = height;
  s.alpha = alpha;
  s.eventMode = 'none';
  return s;
}

/** Sprite glow (cahaya pantulan / GI) dengan blend additive. */
export function glowSprite(width: number, height: number, alpha: number, tint = 0xffffff): Sprite {
  const s = new Sprite(radialTexture('glow'));
  s.anchor.set(0.5);
  s.width = width;
  s.height = height;
  s.alpha = alpha;
  s.tint = tint;
  s.blendMode = 'add';
  s.eventMode = 'none';
  return s;
}

/**
 * Kilap permukaan (pendekatan PBR 2D): roughness rendah = garis sorot tajam dan terang,
 * roughness tinggi = sorot menyebar dan redup. Digambar sebagai garis tipis di tepi atas.
 */
export function specularStrip(
  g: { rect: (x: number, y: number, w: number, h: number) => { fill: (o: { color: number; alpha: number }) => unknown } },
  x: number,
  y: number,
  width: number,
  roughness: number,
): void {
  const r = Math.min(1, Math.max(0, roughness));
  const gloss = 1 - r;
  g.rect(x, y, width, 1 + gloss * 2).fill({ color: 0xffffff, alpha: 0.15 + gloss * 0.45 });
}
