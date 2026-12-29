import type { Db } from '../db/database';
import type { TournamentStatus } from '../../shared/contracts';
import { tournamentLeaderboard, type LeaderboardRow } from './telemetry';

export interface TournamentRow {
  id: number;
  name: string;
  locationId: string;
  startsAt: string;
  endsAt: string;
  status: TournamentStatus;
  createdAt: string;
}

export async function listTournaments(db: Db): Promise<TournamentRow[]> {
  const rows = await db.query<{ id: number; name: string; location_id: string; starts_at: Date; ends_at: Date; status: TournamentStatus; created_at: Date }>(
    'SELECT id, name, location_id, starts_at, ends_at, status, created_at FROM tournaments ORDER BY starts_at DESC LIMIT 100',
  );
  return rows.map(toView);
}

export async function getTournament(db: Db, id: number): Promise<TournamentRow | null> {
  const rows = await db.query<{ id: number; name: string; location_id: string; starts_at: Date; ends_at: Date; status: TournamentStatus; created_at: Date }>(
    'SELECT id, name, location_id, starts_at, ends_at, status, created_at FROM tournaments WHERE id = $1',
    [id],
  );
  return rows[0] ? toView(rows[0]) : null;
}

export async function leaderboardFor(db: Db, t: TournamentRow): Promise<LeaderboardRow[]> {
  return tournamentLeaderboard(db, t.locationId, new Date(t.startsAt), new Date(t.endsAt));
}

function toView(r: { id: number; name: string; location_id: string; starts_at: Date; ends_at: Date; status: TournamentStatus; created_at: Date }): TournamentRow {
  return {
    id: r.id,
    name: r.name,
    locationId: r.location_id,
    startsAt: new Date(r.starts_at).toISOString(),
    endsAt: new Date(r.ends_at).toISOString(),
    status: r.status,
    createdAt: new Date(r.created_at).toISOString(),
  };
}

export async function createTournamentRow(
  db: Db,
  input: { name: string; locationId: string; startsAt: Date; endsAt: Date; status: TournamentStatus },
  createdBy: number,
): Promise<TournamentRow> {
  const rows = await db.query<{ id: number; name: string; location_id: string; starts_at: Date; ends_at: Date; status: TournamentStatus; created_at: Date }>(
    `INSERT INTO tournaments (name, location_id, starts_at, ends_at, status, created_by) VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, name, location_id, starts_at, ends_at, status, created_at`,
    [input.name, input.locationId, input.startsAt, input.endsAt, input.status, createdBy],
  );
  return toView(rows[0]);
}

export async function setTournamentStatus(db: Db, id: number, status: TournamentStatus): Promise<void> {
  await db.query('UPDATE tournaments SET status = $2 WHERE id = $1', [id, status]);
}
