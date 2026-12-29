import type { Graphics } from 'pixi.js';

/**
 * Langit malam bersama (rumah dan empang): bintang berkedip dan bulan purnama.
 * Posisi bintang memakai pecahan layar (0..1) sehingga ikut ukuran layar.
 */

export interface Star {
  fx: number;
  fy: number;
  r: number;
  phase: number;
}

/** Deterministic pseudo-random (mulberry32-like) agar posisi bintang tetap sama. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bintang di bagian atas layar. `maxFy` = batas bawah area langit (0..1). */
export function starField(count: number, maxFy: number, seed = 11): Star[] {
  const rnd = seeded(seed);
  const stars: Star[] = [];
  for (let i = 0; i < count; i++) {
    stars.push({ fx: rnd(), fy: rnd() * maxFy, r: 0.8 + rnd() * 1.6, phase: rnd() * Math.PI * 2 });
  }
  return stars;
}

/** Menggambar ulang bintang dengan kedipan. Panggil tiap frame. */
export function drawStars(g: Graphics, stars: readonly Star[], w: number, h: number, time: number, scale = 1): void {
  g.clear();
  for (const s of stars) {
    const alpha = 0.45 + 0.55 * Math.sin(time * 2 + s.phase);
    g.circle(s.fx * w, s.fy * h, s.r * scale).fill({ color: 0xffffff, alpha: Math.max(0.1, alpha) });
  }
}

/** Bulan purnama dengan cahaya dan beberapa kawah tipis. */
export function drawMoon(g: Graphics, cx: number, cy: number, r: number): void {
  g.circle(cx, cy, r * 2.8).fill({ color: 0xdfe9ff, alpha: 0.07 });
  g.circle(cx, cy, r * 1.7).fill({ color: 0xdfe9ff, alpha: 0.14 });
  g.circle(cx, cy, r).fill(0xf3f1dc);
  g.circle(cx - r * 0.35, cy - r * 0.2, r * 0.22).fill({ color: 0xd6d2b8, alpha: 0.8 });
  g.circle(cx + r * 0.3, cy + r * 0.3, r * 0.16).fill({ color: 0xd6d2b8, alpha: 0.8 });
  g.circle(cx + r * 0.1, cy - r * 0.45, r * 0.11).fill({ color: 0xd6d2b8, alpha: 0.7 });
}
