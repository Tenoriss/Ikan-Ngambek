import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { AdminRoot } from './admin/AdminRoot';
import '@fontsource/baloo-2/600.css';
import '@fontsource/baloo-2/700.css';
import '@fontsource/baloo-2/800.css';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/800.css';
import './styles.css';

/**
 * Dua pengalaman dalam satu bundle: game di "/", dashboard admin di "/admin".
 * Routing admin di sisi klien hanya mengatur tampilan; izin ditegakkan server.
 */
const isAdminRoute = window.location.pathname === '/admin' || window.location.pathname.startsWith('/admin/');

createRoot(document.getElementById('root')!).render(
  <StrictMode>{isAdminRoute ? <AdminRoot /> : <App />}</StrictMode>,
);
