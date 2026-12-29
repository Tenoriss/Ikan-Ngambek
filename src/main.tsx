import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { AdminRoot } from './admin/AdminRoot';
import './styles.css';

/**
 * Dua pengalaman dalam satu bundle: game di "/", dashboard admin di "/admin".
 * Routing admin di sisi klien hanya mengatur tampilan; izin ditegakkan server.
 */
const isAdminRoute = window.location.pathname === '/admin' || window.location.pathname.startsWith('/admin/');

createRoot(document.getElementById('root')!).render(
  <StrictMode>{isAdminRoute ? <AdminRoot /> : <App />}</StrictMode>,
);
