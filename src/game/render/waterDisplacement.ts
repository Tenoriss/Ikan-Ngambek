import { Container, DisplacementFilter, Sprite, Texture } from 'pixi.js';
import { seeded } from './nightSky';

/**
 * Efek displacement untuk permukaan air. Peta offset dibuat secara procedural (value noise yang
 * mulus dan dapat diulang), jadi tidak perlu aset gambar. Peta digeser pelan setiap frame sehingga
 * garis air tampak bergelombang dan memantulkan cahaya.
 */

const MAP_SIZE = 512;

/** Value noise periodik dengan dua oktaf. Nilai tengah 0.5 = tidak ada offset. */
export function createNoiseTexture(size = 128, seed = 7): Texture {
  if (typeof document === 'undefined') return Texture.WHITE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const rnd = seeded(seed);
  const grid = (n: number) => Array.from({ length: n * n }, () => rnd());
  const gridRed = grid(6);
  const gridRedFine = grid(12);
  const gridGreen = grid(6);
  const gridGreenFine = grid(12);

  const smooth = (t: number) => t * t * (3 - 2 * t);
  const sample = (gr: number[], n: number, x: number, y: number): number => {
    const fx = x * n;
    const fy = y * n;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = smooth(fx - x0);
    const ty = smooth(fy - y0);
    const at = (xi: number, yi: number) => gr[((((yi % n) + n) % n) * n) + (((xi % n) + n) % n)];
    const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx;
    const bottom = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
    return top + (bottom - top) * ty;
  };

  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const r = 0.65 * sample(gridRed, 6, u, v) + 0.35 * sample(gridRedFine, 12, u, v);
      const g = 0.65 * sample(gridGreen, 6, u, v) + 0.35 * sample(gridGreenFine, 12, u, v);
      const i = (y * size + x) * 4;
      img.data[i] = Math.round(r * 255);
      img.data[i + 1] = Math.round(g * 255);
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const texture = Texture.from(canvas);
  texture.source.style.addressMode = 'repeat';
  return texture;
}

/** Filter displacement yang bisa digeser dan diatur kekuatannya. */
export class WaterDisplacement {
  readonly filter: DisplacementFilter;
  private readonly sprite: Sprite;
  private enabled = true;

  constructor(strength = 6) {
    this.sprite = new Sprite(createNoiseTexture());
    this.sprite.width = MAP_SIZE;
    this.sprite.height = MAP_SIZE;
    this.filter = new DisplacementFilter({ sprite: this.sprite, scale: strength });
  }

  /** Sprite peta harus berada di scene agar transformasinya diperbarui. Filter menyembunyikannya sendiri. */
  attach(stage: Container): void {
    stage.addChild(this.sprite);
  }

  /** Geser peta dan ayun kekuatan pelan. `time` dalam detik. */
  update(time: number, strength: number): void {
    if (!this.enabled) return;
    this.sprite.position.set(-((time * 18) % MAP_SIZE), -((time * 11) % MAP_SIZE));
    const wobble = 1 + Math.sin(time * 0.9) * 0.2;
    this.filter.scale.set(strength * wobble, strength * 1.3 * wobble);
  }

  /** Nonaktifkan efek (mis. saat pengguna memilih reduced motion). */
  setEnabled(on: boolean): void {
    this.enabled = on;
  }

  destroy(): void {
    this.sprite.destroy();
    this.filter.destroy();
  }
}

/** Pengguna minta gerakan dikurangi: efek air dimatikan. */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

