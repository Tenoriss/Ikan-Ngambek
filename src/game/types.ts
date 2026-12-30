// Shared domain types for fishingKampung. Pure data, no rendering or I/O.

export type RarityId = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythical';

export interface RarityConfig {
  id: RarityId;
  label: string;
  /** Relative spawn weight used when rolling a species. Editable via config/Developer Panel later. */
  spawnWeight: number;
  /** Visual accent colour for UI and catch effects (hex number). */
  color: number;
  /** Multiplier applied to fish value. */
  valueMultiplier: number;
  /** Coins granted the first time a species of this rarity is discovered (once per account). */
  discoveryReward: number;
}

export type LocationId = 'empang' | 'danau_tenang' | 'sungai_deras' | 'rawa' | 'waduk_dalam' | 'laut';

export interface FishSpecies {
  id: string;
  name: string;
  description: string;
  rarity: RarityId;
  locations: LocationId[];
  minWeight: number; // kg
  maxWeight: number; // kg
  /** Coins per kg before rarity/location multipliers. */
  pricePerKg: number;
  /** 0–100. Higher = stronger pull while reeling. */
  resistance: number;
  /** 1 (easy) – 5 (hard). Scales reel progress speed and escape chance. */
  difficulty: number;
  /** Relative weight inside its rarity tier for this location. */
  spawnWeight: number;
  /** Bait ids this species prefers; matching bait boosts the chance to attract it. */
  preferredBaits: string[];
  /** Body colour used for the procedural sprite. */
  bodyColor: number;
  finColor: number;
  /** Special attributes shown in the Fishdex. */
  traits: string[];
}

export interface LocationFacility {
  name: string;
  available: boolean;
}

export interface LocationConfig {
  id: LocationId;
  name: string;
  tagline: string;
  /** Longer description shown in the Ojek Pancing menu. */
  description: string;
  /** Environment traits, e.g. "Air tenang". */
  characteristics: string[];
  /** 1 (mudah) – 5 (sulit). Shown as stars. */
  difficulty: number;
  facilities: LocationFacility[];
  /** Multiplier applied to fish value sold at this location. */
  priceMultiplier: number;
  /** Min/max seconds a bobber waits before a bite (before bait modifiers). */
  biteWaitMin: number;
  biteWaitMax: number;
  /** Stamina cost per cast. */
  staminaCost: number;
  /** Whether this location is implemented in the current build. */
  available: boolean;
}

export interface RodConfig {
  id: string;
  name: string;
  tier: number;
  /** Casting distance factor 0.5–1.5. */
  castDistance: number;
  /** Max tension before line snaps (0–100). Higher = more forgiving. */
  tensionTolerance: number;
  /** Reel power while holding reel. */
  reelPower: number;
  /** Max durability. */
  maxDurability: number;
  price: number;
}

export interface BaitConfig {
  id: string;
  name: string;
  price: number;
  /** Multiplier on bite chance (1 = normal). */
  effectiveness: number;
  /** Uses before the bait is consumed completely. */
  usesPerUnit: number;
  /** Free baits can be obtained via in-game mechanics. */
  free: boolean;
}

export type FishingPhase =
  | 'idle'
  | 'casting'
  | 'waiting'
  | 'bite'
  | 'reeling'
  | 'caught'
  | 'escaped'
  | 'line_broken';

export interface CatchResult {
  speciesId: string;
  weight: number;
  value: number;
  rarity: RarityId;
  locationId: LocationId;
  isNewSpecies: boolean;
  isPersonalRecord: boolean;
}
