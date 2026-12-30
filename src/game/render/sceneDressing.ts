import { Application, Container, Graphics, Sprite, Texture } from 'pixi.js';
import { glossEdge, shadeLit, shadeSide } from './materials';

/**
 * Set dressing (properti dekorasi) dan vegetasi instanced. Properti digambar sekali sebagai Graphics
 * statis. Vegetasi dibuat sebagai SATU tekstur lalu dipakai ulang oleh banyak sprite, sehingga Pixi
 * membatch semuanya dalam beberapa draw call (mirip instancing).
 */

/** Tepi terang di atas dan gelap di bawah: detail tepi untuk papan, kotak, dan papan nama. */
export function bevel(g: Graphics, x: number, y: number, w: number, h: number): void {
  g.rect(x, y, w, 1.5).fill({ color: 0xffffff, alpha: 0.28 });
  g.rect(x, y + h - 1.5, w, 1.5).fill({ color: 0x000000, alpha: 0.25 });
}

/** Paku kecil berjajar. */
export function rivets(g: Graphics, x: number, y: number, count: number, gap: number): void {
  for (let i = 0; i < count; i++) g.circle(x + i * gap, y, 1.6).fill({ color: 0x2a1a0e, alpha: 0.7 });
}

/** Kotak kayu dengan papan dan tepi. */
export function drawCrate(g: Graphics, x: number, y: number, s: number): void {
  const w = 26 * s;
  const h = 22 * s;
  const wood = 0xa86f40;
  g.rect(x, y - h, w, h).fill(wood);
  g.rect(x, y - h, w, h).fill({ color: shadeSide(wood, 0.35), alpha: 0.35 });
  for (let i = 1; i < 3; i++) g.rect(x, y - h + (h * i) / 3, w, 1.2 * s).fill({ color: 0x5a3a20, alpha: 0.6 });
  g.rect(x + 3 * s, y - h + 3 * s, 2 * s, h - 6 * s).fill({ color: 0x5a3a20, alpha: 0.5 });
  g.rect(x + w - 5 * s, y - h + 3 * s, 2 * s, h - 6 * s).fill({ color: 0x5a3a20, alpha: 0.5 });
  bevel(g, x, y - h, w, h);
  glossEdge(g, 'wood', x, y - h, w);
}

/** Tong dengan cincin logam, mengkilap (metal). */
export function drawBarrel(g: Graphics, x: number, y: number, s: number): void {
  const w = 22 * s;
  const h = 30 * s;
  const wood = 0x7a4d2a;
  g.roundRect(x, y - h, w, h, 4 * s).fill(wood);
  g.rect(x + w * 0.2, y - h, 2 * s, h).fill({ color: 0x000000, alpha: 0.18 });
  g.rect(x + w * 0.7, y - h, 2 * s, h).fill({ color: 0xffffff, alpha: 0.12 });
  for (const fy of [0.2, 0.8]) g.rect(x - 1 * s, y - h * fy, w + 2 * s, 2.5 * s).fill({ color: 0x5b6670, alpha: 0.95 });
  glossEdge(g, 'metal', x + 2 * s, y - h + 2 * s, w - 4 * s);
}

/** Tumpukan kayu bakar: lingkaran potongan kayu bertumpuk. */
export function drawLogPile(g: Graphics, x: number, y: number, s: number): void {
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 4 - row; i++) {
      const cx = x + (i * 2 + row) * 9 * s;
      const cy = y - row * 9 * s;
      g.circle(cx, cy, 7 * s).fill(shadeLit(0xa86f40, 0.05));
      g.circle(cx, cy, 3.5 * s).fill({ color: 0xe8c08a, alpha: 0.9 });
      g.circle(cx, cy, 7 * s).stroke({ width: 1, color: 0x5a3a20, alpha: 0.7 });
    }
  }
}

/** Batu-batu kecil di tepi jalan. */
export function drawRocks(g: Graphics, x: number, y: number, s: number): void {
  for (const [dx, dy, r] of [[0, 0, 9], [14, 3, 6], [-12, 4, 5]] as const) {
    g.ellipse(x + dx * s, y + dy * s, r * s, r * 0.6 * s).fill(0x8f877a);
    g.ellipse(x + (dx - 2) * s, y + (dy - 2) * s, r * 0.5 * s, r * 0.3 * s).fill({ color: 0xffffff, alpha: 0.18 });
  }
}

/** Pot tanaman dengan bunga. */
export function drawPlanter(g: Graphics, x: number, y: number, s: number): void {
  g.roundRect(x, y - 14 * s, 22 * s, 14 * s, 2 * s).fill(0xb5653a);
  bevel(g, x, y - 14 * s, 22 * s, 14 * s);
  for (let i = 0; i < 4; i++) {
    const fx = x + 4 * s + i * 4.5 * s;
    g.moveTo(fx, y - 14 * s).lineTo(fx, y - 22 * s).stroke({ width: 1.2, color: 0x3f7a30 });
    g.circle(fx, y - 23 * s, 2.6 * s).fill([0xff6b8a, 0xffd23f, 0xffffff, 0xb388ff][i]);
  }
}

// ---- Vegetasi instanced ------------------------------------------------------

/** Satu rumpun rumput (putih, diwarnai lewat tint saat instancing). */
function tuftGraphic(): Graphics {
  const g = new Graphics();
  for (const [x, h, lean] of [[-5, 10, -2], [-1, 14, 1], [3, 11, 2], [7, 8, -1]] as const) {
    g.moveTo(x, 0).lineTo(x + lean, -h).stroke({ width: 2, color: 0xffffff });
  }
  return g;
}

/** Semak bulat dari tiga lingkaran (putih, diwarnai lewat tint). */
function bushGraphic(): Graphics {
  const g = new Graphics();
  g.circle(0, -14, 14).fill(0xffffff);
  g.circle(-10, -8, 10).fill(0xdddddd);
  g.circle(10, -8, 10).fill(0xeeeeee);
  return g;
}

/** Membuat tekstur dari Graphics sekali, lalu Graphics dibuang. */
export function bakeTexture(app: Application, make: () => Graphics): Texture {
  const g = make();
  const tex = app.renderer.generateTexture(g);
  g.destroy();
  return tex;
}

/**
 * Menyebar `count` sprite memakai satu tekstur dan tint acak dari palet. Titik pivot di dasar (anchor bawah).
 * Dipanggil sekali saat scene dibangun; posisi tetap.
 */
export function scatterInstances(
  parent: Container,
  texture: Texture,
  rnd: () => number,
  count: number,
  bounds: { x0: number; x1: number; y0: number; y1: number },
  palette: readonly number[],
  scale: { min: number; max: number },
): void {
  for (let i = 0; i < count; i++) {
    const sp = new Sprite(texture);
    sp.anchor.set(0.5, 1);
    sp.position.set(bounds.x0 + rnd() * (bounds.x1 - bounds.x0), bounds.y0 + rnd() * (bounds.y1 - bounds.y0));
    const k = scale.min + rnd() * (scale.max - scale.min);
    sp.scale.set(k * (rnd() < 0.5 ? -1 : 1), k);
    sp.tint = palette[Math.floor(rnd() * palette.length)];
    sp.eventMode = 'none';
    parent.addChild(sp);
  }
}

export const GRASS_PALETTE = [0x5f9a48, 0x9ad46a, 0x6fae50, 0x4d8a3a, 0x7fc05a];
export const BUSH_PALETTE = [0x3d8a3a, 0x4a9a44, 0x2f7a32, 0x5aa552];

export { tuftGraphic, bushGraphic };
