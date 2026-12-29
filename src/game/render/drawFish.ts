import type { Graphics } from 'pixi.js';

export interface FishDrawOptions {
  body: number;
  fin: number;
  /** Adds the signature ngambek eyebrow and frown. */
  angry?: boolean;
  /** Tail animation phase in radians. */
  tailPhase?: number;
  alpha?: number;
}

/**
 * Procedural fish sprite (local coordinates, centred on 0,0, facing right, ~90 px long).
 * Caller clears the Graphics. Placeholder art until the owner supplies sprites (see docs/ASSETS.md).
 */
export function drawFish(g: Graphics, o: FishDrawOptions): void {
  const alpha = o.alpha ?? 1;
  const wag = Math.sin(o.tailPhase ?? 0) * 4;
  g.poly([-26, 0, -46, -13 + wag, -42, 0 + wag * 0.3, -46, 13 + wag]).fill({ color: o.fin, alpha });
  g.poly([-6, -12, 8, -12, 1, -25]).fill({ color: o.fin, alpha });
  g.ellipse(0, 0, 30, 14).fill({ color: o.body, alpha });
  g.ellipse(2, 6, 20, 6).fill({ color: 0xffffff, alpha: 0.25 * alpha });
  g.poly([-4, 3, 8, 14, 12, 3]).fill({ color: o.fin, alpha: 0.6 * alpha });
  g.circle(16, -3, 5).fill({ color: 0xffffff, alpha });
  g.circle(17.5, -3, 2.6).fill({ color: 0x1d1d1d, alpha });
  if (o.angry) {
    g.moveTo(9, -10).lineTo(22, -5).stroke({ width: 2.4, color: 0x1d1d1d, alpha });
    g.moveTo(21, 8).quadraticCurveTo(17, 4, 13, 8).stroke({ width: 1.8, color: 0x1d1d1d, alpha });
  } else {
    g.moveTo(20, 6).quadraticCurveTo(17, 9, 14, 6).stroke({ width: 1.4, color: 0x1d1d1d, alpha });
  }
}
