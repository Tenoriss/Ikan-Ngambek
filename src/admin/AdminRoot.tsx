import { useEffect, useState, type FormEvent } from 'react';
import { api, ApiRequestError } from '../api/client';
import type { AccountView } from '../shared/contracts';
import { ADMIN_ROUTES } from './routes';
import { AdminShell } from './AdminShell';
import './admin.css';

type Gate = { state: 'checking' } | { state: 'anonymous' } | { state: 'denied'; account: AccountView } | { state: 'admin'; account: AccountView };

/**
 * Gerbang /admin di sisi klien hanya untuk pengalaman pengguna. Keamanan sebenarnya ada di server:
 * setiap data admin diminta dari endpoint /api/admin/* yang memeriksa role dari database.
 * Pemain biasa yang membuka /admin melihat halaman "akses ditolak" tanpa data admin apa pun.
 */
export function AdminRoot() {
  const [gate, setGate] = useState<Gate>({ state: 'checking' });

  const check = () =>
    api
      .me()
      .then((r) => setGate(r.account.role === 'ADMIN' ? { state: 'admin', account: r.account } : { state: 'denied', account: r.account }))
      .catch(() => setGate({ state: 'anonymous' }));

  useEffect(() => {
    void check();
  }, []);

  if (gate.state === 'checking') return <div className="admin-boot">Memeriksa akses…</div>;

  if (gate.state === 'anonymous') return <AdminLogin onDone={check} />;

  if (gate.state === 'denied') {
    return (
      <div className="admin-boot">
        <div className="admin-denied">
          <h1>Akses ditolak</h1>
          <p>Akun <strong>{gate.account.username}</strong> tidak memiliki akses ke dashboard admin.</p>
          <div className="row-actions">
            <a className="btn" href="/">Kembali ke game</a>
            <button type="button" className="btn btn-danger" onClick={() => api.logout().finally(() => setGate({ state: 'anonymous' }))}>Keluar</button>
          </div>
        </div>
      </div>
    );
  }

  return <AdminShell account={gate.account} onLogout={() => api.logout().finally(() => setGate({ state: 'anonymous' }))} routes={ADMIN_ROUTES} />;
}

function AdminLogin({ onDone }: { onDone: () => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.login(username.trim(), password);
      onDone();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Gagal masuk');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="admin-boot">
      <form className="admin-login" onSubmit={submit}>
        <h1>fishingKampung · Admin</h1>
        <p className="admin-muted">Masuk dengan akun yang sudah diberi role ADMIN.</p>
        <label>Nama pemancing<input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required /></label>
        <label>Kata sandi<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></label>
        {error && <p className="admin-error" role="alert">{error}</p>}
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Memproses…' : 'Masuk'}</button>
      </form>
    </div>
  );
}
