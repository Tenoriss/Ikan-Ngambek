import { useState, type FormEvent } from 'react';
import { api, ApiRequestError } from '../api/client';
import type { AccountView } from '../shared/contracts';
import { PASSWORD_MIN, USERNAME_PATTERN } from '../shared/contracts';
import { Mascot } from './Mascot';

/**
 * Masuk atau daftar akun server. Pendaftaran selalu membuat PLAYER; role diatur server, bukan form ini.
 */
export function AuthScreen({ onAuthenticated, registrationOpen = true, notice, onBack }: { onAuthenticated: (account: AccountView) => void; registrationOpen?: boolean; notice?: string | null; onBack?: () => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const name = username.trim();
    if (!USERNAME_PATTERN.test(name)) {
      setError('Nama 3–16 karakter: huruf, angka, atau garis bawah.');
      return;
    }
    if (mode === 'register' && password.length < PASSWORD_MIN) {
      setError(`Kata sandi minimal ${PASSWORD_MIN} karakter.`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = mode === 'login' ? await api.login(name, password) : await api.register(name, password);
      onAuthenticated(res.account);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Terjadi kesalahan. Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="login">
      <div className="login-card">
        <Mascot size={150} />
        <h1 className="logo">fishingKampung</h1>
        <p className="tagline">"Santai mancingnya, ngambek ikannya!"</p>
        {notice && <p className="field-error" role="status">{notice}</p>}
        <div className="auth-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>Masuk</button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={mode === 'register' ? 'on' : ''}
            onClick={() => setMode('register')}
            disabled={!registrationOpen}
            title={registrationOpen ? undefined : 'Pendaftaran sedang ditutup'}
          >
            Daftar
          </button>
        </div>
        <form onSubmit={submit} className="login-form">
          <label htmlFor="username">Nama pemancing</label>
          <input id="username" autoComplete="username" maxLength={16} value={username} placeholder="contoh: Aten_01" onChange={(e) => setUsername(e.target.value)} />
          <label htmlFor="password">Kata sandi</label>
          <input
            id="password"
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            maxLength={128}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error && <p className="field-error" role="alert">{error}</p>}
          <button type="submit" className="btn btn-primary btn-large" disabled={busy}>
            {busy ? 'Memproses…' : mode === 'login' ? 'Masuk & Mancing' : 'Buat akun'}
          </button>
        </form>
        <p className="fine-print">Akun disimpan di server. Progres game tersimpan di perangkat ini per akun.</p>
        {onBack && (
          <button type="button" className="btn btn-sm title-back" onClick={onBack}>
            ← Kembali
          </button>
        )}
      </div>
    </main>
  );
}
