import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import { seeded } from './nightSky';

/**
 * Atmosfer ringan: god rays (sinar dari matahari atau bulan), asap cerobong (volumetrik 2D dari
 * sprite lembut), dan color grading (lapisan multiply per waktu). Semua murah: poligon atau sprite kecil.
 */

// ---- God rays ------------------------------------------------------------

export class GodRays {
  readonly g = new Graphics();
  private readonly beams: { angle: number; spread: number; phase: number; len: number }[] = [];

  constructor(count = 5, seed = 17) {
    const rnd = seeded(seed);
    for (let i = 0; i < count; i++) {
      this.beams.push({ angle: 2.25 + i * 0.12 + rnd() * 0.05, spread: 0.11 + rnd() * 0.08, phase: rnd() * Math.PI * 2, len: 0.7 + rnd() * 0.3 });
    }
  }

  /** Sinar dari (ox, oy) menyebar ke bawah-kiri. 5 poligon per frame: murah. */
  draw(ox: number, oy: number, h: number, time: number, night: boolean): void {
    const g = this.g;
    g.clear();
    const color = night ? 0xbcd4ff : 0xfff3c4;
    for (const b of this.beams) {
      const L = h * 1.35 * b.len;
      const dx = Math.cos(b.angle);
      const dy = Math.sin(b.angle);
      const px = -dy * L * b.spread;
      const py = dx * L * b.spread;
      const alpha = (night ? 0.02 : 0.028) * (0.65 + 0.35 * Math.sin(time * 0.6 + b.phase));
      g.poly([ox, oy, ox + dx * L + px, oy + dy * L + py, ox + dx * L - px, oy + dy * L - py]).fill({ color, alpha });
    }
  }
}

// ---- Asap cerobong (volumetrik 2D) -----------------------------------------

let smokeTex: Texture | null = null;

/** Tekstur putih lembut untuk puff asap. Dibuat sekali. */
function smokeTexture(): Texture {
  if (smokeTex) return smokeTex;
  if (typeof document === 'undefined') return Texture.WHITE;
  const size = 96;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return Texture.WHITE;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  smokeTex = Texture.from(c);
  return smokeTex;
}

interface Puff {
  sprite: Sprite;
  age: number;
  life: number;
  drift: number;
  size: number;
  wobble: number;
}

/** Asap yang naik dari cerobong: puff membesar, memudar, dan terbawa angin pelan. */
export class ChimneySmoke {
  readonly root = new Container();
  private readonly puffs: Puff[] = [];

  constructor(
    private readonly x: number,
    private readonly y: number,
    count = 10,
    seed = 23,
  ) {
    const rnd = seeded(seed);
    const tex = smokeTexture();
    for (let i = 0; i < count; i++) {
      const sprite = new Sprite(tex);
      sprite.anchor.set(0.5);
      sprite.visible = false;
      this.root.addChild(sprite);
      this.puffs.push({ sprite, age: i * 0.45, life: 4.2 + rnd() * 1.2, drift: 8 + rnd() * 10, size: 26 + rnd() * 14, wobble: rnd() * Math.PI * 2 });
    }
  }

  /** Gerak tiap puff; alpha dan tint mengikuti siang atau malam. */
  update(dt: number, night: boolean): void {
    const tint = night ? 0x8d9ac0 : 0xe6e2da;
    for (const p of this.puffs) {
      p.age += dt;
      if (p.age > p.life) p.age -= p.life;
      const k = p.age / p.life;
      const s = p.sprite;
      s.visible = true;
      s.position.set(this.x + p.drift * k + Math.sin(p.age * 1.3 + p.wobble) * 5, this.y - 70 * k);
      s.width = p.size * (0.5 + k * 2.2);
      s.height = s.width;
      const fadeIn = Math.min(1, k / 0.12);
      s.alpha = 0.3 * (1 - k) * fadeIn;
      s.tint = tint;
    }
  }
}

// ---- Color grading ----------------------------------------------------------

/**
 * Lapisan color grading: tint hangat di siang, biru dingin di malam. Memakai alpha biasa, bukan
 * blend multiply: multiply di dalam stage yang berfilter memicu error batcher Pixi.
 */
export function drawGrade(g: Graphics, w: number, h: number, night: boolean): void {
  g.clear();
  if (night) g.rect(0, 0, w, h).fill({ color: 0x1c2e66, alpha: 0.14 });
  else g.rect(0, 0, w, h).fill({ color: 0xffd9a0, alpha: 0.07 });
}
