import type { Graphics } from 'pixi.js';

export type CharacterPose = 'idle' | 'casting' | 'waiting' | 'reeling';

export interface CharacterPoseState {
  pose: CharacterPose;
  /** Seconds since the scene started, used for idle breathing and blinking. */
  time: number;
  /** Rod tip angle for the current pose, filled in by the caller. */
  rodTipX: number;
  rodTipY: number;
}

/** Character anchor points in local space (feet at 0,0). Units are px before scaling. */
export const CHARACTER_HAND = { x: 14, y: -52 };
export const CHARACTER_ROD_BASE = { x: 26, y: -50 };

/**
 * Draws the player character as layered shapes (body, head, hat, arm, rod).
 * Layers are separate Graphics so future clothes/hats/hair can be swapped without new sprites (Part 08).
 */
export function drawCharacter(body: Graphics, rod: Graphics, state: CharacterPoseState): void {
  body.clear();
  rod.clear();
  const breathe = Math.sin(state.time * 2.2) * 1.2;
  const bob = state.pose === 'reeling' ? Math.sin(state.time * 9) * 1.5 : breathe * 0.4;

  // Legs
  body.roundRect(-9, -22, 7, 22, 3).fill(0x2f3e6b);
  body.roundRect(3, -22, 7, 22, 3).fill(0x2f3e6b);
  body.roundRect(-11, -3, 11, 5, 2).fill(0x3b2d24);
  body.roundRect(2, -3, 11, 5, 2).fill(0x3b2d24);

  // Torso (shirt)
  body.roundRect(-14, -54 + bob, 28, 34, 8).fill(0xf28c28);
  body.roundRect(-14, -30 + bob, 28, 4, 2).fill(0xc96d17);

  // Back arm (away from the viewer)
  body.roundRect(-12, -50 + bob, 6, 22, 3).fill(0xd98a1f);

  // Head: hair is drawn first so the face circle covers its lower half.
  body.circle(0, -68 + bob, 13.5).fill(0x3b2418);
  body.circle(0, -65 + bob, 12.5).fill(0xffd3a5);
  const blink = state.time % 3.8 < 0.12;
  if (blink) {
    body.moveTo(-6, -66 + bob).lineTo(-2, -66 + bob).stroke({ width: 1.6, color: 0x1d1d1d });
    body.moveTo(3, -66 + bob).lineTo(7, -66 + bob).stroke({ width: 1.6, color: 0x1d1d1d });
  } else {
    body.circle(-4, -66 + bob, 1.8).fill(0x1d1d1d);
    body.circle(5, -66 + bob, 1.8).fill(0x1d1d1d);
  }
  body.moveTo(-3, -58 + bob).quadraticCurveTo(0, -56 + bob, 3, -58 + bob).stroke({ width: 1.4, color: 0x7a3b2a });

  // Straw hat
  body.ellipse(0, -76 + bob, 22, 5).fill(0xe9c46a);
  body.roundRect(-11, -88 + bob, 22, 12, 4).fill(0xd4a03a);
  body.roundRect(-11, -81 + bob, 22, 3, 1).fill(0x9c3d2a);

  // Front arm + rod hand
  const hand = { x: CHARACTER_HAND.x, y: CHARACTER_HAND.y + bob };
  body.moveTo(8, -48 + bob).lineTo(hand.x, hand.y).stroke({ width: 6, color: 0xf28c28, cap: 'round' });
  body.circle(hand.x, hand.y, 3.5).fill(0xffd3a5);

  // Rod: from hand to the tip supplied by the scene (tip is in local coordinates).
  const tip = { x: state.rodTipX, y: state.rodTipY };
  const mid = { x: (hand.x + tip.x) / 2, y: Math.min(hand.y, tip.y) - 4 };
  rod.moveTo(hand.x, hand.y).quadraticCurveTo(mid.x, mid.y, tip.x, tip.y).stroke({ width: 3, color: 0x7c4a1e, cap: 'round' });
  rod.circle(tip.x, tip.y, 2).fill(0xdddddd);
}
