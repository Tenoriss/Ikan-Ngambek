/**
 * Home hub world (side-on 2.5D). Pure logic: movement, bounds, interaction detection, camera.
 * World units are abstract; the renderer maps them to pixels.
 */

export const HOME_WORLD = {
  width: 2400,
  /** Walkable depth band for the feet (y). */
  minY: 470,
  maxY: 560,
  /** Walk speed in world units per second. */
  speed: 190,
  /** Where the player appears when the game opens: in front of the house. */
  spawnDoor: { x: 520, y: 545, facing: 1 as const },
  /** Where the player is dropped after returning from fishing: beside the Ojek Pancing post. */
  spawnOjek: { x: 1560, y: 545, facing: 1 as const },
} as const;

export type InteractableId = 'rumah' | 'toko' | 'ojek';

export interface Interactable {
  id: InteractableId;
  label: string;
  x: number;
  y: number;
  radius: number;
}

export const HOME_INTERACTABLES: readonly Interactable[] = [
  { id: 'rumah', label: 'Rumah', x: 430, y: 530, radius: 120 },
  { id: 'toko', label: 'Toko Pancing', x: 1000, y: 530, radius: 120 },
  { id: 'ojek', label: 'Ojek Pancing', x: 1600, y: 530, radius: 130 },
];

export interface Vec2 {
  x: number;
  y: number;
}

/** Keeps the player inside the walkable rectangle. */
export function clampToWalkable(p: Vec2): Vec2 {
  return {
    x: Math.min(HOME_WORLD.width - 40, Math.max(40, p.x)),
    y: Math.min(HOME_WORLD.maxY, Math.max(HOME_WORLD.minY, p.y)),
  };
}

/**
 * Moves the player by an input axis (each component in [-1, 1]).
 * Diagonal input is normalised so it is not faster than straight input.
 */
export function stepPlayer(p: Vec2, axis: Vec2, dt: number): Vec2 {
  let ax = Math.max(-1, Math.min(1, axis.x));
  let ay = Math.max(-1, Math.min(1, axis.y));
  const len = Math.hypot(ax, ay);
  if (len > 1) {
    ax /= len;
    ay /= len;
  }
  // Vertical movement is slower: the world is seen from the side.
  return clampToWalkable({ x: p.x + ax * HOME_WORLD.speed * dt, y: p.y + ay * HOME_WORLD.speed * 0.55 * dt });
}

/** Returns the closest interactable whose radius contains the player, or null. */
export function nearestInteractable(p: Vec2, list: readonly Interactable[] = HOME_INTERACTABLES): Interactable | null {
  let best: Interactable | null = null;
  let bestDist = Infinity;
  for (const it of list) {
    const d = Math.hypot(p.x - it.x, (p.y - it.y) * 1.6);
    if (d <= it.radius && d < bestDist) {
      best = it;
      bestDist = d;
    }
  }
  return best;
}

/**
 * Camera: keeps the player centred when possible, and never shows outside the world.
 * Returns the world-container x offset in screen pixels.
 */
export function cameraOffsetX(playerX: number, viewWidthPx: number, scale: number): number {
  const worldPx = HOME_WORLD.width * scale;
  const centred = viewWidthPx / 2 - playerX * scale;
  if (worldPx <= viewWidthPx) return (viewWidthPx - worldPx) / 2;
  return Math.min(0, Math.max(viewWidthPx - worldPx, centred));
}
