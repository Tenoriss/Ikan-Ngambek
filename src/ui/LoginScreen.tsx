import { useState, type FormEvent } from 'react';
import { validateUsername } from '../game/state/validation';
import { Mascot } from './Mascot';

/**
 * Phase 1 entry: local profile by username. PIN authentication and server accounts arrive in Phase 4.
 */
export function LoginScreen({ onStart }: { onStart: (username: string) => void }) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const result = validateUsername(name);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    onStart(result.value);
  };

  return (
    <main className="login">
      <div className="login-card">
        <Mascot size={180} />
        <h1 className="logo">IKAN NGAMBEK</h1>
        <p className="tagline">"Santai mancingnya, ngambek ikannya!"</p>
        <form onSubmit={submit} className="login-form">
          <label htmlFor="username">Nama pemancing</label>
          <input
            id="username"
            autoComplete="nickname"
            maxLength={24}
            value={name}
            placeholder="contoh: Aten_01"
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
          />
          {error && <p className="field-error" role="alert">{error}</p>}
          <button type="submit" className="btn btn-primary btn-large">Mulai Mancing</button>
        </form>
        <p className="fine-print">Data disimpan di perangkat ini. Akun server menyusul di fase berikutnya.</p>
      </div>
    </main>
  );
}
