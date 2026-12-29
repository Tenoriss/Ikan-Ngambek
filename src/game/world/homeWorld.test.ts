import { describe, expect, it } from 'vitest';
import { HOME_WORLD, cameraOffsetX, clampToWalkable, nearestInteractable, stepPlayer } from './homeWorld';

describe('home world movement', () => {
  it('moves right at walk speed', () => {
    const p = stepPlayer({ x: 500, y: 500 }, { x: 1, y: 0 }, 1);
    expect(p.x).toBeCloseTo(500 + HOME_WORLD.speed, 5);
    expect(p.y).toBe(500);
  });

  it('normalises diagonal input so it is not faster', () => {
    const straight = stepPlayer({ x: 500, y: 500 }, { x: 1, y: 0 }, 0.1);
    const diag = stepPlayer({ x: 500, y: 500 }, { x: 1, y: 1 }, 0.1);
    expect(Math.hypot(diag.x - 500, (diag.y - 500) / 0.55)).toBeCloseTo(Math.abs(straight.x - 500), 5);
  });

  it('never leaves the walkable area', () => {
    expect(clampToWalkable({ x: -500, y: 9999 })).toEqual({ x: 40, y: HOME_WORLD.maxY });
    expect(clampToWalkable({ x: 99999, y: 0 })).toEqual({ x: HOME_WORLD.width - 40, y: HOME_WORLD.minY });
  });
});

describe('interaction detection', () => {
  it('finds the house door when standing in front of it', () => {
    expect(nearestInteractable({ x: 440, y: 540 })?.id).toBe('rumah');
  });

  it('returns null when nothing is in range', () => {
    expect(nearestInteractable({ x: 800, y: 500 })).toBeNull();
  });

  it('returns the Ojek post near the sign', () => {
    expect(nearestInteractable({ x: 1590, y: 540 })?.id).toBe('ojek');
  });
});

describe('camera', () => {
  it('centres the player in the middle of the world', () => {
    const off = cameraOffsetX(1200, 800, 1);
    expect(off).toBeCloseTo(800 / 2 - 1200, 5);
  });

  it('clamps at the world edges', () => {
    expect(cameraOffsetX(0, 800, 1)).toBe(0);
    expect(cameraOffsetX(HOME_WORLD.width, 800, 1)).toBeCloseTo(800 - HOME_WORLD.width, 5);
  });

  it('centres the world when it is smaller than the view', () => {
    expect(cameraOffsetX(100, 4000, 1)).toBeCloseTo((4000 - HOME_WORLD.width) / 2, 5);
  });
});
