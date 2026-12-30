/**
 * Kontrak bersama antara frontend (game & admin) dan backend.
 * Hanya tipe dan konstanta; tidak ada logika yang bergantung pada browser atau Node.
 */

export const ROLES = ['PLAYER', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];

export interface AccountView {
  id: number;
  username: string;
  role: Role;
}

export const SESSION_COOKIE = 'ikan_sid';
export const SESSION_TTL_DAYS = 7;

export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,16}$/;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

/** Pemain dianggap aktif jika heartbeat terakhir masih dalam jendela ini. */
export const PRESENCE_TTL_MS = 60_000;
export const PRESENCE_INTERVAL_MS = 15_000;
export const ROOM_CAPACITY = 8;
export const ROOMS_PER_LOCATION = 3;

export const EVENT_KINDS = ['bonus_rarity', 'double_weight', 'info'] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export const TOURNAMENT_STATUSES = ['draft', 'active', 'closed'] as const;
export type TournamentStatus = (typeof TOURNAMENT_STATUSES)[number];

export interface PublicEvent {
  id: number;
  title: string;
  kind: EventKind;
  description: string;
  startsAt: string;
  endsAt: string | null;
}

/** Konfigurasi publik yang dibaca game: status operasional dan override konten. */
export interface PublicConfig {
  maintenance: boolean;
  registrationOpen: boolean;
  announcement: string;
  /** Override ketersediaan lokasi; lokasi tidak ada di map memakai nilai bawaan dari kode. */
  locations: Record<string, boolean>;
  /** Override status ikan; ikan tidak ada di map memakai nilai bawaan dari kode. */
  fish: Record<string, boolean>;
  events: PublicEvent[];
}

export interface GrantView {
  id: string;
  kind: 'fish';
  speciesId: string;
  weight: number;
  createdAt: string;
}

/** Pesan galat JSON yang seragam dari backend. */
export interface ApiError {
  error: string;
  message: string;
}

/** Tampilan room turnamen dari server (pemain dan admin melihat bentuk yang sama). */
export type TournamentRoomStatus = 'waiting' | 'active' | 'finished' | 'cancelled';
export interface TournamentRoomView {
  id: number;
  code: string;
  locationId: string;
  adminId: number;
  status: TournamentRoomStatus;
  durationMin: number;
  startedAt: string | null;
  endsAt: string | null;
  players: string[];
  standings: { username: string; totalWeight: number; heaviest: number }[];
  seeds: { id: number; fishId: string; spotId: number; caught: boolean }[];
  announcements: { id: number; text: string; at: string }[];
  isAdmin: boolean;
  isMember: boolean;
}
export interface TournamentClaimView {
  coins: number;
  items: { roomCode: string; place: number; coins: number }[];
}
