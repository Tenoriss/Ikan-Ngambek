import type { Db } from '../db/database';
import { wibDayStart } from './time';

export interface EconomySnapshot {
  today: { catches: number; coinsFromSales: number; averageWeight: number };
  allTime: { catches: number; coinsFromSales: number };
  catchesByRarity: Record<string, number>;
  topSpecies: { speciesId: string; catches: number }[];
}

export async function recordCatch(
  db: Db,
  accountId: number,
  c: { speciesId: string; locationId: string; rarity: string; weight: number },
  now = new Date(),
): Promise<void> {
  await db.query(
    'INSERT INTO telemetry_catches (account_id, species_id, location_id, rarity, weight, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
    [accountId, c.speciesId, c.locationId, c.rarity, c.weight, now],
  );
}

/** Penjualan dicatat per ledger entry klien. Duplikat (ledgerRef sama) diabaikan. */
export async function recordSale(db: Db, accountId: number, ledgerRef: string, coins: number, now = new Date()): Promise<boolean> {
  const rows = await db.query<{ id: number }>(
    `INSERT INTO telemetry_sales (account_id, ledger_ref, coins, created_at) VALUES ($1, $2, $3, $4)
     ON CONFLICT (account_id, ledger_ref) DO NOTHING RETURNING id`,
    [accountId, ledgerRef, coins, now],
  );
  return rows.length > 0;
}

export async function economySnapshot(db: Db, now = new Date()): Promise<EconomySnapshot> {
  const dayStart = wibDayStart(now);
  const [todayCatch, allCatch, todaySale, allSale, byRarity, top] = await Promise.all([
    db.query<{ n: number; avg: number | null }>('SELECT count(*)::int AS n, avg(weight)::float AS avg FROM telemetry_catches WHERE created_at >= $1', [dayStart]),
    db.query<{ n: number }>('SELECT count(*)::int AS n FROM telemetry_catches'),
    db.query<{ s: number }>('SELECT coalesce(sum(coins), 0)::int AS s FROM telemetry_sales WHERE created_at >= $1', [dayStart]),
    db.query<{ s: number }>('SELECT coalesce(sum(coins), 0)::int AS s FROM telemetry_sales'),
    db.query<{ rarity: string; n: number }>('SELECT rarity, count(*)::int AS n FROM telemetry_catches GROUP BY rarity'),
    db.query<{ species_id: string; n: number }>('SELECT species_id, count(*)::int AS n FROM telemetry_catches GROUP BY species_id ORDER BY n DESC LIMIT 5'),
  ]);
  return {
    today: {
      catches: todayCatch[0]?.n ?? 0,
      coinsFromSales: todaySale[0]?.s ?? 0,
      averageWeight: Math.round((todayCatch[0]?.avg ?? 0) * 100) / 100,
    },
    allTime: { catches: allCatch[0]?.n ?? 0, coinsFromSales: allSale[0]?.s ?? 0 },
    catchesByRarity: Object.fromEntries(byRarity.map((r) => [r.rarity, r.n])),
    topSpecies: top.map((r) => ({ speciesId: r.species_id, catches: r.n })),
  };
}

export interface LeaderboardRow {
  rank: number;
  accountId: number;
  username: string;
  bestWeight: number;
  catches: number;
}

/** Papan peringkat turnamen: berat terbesar per pemain di lokasi dan rentang waktu turnamen. */
export async function tournamentLeaderboard(db: Db, locationId: string, startsAt: Date, endsAt: Date): Promise<LeaderboardRow[]> {
  const rows = await db.query<{ account_id: number; username: string; best: number; n: number }>(
    `SELECT c.account_id, a.username, max(c.weight)::float AS best, count(*)::int AS n
       FROM telemetry_catches c JOIN accounts a ON a.id = c.account_id
      WHERE c.location_id = $1 AND c.created_at BETWEEN $2 AND $3
      GROUP BY c.account_id, a.username
      ORDER BY best DESC, n DESC
      LIMIT 10`,
    [locationId, startsAt, endsAt],
  );
  return rows.map((r, i) => ({ rank: i + 1, accountId: r.account_id, username: r.username, bestWeight: r.best, catches: r.n }));
}
