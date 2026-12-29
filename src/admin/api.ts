import { api } from '../api/client';
import type { EventKind, Role, TournamentStatus } from '../shared/contracts';

/** Pembungkus tipis untuk endpoint admin. Semua izin ditegakkan server. */
export const adminApi = {
  overview: () => api.get<any>('/api/admin/overview'),
  players: (q: string, page: number) => api.get<any>(`/api/admin/players?q=${encodeURIComponent(q)}&page=${page}`),
  player: (id: number) => api.get<any>(`/api/admin/players/${id}`),
  setRole: (id: number, role: Role) => api.post(`/api/admin/players/${id}/role`, { role }),
  setBanned: (id: number, banned: boolean) => api.post(`/api/admin/players/${id}/ban`, { banned }),
  fish: () => api.get<any>('/api/admin/fish'),
  setFish: (id: string, enabled: boolean) => api.post(`/api/admin/fish/${id}`, { enabled }),
  locations: () => api.get<any>('/api/admin/locations'),
  setLocation: (id: string, available: boolean) => api.post(`/api/admin/locations/${id}`, { available }),
  economy: () => api.get<any>('/api/admin/economy'),
  tournaments: () => api.get<any>('/api/admin/tournaments'),
  tournament: (id: number) => api.get<any>(`/api/admin/tournaments/${id}`),
  createTournament: (body: { name: string; locationId: string; startsAt: string; endsAt: string; status: TournamentStatus }) =>
    api.post('/api/admin/tournaments', body),
  setTournamentStatus: (id: number, status: TournamentStatus) => api.post(`/api/admin/tournaments/${id}`, { status }),
  rooms: () => api.get<any>('/api/admin/rooms'),
  events: () => api.get<any>('/api/admin/events'),
  createEvent: (body: { title: string; kind: EventKind; description: string; startsAt: string; endsAt: string | null }) => api.post('/api/admin/events', body),
  setEventActive: (id: number, active: boolean) => api.post(`/api/admin/events/${id}`, { active }),
  audit: (action: string, page: number) => api.get<any>(`/api/admin/audit?action=${encodeURIComponent(action)}&page=${page}`),
  settings: () => api.get<any>('/api/admin/settings'),
  saveSettings: (patch: Record<string, unknown>) => api.post<any>('/api/admin/settings', patch),
};
