import { findTournamentFish, isTournamentFishId } from '../../shared/tournamentFish';
import { BAITS, FREE_WORM_AMOUNT, FREE_WORM_COOLDOWN_MS, RODS, STARTING_ROD_ID, STARTING_WORMS } from '../config/equipment';
import { ECONOMY } from '../config/economy';
import { FISH_SPECIES } from '../config/fish';
import { RARITIES } from '../config/rarity';
import type { CatchResult, RarityId } from '../types';

/**
 * Player state (Phase 1: local persistence).
 * All mutations are pure functions returning a new state. In Phase 2 the same
 * rules move to the Node.js backend; the client will only display results.
 */

export const STATE_VERSION = 1;

export interface CaughtFish {
  uid: string;
  speciesId: string;
  weight: number;
  value: number;
  rarity: RarityId;
  locationId: string;
  caughtAt: number;
}

export interface FishdexEntry {
  catches: number;
  bestWeight: number;
  firstCaughtAt: number;
}

export interface LedgerEntry {
  id: string;
  at: number;
  type: 'start' | 'discovery_reward' | 'record_reward' | 'fish_sale' | 'bait_purchase' | 'free_bait' | 'coin_adjust';
  amount: number;
  note: string;
}

export interface PlayerState {
  version: number;
  username: string;
  coins: number;
  stamina: number;
  staminaUpdatedAt: number;
  baits: Record<string, number>;
  lastFreeWormAt: number | null;
  rodId: string;
  rodDurability: number;
  inventory: CaughtFish[];
  fishdex: Record<string, FishdexEntry>;
  sales: { dayKey: string; coins: number };
  ledger: LedgerEntry[];
  /** Stores trip ids that already produced a reward (idempotency guard). Missing in older saves. */
  settledTrips: string[];
  /** Waktu dalam game: siang atau malam. Missing in older saves → siang. */
  clock?: TimeOfDay;
}

export type TimeOfDay = 'day' | 'night';

export function timeOfDayOf(state: PlayerState): TimeOfDay {
  return state.clock === 'night' ? 'night' : 'day';
}

export function setTimeOfDay(state: PlayerState, clock: TimeOfDay): PlayerState {
  return { ...state, clock };
}

export const LEDGER_LIMIT = 200;
export const SETTLED_LIMIT = 500;

export function createNewPlayer(username: string, now: number, dayKey: string): PlayerState {
  const state: PlayerState = {
    version: STATE_VERSION,
    username,
    coins: ECONOMY.startingCoins,
    stamina: ECONOMY.startingStamina,
    staminaUpdatedAt: now,
    baits: { worm: STARTING_WORMS },
    lastFreeWormAt: null,
    rodId: STARTING_ROD_ID,
    rodDurability: RODS[STARTING_ROD_ID].maxDurability,
    inventory: [],
    fishdex: {},
    sales: { dayKey, coins: 0 },
    ledger: [],
    settledTrips: [],
  };
  return addLedger(state, now, 'start', ECONOMY.startingCoins, 'Koin awal');
}

export function addLedger(state: PlayerState, at: number, type: LedgerEntry['type'], amount: number, note: string, id = `${type}-${at}-${state.ledger.length}`): PlayerState {
  const entry: LedgerEntry = { id, at, type, amount, note };
  const ledger = [...state.ledger, entry].slice(-LEDGER_LIMIT);
  return { ...state, ledger };
}

/** Regenerates stamina from elapsed time. Fractional values are kept; UI shows the floor. Pure. */
export function regenStamina(state: PlayerState, now: number): PlayerState {
  const elapsedSec = Math.max(0, (now - state.staminaUpdatedAt) / 1000);
  const stamina = Math.min(ECONOMY.maxStamina, state.stamina + elapsedSec * ECONOMY.staminaRegenPerSecond);
  return { ...state, stamina, staminaUpdatedAt: now };
}

/** Berjalan di rumah menguras stamina. Tidak bisa turun di bawah 0. Pure. */
export function drainWalkStamina(state: PlayerState, seconds: number, now: number): PlayerState {
  const regen = regenStamina(state, now);
  const stamina = Math.max(0, regen.stamina - Math.max(0, seconds) * ECONOMY.walkStaminaPerSecond);
  return { ...regen, stamina };
}

/** Menulis hasil tidur (stamina dan waktu) setelah pemain bangun. Pure. */
export function finishSleep(state: PlayerState, outcome: { clock: TimeOfDay; stamina: number }, now: number): PlayerState {
  const stamina = Math.min(ECONOMY.maxStamina, Math.max(0, outcome.stamina));
  return { ...state, stamina, staminaUpdatedAt: now, clock: outcome.clock };
}

export function spendStamina(state: PlayerState, cost: number, now: number): PlayerState {
  const regen = regenStamina(state, now);
  if (regen.stamina < cost) throw new Error('Stamina tidak cukup');
  return { ...regen, stamina: regen.stamina - cost };
}

export function consumeBait(state: PlayerState, baitId: string): PlayerState {
  const have = state.baits[baitId] ?? 0;
  if (have <= 0) throw new Error('Umpan habis');
  return { ...state, baits: { ...state.baits, [baitId]: have - 1 } };
}

export function refundBait(state: PlayerState, baitId: string): PlayerState {
  return { ...state, baits: { ...state.baits, [baitId]: (state.baits[baitId] ?? 0) + 1 } };
}

export function canClaimFreeWorms(state: PlayerState, now: number): boolean {
  return state.lastFreeWormAt === null || now - state.lastFreeWormAt >= FREE_WORM_COOLDOWN_MS;
}

export function claimFreeWorms(state: PlayerState, now: number): PlayerState {
  if (!canClaimFreeWorms(state, now)) throw new Error('Cacing gratis belum tersedia');
  const next = { ...state, baits: { ...state.baits, worm: (state.baits.worm ?? 0) + FREE_WORM_AMOUNT }, lastFreeWormAt: now };
  return addLedger(next, now, 'free_bait', FREE_WORM_AMOUNT, `Menggali ${FREE_WORM_AMOUNT} cacing`);
}

export function buyBait(state: PlayerState, baitId: string, quantity: number, now: number): PlayerState {
  const bait = BAITS[baitId];
  if (!bait || bait.free) throw new Error('Umpan tidak tersedia di toko');
  if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 99) throw new Error('Jumlah tidak valid');
  const cost = bait.price * quantity;
  if (state.coins < cost) throw new Error('Koin tidak cukup');
  const next = {
    ...state,
    coins: state.coins - cost,
    baits: { ...state.baits, [baitId]: (state.baits[baitId] ?? 0) + quantity },
  };
  return addLedger(next, now, 'bait_purchase', -cost, `${quantity}x ${bait.name}`);
}

export function speciesName(speciesId: string): string {
  return findTournamentFish(speciesId)?.name ?? FISH_SPECIES.find((f) => f.id === speciesId)?.name ?? speciesId;
}

export interface CatchOutcome {
  state: PlayerState;
  notices: string[];
  /** False when the bucket was full and the fish was not stored. */
  stored: boolean;
  isNewSpecies: boolean;
  isPersonalRecord: boolean;
}

/**
 * Applies a successful catch. Rejects duplicates by trip id and never exceeds the
 * fish bucket capacity (the fish is simply not added, and the player is notified).
 */
export function applyCatch(state: PlayerState, catchResult: CatchResult & { uid: string; tripId: string }, now: number): CatchOutcome {
  if (state.settledTrips.includes(catchResult.tripId)) {
    return { state, notices: ['Hasil tangkapan ini sudah diproses.'], stored: false, isNewSpecies: false, isPersonalRecord: false };
  }
  const notices: string[] = [];
  let next: PlayerState = { ...state, settledTrips: [...state.settledTrips, catchResult.tripId].slice(-SETTLED_LIMIT) };
  const prior = next.fishdex[catchResult.speciesId];
  const isNewSpecies = !prior;
  const isPersonalRecord = !!prior && catchResult.weight > prior.bestWeight;

  // Rod durability: each finished trip wears the rod down a bit.
  next = { ...next, rodDurability: Math.max(0, next.rodDurability - 1) };

  const stored = next.inventory.length < ECONOMY.inventoryCapacityFish;
  if (stored) {
    next = {
      ...next,
      inventory: [
        ...next.inventory,
        {
          uid: catchResult.uid,
          speciesId: catchResult.speciesId,
          weight: catchResult.weight,
          value: catchResult.value,
          rarity: catchResult.rarity,
          locationId: catchResult.locationId,
          caughtAt: now,
        },
      ],
    };
  } else {
    notices.push('Ember ikan penuh! Ikan tidak bisa disimpan. Jual ikan dulu.');
  }

  next = {
    ...next,
    fishdex: {
      ...next.fishdex,
      [catchResult.speciesId]: {
        catches: (prior?.catches ?? 0) + 1,
        bestWeight: Math.max(prior?.bestWeight ?? 0, catchResult.weight),
        firstCaughtAt: prior?.firstCaughtAt ?? now,
      },
    },
  };

  if (isNewSpecies) {
    const reward = RARITIES[catchResult.rarity].discoveryReward;
    next = { ...next, coins: next.coins + reward };
    next = addLedger(next, now, 'discovery_reward', reward, `Penemuan pertama: ${speciesName(catchResult.speciesId)}`, `discovery-${catchResult.speciesId}`);
    notices.push(`Spesies baru! +${reward} Coins`);
  }
  if (isPersonalRecord) {
    next = { ...next, coins: next.coins + ECONOMY.personalRecordReward };
    next = addLedger(next, now, 'record_reward', ECONOMY.personalRecordReward, `Rekor pribadi: ${speciesName(catchResult.speciesId)}`, `record-${catchResult.tripId}`);
    notices.push(`Rekor pribadi baru! +${ECONOMY.personalRecordReward} Coins`);
  }

  return { state: next, notices, stored, isNewSpecies, isPersonalRecord };
}

export interface SaleOutcome {
  state: PlayerState;
  coinsGained: number;
  valueSold: number;
  capped: boolean;
}

/**
 * Sells fish from the bucket. Coins from sales are capped per WIB day (ECONOMY.dailySellCap).
 * Fish are always removed when sold, so the cap cannot be bypassed by re-selling.
 */
export function sellFish(state: PlayerState, uids: string[], now: number, dayKey: string): SaleOutcome {
  // Ikan turnamen dilewati (tidak bisa dijual); ikan lain tetap terjual.
  const chosen = state.inventory.filter((f) => uids.includes(f.uid));
  const selected = chosen.filter((f) => !isTournamentFishId(f.speciesId));
  if (selected.length === 0) {
    throw new Error(chosen.length > 0 ? 'Ikan turnamen tidak bisa dijual' : 'Tidak ada ikan yang dipilih');
  }
  const valueSold = selected.reduce((sum, f) => sum + f.value, 0);
  const sales = state.sales.dayKey === dayKey ? state.sales : { dayKey, coins: 0 };
  const remainingCap = Math.max(0, ECONOMY.dailySellCap - sales.coins);
  const coinsGained = Math.min(valueSold, remainingCap);
  const next: PlayerState = {
    ...state,
    inventory: state.inventory.filter((f) => !selected.some((x) => x.uid === f.uid)),
    coins: state.coins + coinsGained,
    sales: { dayKey, coins: sales.coins + coinsGained },
  };
  const withLedger = coinsGained > 0 ? addLedger(next, now, 'fish_sale', coinsGained, `Menjual ${selected.length} ikan`) : next;
  return { state: withLedger, coinsGained, valueSold, capped: coinsGained < valueSold };
}

export function remainingSellAllowance(state: PlayerState, dayKey: string): number {
  const used = state.sales.dayKey === dayKey ? state.sales.coins : 0;
  return Math.max(0, ECONOMY.dailySellCap - used);
}

export function isStateValid(value: unknown): value is PlayerState {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<PlayerState>;
  return (
    v.version === STATE_VERSION &&
    typeof v.username === 'string' &&
    typeof v.coins === 'number' &&
    Array.isArray(v.inventory) &&
    typeof v.baits === 'object' &&
    v.baits !== null &&
    typeof v.rodId === 'string' &&
    Boolean(RODS[v.rodId])
  );
}
