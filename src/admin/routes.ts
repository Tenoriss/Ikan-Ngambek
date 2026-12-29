export interface AdminRoute {
  path: string;
  id: string;
  label: string;
  icon: string;
}

/** Sepuluh menu admin sesuai spesifikasi. */
export const ADMIN_ROUTES: AdminRoute[] = [
  { path: '/admin', id: 'overview', label: 'Overview Dashboard', icon: '◧' },
  { path: '/admin/players', id: 'players', label: 'Player Management', icon: '👥' },
  { path: '/admin/fish', id: 'fish', label: 'Fish Management', icon: '🐟' },
  { path: '/admin/locations', id: 'locations', label: 'Location Management', icon: '🗺' },
  { path: '/admin/economy', id: 'economy', label: 'Game Economy', icon: '🪙' },
  { path: '/admin/tournaments', id: 'tournaments', label: 'Tournament Management', icon: '🏆' },
  { path: '/admin/rooms', id: 'rooms', label: 'Room Monitoring', icon: '📡' },
  { path: '/admin/events', id: 'events', label: 'Event Management', icon: '🎉' },
  { path: '/admin/audit', id: 'audit', label: 'Audit Logs', icon: '📜' },
  { path: '/admin/settings', id: 'settings', label: 'System Settings', icon: '⚙' },
];

export function routeFor(pathname: string): AdminRoute {
  const clean = pathname.replace(/\/+$/, '') || '/admin';
  return ADMIN_ROUTES.find((r) => r.path === clean) ?? ADMIN_ROUTES[0];
}
