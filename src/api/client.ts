import type { AccountView, GrantView, PublicConfig, TournamentClaimView, TournamentRoomView } from '../shared/contracts';

/**
 * Klien API tipis. Semua URL relatif: di dev diproksi Vite ke backend, di produksi satu origin.
 * Autentikasi memakai cookie httpOnly; klien tidak pernah menyimpan token atau role.
 */
export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiRequestError(0, 'network', 'Tidak bisa terhubung ke server');
  }
  const data = (await res.json().catch(() => null)) as { error?: string; message?: string } | null;
  if (!res.ok) throw new ApiRequestError(res.status, data?.error ?? 'error', data?.message ?? `Permintaan gagal (${res.status})`);
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),

  // Autentikasi & konfigurasi publik
  register: (username: string, password: string) => request<{ account: AccountView }>('POST', '/api/auth/register', { username, password }),
  login: (username: string, password: string) => request<{ account: AccountView }>('POST', '/api/auth/login', { username, password }),
  logout: () => request<{ ok: true }>('POST', '/api/auth/logout', {}),
  me: () => request<{ account: AccountView; maintenance: boolean }>('GET', '/api/auth/me'),
  publicConfig: () => request<PublicConfig>('GET', '/api/public/config'),
  changePin: (currentPin: string, newPin: string) => request<{ ok: true }>('POST', '/api/auth/pin', { currentPin, newPin }),

  // Pemain
  heartbeat: (scene: 'home' | 'fishing', locationId?: string) =>
    request<{ scene: string; locationId: string | null; roomId: string | null }>('POST', '/api/presence', scene === 'fishing' ? { scene, locationId } : { scene }),
  reportCatch: (c: { speciesId: string; locationId: string; rarity: string; weight: number }) => request<{ ok: true }>('POST', '/api/telemetry/catch', c),
  reportSale: (ledgerRef: string, coins: number) => request<{ recorded: boolean }>('POST', '/api/telemetry/sale', { ledgerRef, coins }),
  pendingGrants: () => request<{ grants: GrantView[] }>('GET', '/api/me/grants'),
  claimGrant: (id: string) => request<{ grant: GrantView }>('POST', `/api/me/grants/${encodeURIComponent(id)}/claim`, {}),

  // Turnamen (server sebagai sumber kebenaran)
  createTournamentRoom: (locationId: string, durationMin: number) => request<{ room: TournamentRoomView }>('POST', '/api/admin/tournament-rooms', { locationId, durationMin }),
  startTournamentRoom: (id: number) => request<{ room: TournamentRoomView }>('POST', `/api/admin/tournament-rooms/${id}/start`, {}),
  cancelTournamentRoom: (id: number) => request<{ room: TournamentRoomView }>('POST', `/api/admin/tournament-rooms/${id}/cancel`, {}),
  seedTournamentFish: (id: number, fishId: string, spotId: number) => request<{ seeds: TournamentRoomView['seeds'] }>('POST', `/api/admin/tournament-rooms/${id}/seeds`, { fishId, spotId }),
  joinTournamentRoom: (code: string) => request<{ room: TournamentRoomView }>('POST', '/api/tournament-rooms/join', { code }),
  leaveTournamentRoom: (id: number) => request<{ ok: true }>('POST', `/api/tournament-rooms/${id}/leave`, {}),
  claimTournamentSeed: (id: number, fishId: string) => request<{ claimed: boolean }>('POST', `/api/tournament-rooms/${id}/seeds/claim`, { fishId }),
  getTournamentRoom: (id: number) => request<{ room: TournamentRoomView }>('GET', `/api/tournament-rooms/${id}`),
  claimTournamentRewards: () => request<TournamentClaimView>('POST', '/api/me/tournament-rewards/claim', {}),

  // DEV (hanya ADMIN; server memvalidasi)
  devTeleport: (locationId: string) => request<{ locationId: string; name: string }>('POST', '/api/dev/teleport', { locationId }),
  devRoomHop: (roomId: string) => request<{ roomId: string }>('POST', '/api/dev/room-hop', { roomId }),
  devSpawn: (speciesId: string, weight: number) => request<{ grant: GrantView }>('POST', '/api/dev/spawn', { speciesId, weight }),
  devMonitor: () => request<DevMonitorView>('GET', '/api/dev/monitor'),
};

export interface DevMonitorView {
  serverTime: string;
  you: { id: number; username: string; role: string };
  settings: { maintenanceMode: boolean; registrationOpen: boolean; announcement: string };
  players: { accountId: number; username: string; role: string; scene: 'home' | 'fishing'; locationId: string | null; roomId: string | null; lastSeen: string }[];
  tournaments: { tournamentId: number; name: string; locationId: string; leaderboard: { rank: number; username: string; bestWeight: number; catches: number }[] }[];
  debug: { nodeVersion: string; databaseEngine: string; presenceTtlSec: number; uptimeSec: number };
}
