import type { Graphics } from 'pixi.js';

export type CharacterPose = 'idle' | 'walk' | 'casting' | 'waiting' | 'reeling' | 'win';

export interface CharacterPalette {
  shirt: number;
  shirtDark: number;
  hat: number;
  hatBand: number;
  pants: number;
  hair: number;
}

export const PLAYER_PALETTE: CharacterPalette = {
  shirt: 0xf28c28,
  shirtDark: 0xc96d17,
  hat: 0xe9c46a,
  hatBand: 0x9c3d2a,
  pants: 0x2f3e6b,
  hair: 0x3b2418,
};

export interface CharacterPoseState {
  pose: CharacterPose;
  /** Seconds since the scene started, used for idle breathing and blinking. */
  time: number;
  /** Walk cycle phase in radians (only used when pose is 'walk'). */
  walkPhase?: number;
  /** Rod tip in character space. Ignored when showRod is false. */
  rodTipX: number;
  rodTipY: number;
  showRod?: boolean;
  palette?: CharacterPalette;
  /** Seated on a chair (hips at y -22). Legs are drawn bent forward instead of standing. */
  sitting?: boolean;
}

/** Character anchor points in local space (feet at 0,0). Units are px before scaling. */
export const CHARACTER_HAND = { x: 14, y: -52 };

/**
 * Draws the character as layered shapes (legs, torso, head, hat, arm, rod).
 * Layers are separate Graphics so future clothes/hats/hair can be swapped (Part 08).
 */
export function drawCharacter(body: Graphics, rod: Graphics, state: CharacterPoseState): void {
  body.clear();
  rod.clear();
  const pal = state.palette ?? PLAYER_PALETTE;
  const walking = state.pose === 'walk';
  const swing = walking ? Math.sin(state.walkPhase ?? 0) * 6 : 0;
  const breathe = Math.sin(state.time * 2.2) * 1.2;
  // Pose kemenangan: kedua lengan naik dan karakter melompat kecil.
  const win = state.pose === 'win';
  const hop = win ? -Math.abs(Math.sin(state.time * 7)) * 6 : 0;
  const bob = (state.pose === 'reeling' ? Math.sin(state.time * 9) * 1.5 : breathe * 0.4) + (walking ? Math.abs(Math.cos(state.walkPhase ?? 0)) * -1.5 : 0) + hop;

  // Back arm (swings opposite to the front leg; raised when winning)
  if (win) {
    body.moveTo(-11, -48 + bob).lineTo(-15, -94 + bob).stroke({ width: 6, color: pal.shirt, cap: 'round' });
    body.circle(-15, -94 + bob, 3.5).fill(0xffd3a5);
  } else {
    body.roundRect(-12 - swing * 0.5, -50 + bob, 6, 22, 3).fill(pal.shirtDark);
  }

  if (state.sitting) {
    // Seated: thighs run forward at hip height, shins drop to the dock.
    body.roundRect(-10, -26, 24, 8, 3).fill(pal.pants);
    body.roundRect(4, -20, 7, 18, 3).fill(pal.pants);
    body.roundRect(11, -20, 7, 18, 3).fill(pal.pants);
    body.roundRect(3, -3, 11, 5, 2).fill(0x3b2d24);
    body.roundRect(10, -3, 11, 5, 2).fill(0x3b2d24);
  } else {
    // Legs: feet move with the walk cycle
    body.roundRect(-9 + swing, -22, 7, 22, 3).fill(pal.pants);
    body.roundRect(3 - swing, -22, 7, 22, 3).fill(pal.pants);
    body.roundRect(-11 + swing, -3, 11, 5, 2).fill(0x3b2d24);
    body.roundRect(2 - swing, -3, 11, 5, 2).fill(0x3b2d24);
  }

  // Torso
  body.roundRect(-14, -54 + bob, 28, 34, 8).fill(pal.shirt);
  body.roundRect(-14, -30 + bob, 28, 4, 2).fill(pal.shirtDark);

  // Head: hair is drawn first so the face circle covers its lower half.
  body.circle(0, -68 + bob, 13.5).fill(pal.hair);
  body.circle(0, -65 + bob, 12.5).fill(0xffd3a5);
  const blink = state.time % 3.8 < 0.12;
  if (blink) {
    body.moveTo(-6, -66 + bob).lineTo(-2, -66 + bob).stroke({ width: 1.6, color: 0x1d1d1d });
    body.moveTo(3, -66 + bob).lineTo(7, -66 + bob).stroke({ width: 1.6, color: 0x1d1d1d });
  } else {
    body.circle(-4, -66 + bob, 1.8).fill(0x1d1d1d);
    body.circle(5, -66 + bob, 1.8).fill(0x1d1d1d);
  }
  if (win) {
    body.moveTo(-4, -60 + bob).quadraticCurveTo(0, -55 + bob, 4, -60 + bob).stroke({ width: 1.6, color: 0x7a3b2a });
  } else {
    body.moveTo(-3, -58 + bob).quadraticCurveTo(0, -56 + bob, 3, -58 + bob).stroke({ width: 1.4, color: 0x7a3b2a });
  }

  // Hat
  body.ellipse(0, -76 + bob, 22, 5).fill(pal.hat);
  body.roundRect(-11, -88 + bob, 22, 12, 4).fill(pal.hat);
  body.roundRect(-11, -81 + bob, 22, 3, 1).fill(pal.hatBand);

  // Front arm (holds the rod when fishing; swings when walking)
  const hand = win ? { x: 15, y: -94 + bob } : { x: CHARACTER_HAND.x - swing * 0.5, y: CHARACTER_HAND.y + bob };
  body.moveTo(8, -48 + bob).lineTo(hand.x, hand.y).stroke({ width: 6, color: pal.shirt, cap: 'round' });
  body.circle(hand.x, hand.y, 3.5).fill(0xffd3a5);

  if (state.showRod !== false && !win) {
    const tip = { x: state.rodTipX, y: state.rodTipY };
    const mid = { x: (hand.x + tip.x) / 2, y: Math.min(hand.y, tip.y) - 4 };
    rod.moveTo(hand.x, hand.y).quadraticCurveTo(mid.x, mid.y, tip.x, tip.y).stroke({ width: 3, color: 0x7c4a1e, cap: 'round' });
    rod.circle(tip.x, tip.y, 2).fill(0xdddddd);
  }
}
