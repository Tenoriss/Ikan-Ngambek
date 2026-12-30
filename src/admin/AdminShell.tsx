import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { AccountView } from '../shared/contracts';
import { NotifyContext } from './ui';
import { routeFor, type AdminRoute } from './routes';
import { OverviewPage } from './pages/OverviewPage';
import { PlayersPage } from './pages/PlayersPage';
import { FishPage } from './pages/FishPage';
import { LocationsPage } from './pages/LocationsPage';
import { EconomyPage } from './pages/EconomyPage';
import { TournamentsPage } from './pages/TournamentsPage';
import { RoomsPage } from './pages/RoomsPage';
import { EventsPage } from './pages/EventsPage';
import { AuditPage } from './pages/AuditPage';
import { SettingsPage } from './pages/SettingsPage';

const PAGES: Record<string, () => ReactNode> = {
  overview: () => <OverviewPage />,
  players: () => <PlayersPage />,
  fish: () => <FishPage />,
  locations: () => <LocationsPage />,
  economy: () => <EconomyPage />,
  tournaments: () => <TournamentsPage />,
  rooms: () => <RoomsPage />,
  events: () => <EventsPage />,
  audit: () => <AuditPage />,
  settings: () => <SettingsPage />,
};

interface Toast {
  id: number;
  text: string;
  kind: 'ok' | 'error';
}

export function AdminShell({ account, onLogout, routes }: { account: AccountView; onLogout: () => void; routes: AdminRoute[] }) {
  const [pathname, setPathname] = useState(window.location.pathname);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const current = routeFor(pathname);

  useEffect(() => {
    const onPop = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const go = (path: string) => {
    if (path !== window.location.pathname) window.history.pushState({}, '', path);
    setPathname(path);
    window.scrollTo({ top: 0 });
  };

  const notify = useCallback((text: string, kind: 'ok' | 'error' = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);

  return (
    <NotifyContext.Provider value={{ notify }}>
      <div className="admin">
        <aside className="admin-side" aria-label="Menu admin">
          <div className="brand">
            <span className="brand-mark">🐟</span>
            <div>
              <strong>fishingKampung</strong>
              <span>Admin Console</span>
            </div>
          </div>
          <nav>
            {routes.map((r) => (
              <a
                key={r.path}
                href={r.path}
                className={r.id === current.id ? 'on' : ''}
                aria-current={r.id === current.id ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  go(r.path);
                }}
              >
                <span className="nav-ico" aria-hidden="true">{r.icon}</span>
                {r.label}
              </a>
            ))}
          </nav>
          <div className="side-foot">
            <a href="/" className="side-link">← Kembali ke game</a>
          </div>
        </aside>
        <div className="admin-main">
          <header className="admin-top">
            <div className="crumb">Admin / <strong>{current.label}</strong></div>
            <div className="who">
              <span className="avatar">{account.username.slice(0, 1).toUpperCase()}</span>
              <div>
                <strong>{account.username}</strong>
                <span className="role-pill">ADMIN</span>
              </div>
              <button type="button" className="btn btn-sm" onClick={onLogout}>Keluar</button>
            </div>
          </header>
          <main className="admin-content" key={current.id}>
            {PAGES[current.id]?.()}
          </main>
        </div>
        <div className="toast-stack" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`admin-toast ${t.kind}`}>{t.text}</div>
          ))}
        </div>
      </div>
    </NotifyContext.Provider>
  );
}
