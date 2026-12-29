import { Container, Texture, TilingSprite } from 'pixi.js';
import { seeded } from './nightSky';

/**
 * Efek roughness: tekstur grain halus yang diulang di atas scene, memberi kesan permukaan kasar.
 * Ringan: satu tekstur kecil yang dibuat sekali, tanpa filter dan tanpa perhitungan per frame.
 */

const GRAIN_SIZE = 128;

export function createGrainTexture(seed = 13): Texture {
  if (typeof document === 'undefined') return Texture.WHITE;
  const canvas = document.createElement('canvas');
  canvas.width = GRAIN_SIZE;
  canvas.height = GRAIN_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Texture.WHITE;
  const rnd = seeded(seed);
  const img = ctx.createImageData(GRAIN_SIZE, GRAIN_SIZE);
  for (let i = 0; i < img.data.length; i += 4) {
    // Abu-abu dengan variasi kecil: gelap dan terang acak.
    const v = rnd() < 0.5 ? 0 : 255;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const texture = Texture.from(canvas);
  texture.source.style.addressMode = 'repeat';
  return texture;
}

/** Lapisan grain. Pasang sekali di scene; ukurannya diatur saat resize. */
export class Roughness {
  readonly sprite: TilingSprite;

  constructor(alpha = 0.06) {
    this.sprite = new TilingSprite({ texture: createGrainTexture(), width: 1, height: 1 });
    this.sprite.alpha = alpha;
    this.sprite.eventMode = 'none';
  }

  attach(parent: Container): void {
    parent.addChild(this.sprite);
  }

  resize(w: number, h: number): void {
    this.sprite.width = w;
    this.sprite.height = h;
  }

  setVisible(on: boolean): void {
    this.sprite.visible = on;
  }

  destroy(): void {
    this.sprite.destroy();
  }
}
