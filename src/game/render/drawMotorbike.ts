import type { Graphics } from 'pixi.js';

/** Ojek motorbike in local units, origin at the ground contact point under the rear wheel, facing right. */
export function drawMotorbike(g: Graphics): void {
  g.clear();
  // Wheels
  g.circle(-38, -14, 15).fill(0x222222);
  g.circle(-38, -14, 6).fill(0xb0b0b0);
  g.circle(40, -14, 15).fill(0x222222);
  g.circle(40, -14, 6).fill(0xb0b0b0);
  // Frame and tank
  g.poly([-30, -30, 10, -34, 22, -22, -20, -20]).fill(0xd64545);
  g.roundRect(-6, -48, 30, 16, 6).fill(0xe05a3a);
  // Body panel & seat
  g.roundRect(-34, -46, 34, 12, 5).fill(0x3d3d3d);
  g.roundRect(-30, -54, 26, 8, 4).fill(0x1d1d1d);
  // Handlebar and headlight
  g.moveTo(26, -54).lineTo(30, -66).stroke({ width: 4, color: 0x2b2b2b, cap: 'round' });
  g.moveTo(22, -66).lineTo(38, -66).stroke({ width: 4, color: 0x2b2b2b, cap: 'round' });
  g.circle(40, -62, 4).fill(0xfff1a8);
  // Exhaust
  g.roundRect(-52, -22, 18, 6, 3).fill(0x8a8a8a);
  // Fork
  g.moveTo(40, -14).lineTo(26, -40).stroke({ width: 4, color: 0x444444 });
}
