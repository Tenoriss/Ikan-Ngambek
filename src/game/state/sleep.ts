/**
 * Tidur di kasur rumah. Logika murni: stamina naik bertahap selama tidur, pemain bisa bangun kapan saja.
 * Hasil akhir (stamina dan waktu) baru ditulis ke state setelah pemain bangun.
 */
import { ECONOMY } from '../config/economy';
import type { TimeOfDay } from './playerState';

export interface SleepOption {
  id: 'morning' | 'nap';
  label: string;
  description: string;
  /** Waktu yang tercapai jika pemain tidur sampai selesai. */
  target: TimeOfDay;
  /** Lama tidur dalam detik (waktu nyata). */
  durationSec: number;
}

export const SLEEP_OPTIONS: readonly SleepOption[] = [
  {
    id: 'morning',
    label: 'Tidur sampai pagi',
    description: 'Tidur sepanjang malam. Stamina pulih bertahap dan hari berganti pagi.',
    target: 'day',
    durationSec: 14,
  },
  {
    id: 'nap',
    label: 'Tidur sebentar sampai malam',
    description: 'Tidur singkat di siang hari. Stamina pulih sebagian dan bangun saat malam.',
    target: 'night',
    durationSec: 6,
  },
];

/** Stamina yang pulih per detik tidur (0 → penuh sekitar 14 detik). */
export const SLEEP_STAMINA_PER_SECOND = 7;

/** Opsi yang tersedia pada waktu tertentu. Malam: sudah malam, jadi hanya bisa tidur sampai pagi. */
export function sleepOptionsFor(clock: TimeOfDay): SleepOption[] {
  return clock === 'night' ? SLEEP_OPTIONS.filter((o) => o.target === 'day') : [...SLEEP_OPTIONS];
}

/** Stamina di tengah tidur. Tidak pernah melewati maksimum. */
export function sleepStaminaAt(startStamina: number, elapsedSec: number): number {
  const e = Math.max(0, elapsedSec);
  return Math.min(ECONOMY.maxStamina, startStamina + e * SLEEP_STAMINA_PER_SECOND);
}

export interface SleepOutcome {
  clock: TimeOfDay;
  stamina: number;
  /** true jika tidur sampai selesai (waktu berganti ke target). */
  completed: boolean;
}

/**
 * Hasil bangun. Jika bangun sebelum selesai, waktu tidak berganti (bangun di waktu yang sama).
 * Stamina tetap sesuai tingkat pemulihan saat itu.
 */
export function sleepOutcome(clockBefore: TimeOfDay, option: SleepOption, startStamina: number, elapsedSec: number): SleepOutcome {
  const completed = elapsedSec >= option.durationSec;
  const counted = Math.min(Math.max(0, elapsedSec), option.durationSec);
  return {
    clock: completed ? option.target : clockBefore,
    stamina: sleepStaminaAt(startStamina, counted),
    completed,
  };
}
