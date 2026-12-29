import type { Db } from '../db/database';
import type { EventKind, PublicEvent } from '../../shared/contracts';

export interface EventRow extends PublicEvent {
  active: boolean;
  createdAt: string;
}

type RawEvent = {
  id: number;
  title: string;
  kind: EventKind;
  description: string;
  starts_at: Date;
  ends_at: Date | null;
  active: boolean;
  created_at: Date;
};

const iso = (d: Date | null) => (d ? new Date(d).toISOString() : null);

function toView(r: RawEvent): EventRow {
  return {
    id: r.id,
    title: r.title,
    kind: r.kind,
    description: r.description,
    startsAt: iso(r.starts_at) as string,
    endsAt: iso(r.ends_at),
    active: r.active,
    createdAt: iso(r.created_at) as string,
  };
}

export async function listEvents(db: Db): Promise<EventRow[]> {
  const rows = await db.query<RawEvent>('SELECT id, title, kind, description, starts_at, ends_at, active, created_at FROM events ORDER BY starts_at DESC LIMIT 100');
  return rows.map(toView);
}

/** Event yang aktif dan berada dalam rentang waktu sekarang. */
export async function activeEvents(db: Db, now = new Date()): Promise<PublicEvent[]> {
  const rows = await db.query<RawEvent>(
    `SELECT id, title, kind, description, starts_at, ends_at, active, created_at FROM events
      WHERE active AND starts_at <= $1 AND (ends_at IS NULL OR ends_at > $1) ORDER BY starts_at`,
    [now],
  );
  return rows.map((r) => {
    const v = toView(r);
    return { id: v.id, title: v.title, kind: v.kind, description: v.description, startsAt: v.startsAt, endsAt: v.endsAt };
  });
}

export async function createEvent(
  db: Db,
  input: { title: string; kind: EventKind; description: string; startsAt: Date; endsAt: Date | null },
  createdBy: number,
): Promise<EventRow> {
  const rows = await db.query<RawEvent>(
    `INSERT INTO events (title, kind, description, starts_at, ends_at, created_by) VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, title, kind, description, starts_at, ends_at, active, created_at`,
    [input.title, input.kind, input.description, input.startsAt, input.endsAt, createdBy],
  );
  return toView(rows[0]);
}

export async function setEventActive(db: Db, id: number, active: boolean): Promise<EventRow | null> {
  const rows = await db.query<RawEvent>(
    'UPDATE events SET active = $2 WHERE id = $1 RETURNING id, title, kind, description, starts_at, ends_at, active, created_at',
    [id, active],
  );
  return rows[0] ? toView(rows[0]) : null;
}
