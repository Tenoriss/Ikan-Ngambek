import { FISH_SPECIES } from '../../game/config/fish';
import { LOCATIONS, LOCATION_ORDER } from '../../game/config/locations';
import type { FishSpecies, LocationConfig, LocationId } from '../../game/types';
import type { Db } from '../db/database';
import { recordAudit } from './audit';
import { ConflictError } from '../http/errors';

/** Lokasi awal tidak boleh dinonaktifkan; kalau tidak pemain bisa terkunci tanpa tujuan. */
export const PROTECTED_LOCATION: LocationId = 'empang';

export interface Overrides {
  locations: Record<string, boolean>;
  fish: Record<string, boolean>;
}

export async function loadOverrides(db: Db): Promise<Overrides> {
  const [locs, fish] = await Promise.all([
    db.query<{ location_id: string; available: boolean }>('SELECT location_id, available FROM location_overrides'),
    db.query<{ species_id: string; enabled: boolean }>('SELECT species_id, enabled FROM fish_overrides'),
  ]);
  return {
    locations: Object.fromEntries(locs.map((r) => [r.location_id, r.available])),
    fish: Object.fromEntries(fish.map((r) => [r.species_id, r.enabled])),
  };
}

export function effectiveLocationAvailable(overrides: Overrides, id: LocationId): boolean {
  return overrides.locations[id] ?? LOCATIONS[id].available;
}

export function effectiveFishEnabled(overrides: Overrides, speciesId: string): boolean {
  return overrides.fish[speciesId] ?? true;
}

export function findSpecies(speciesId: string): FishSpecies | undefined {
  return FISH_SPECIES.find((f) => f.id === speciesId);
}

export function findLocation(id: string): LocationConfig | undefined {
  return (LOCATION_ORDER as string[]).includes(id) ? LOCATIONS[id as LocationId] : undefined;
}

export async function setLocationAvailable(db: Db, id: string, available: boolean, actor: { id: number; username: string }, ip: string): Promise<void> {
  const before = await loadOverrides(db);
  await db.query(
    `INSERT INTO location_overrides (location_id, available, updated_at, updated_by) VALUES ($1, $2, now(), $3)
     ON CONFLICT (location_id) DO UPDATE SET available = EXCLUDED.available, updated_at = now(), updated_by = EXCLUDED.updated_by`,
    [id, available, actor.id],
  );
  await recordAudit(db, {
    actor,
    action: 'location.set_available',
    target: id,
    details: { from: before.locations[id] ?? LOCATIONS[id as LocationId].available, to: available },
    ip,
  });
}

export async function setFishEnabled(db: Db, speciesId: string, enabled: boolean, actor: { id: number; username: string }, ip: string): Promise<void> {
  const before = await loadOverrides(db);
  if (!enabled) {
    // Jangan sampai satu lokasi kehabisan ikan: memancing di sana akan macet.
    const species = findSpecies(speciesId);
    if (species) {
      for (const locationId of species.locations) {
        const others = FISH_SPECIES.filter((f) => f.id !== speciesId && f.locations.includes(locationId) && effectiveFishEnabled(before, f.id));
        if (others.length === 0) throw new ConflictError(`Ikan terakhir yang aktif di ${LOCATIONS[locationId].name} tidak bisa dinonaktifkan`);
      }
    }
  }
  await db.query(
    `INSERT INTO fish_overrides (species_id, enabled, updated_at, updated_by) VALUES ($1, $2, now(), $3)
     ON CONFLICT (species_id) DO UPDATE SET enabled = EXCLUDED.enabled, updated_at = now(), updated_by = EXCLUDED.updated_by`,
    [speciesId, enabled, actor.id],
  );
  await recordAudit(db, {
    actor,
    action: 'fish.set_enabled',
    target: speciesId,
    details: { from: before.fish[speciesId] ?? true, to: enabled },
    ip,
  });
}
