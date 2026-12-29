import type { Db } from '../db/database';
import { recordAudit } from './audit';

export interface GameSettings {
  maintenanceMode: boolean;
  registrationOpen: boolean;
  announcement: string;
}

export const DEFAULT_SETTINGS: GameSettings = {
  maintenanceMode: false,
  registrationOpen: true,
  announcement: '',
};

export async function getSettings(db: Db): Promise<GameSettings> {
  const rows = await db.query<{ key: string; value: unknown }>('SELECT key, value FROM game_settings');
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    maintenanceMode: map.has('maintenance_mode') ? map.get('maintenance_mode') === true : DEFAULT_SETTINGS.maintenanceMode,
    registrationOpen: map.has('registration_open') ? map.get('registration_open') === true : DEFAULT_SETTINGS.registrationOpen,
    announcement: typeof map.get('announcement') === 'string' ? (map.get('announcement') as string) : DEFAULT_SETTINGS.announcement,
  };
}

const KEY_BY_FIELD: Record<keyof GameSettings, string> = {
  maintenanceMode: 'maintenance_mode',
  registrationOpen: 'registration_open',
  announcement: 'announcement',
};

/** Memperbarui hanya field yang dikirim, lalu mencatat perubahan di audit log. */
export async function updateSettings(
  db: Db,
  patch: Partial<GameSettings>,
  actor: { id: number; username: string },
  ip: string,
): Promise<GameSettings> {
  const before = await getSettings(db);
  for (const field of Object.keys(patch) as (keyof GameSettings)[]) {
    await db.query(
      `INSERT INTO game_settings (key, value, updated_at, updated_by) VALUES ($1, $2::jsonb, now(), $3)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now(), updated_by = EXCLUDED.updated_by`,
      [KEY_BY_FIELD[field], JSON.stringify(patch[field]), actor.id],
    );
  }
  const after = await getSettings(db);
  await recordAudit(db, { actor, action: 'settings.update', target: 'game_settings', details: { before, after }, ip });
  return after;
}
