import { wibDayKey } from '../../game/state/dayKey';

/** Awal hari WIB (Asia/Jakarta, UTC+7 tanpa DST) yang memuat `now`, sebagai instant UTC. */
export function wibDayStart(now: Date): Date {
  const [y, m, d] = wibDayKey(now).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) - 7 * 3600_000);
}
