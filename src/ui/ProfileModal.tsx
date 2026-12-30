import { useState } from 'react';
import { FISH_SPECIES } from '../game/config/fish';
import { api, ApiRequestError } from '../api/client';
import type { PlayerState } from '../game/state/playerState';
import { Modal } from './Modal';

/**
 * Profil pemain. Semua data berasal dari state lokal yang sudah ada (nama, koin, Fishdex).
 * Turnamen belum punya data (server turnamen belum terhubung), jadi angkanya 0 dan diberi tanda.
 * Ganti PIN: wajib PIN lama, PIN baru 4–6 angka, diverifikasi server.
 */
export function ProfileModal({
  state,
  onClose,
  onOpenCharacter,
  onOpenSettings,
  onLogout,
}: {
  state: PlayerState;
  onClose: () => void;
  onOpenCharacter: () => void;
  onOpenSettings: () => void;
  onLogout: () => void;
}) {
  const [pinOpen, setPinOpen] = useState(false);
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [pinMsg, setPinMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pinBusy, setPinBusy] = useState(false);

  async function submitPin(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{4,6}$/.test(newPin)) return setPinMsg({ ok: false, text: 'PIN baru harus 4–6 angka' });
    setPinBusy(true);
    setPinMsg(null);
    try {
      await api.changePin(oldPin, newPin);
      setPinMsg({ ok: true, text: 'PIN berhasil diganti. Sesi di perangkat lain sudah dikeluarkan.' });
      setOldPin('');
      setNewPin('');
      setPinOpen(false);
    } catch (err) {
      setPinMsg({ ok: false, text: err instanceof ApiRequestError ? err.message : 'Gagal mengganti PIN' });
    } finally {
      setPinBusy(false);
    }
  }

  const entries = Object.entries(state.fishdex);
  const discovered = entries.length;
  const totalSpecies = FISH_SPECIES.length;
  const totalCatches = entries.reduce((sum, [, e]) => sum + e.catches, 0);

  let record: { name: string; weight: number } | null = null;
  for (const [speciesId, e] of entries) {
    if (!record || e.bestWeight > record.weight) {
      const name = FISH_SPECIES.find((f) => f.id === speciesId)?.name ?? speciesId;
      record = { name, weight: e.bestWeight };
    }
  }

  return (
    <Modal title="Profil" onClose={onClose}>
      <section className="profile-head">
        <div className="profile-avatar" aria-hidden="true">🧑</div>
        <div>
          <h3 className="profile-name">{state.username}</h3>
          <p className="muted">Pemancing kampung</p>
        </div>
        <button type="button" className="btn btn-small" onClick={onOpenCharacter}>Dandani karakter</button>
      </section>

      <div className="stat-grid profile-stats">
        <div className="stat"><span className="muted">Saldo Coin Fish</span><strong>{state.coins}</strong></div>
        <div className="stat"><span className="muted">Koleksi ikan</span><strong>{discovered} / {totalSpecies}</strong></div>
        <div className="stat"><span className="muted">Total tangkapan</span><strong>{totalCatches}</strong></div>
        <div className="stat">
          <span className="muted">Ikan terberat</span>
          <strong>{record ? `${record.name} · ${record.weight.toFixed(1)} kg` : 'Belum ada'}</strong>
        </div>
        <div className="stat"><span className="muted">Turnamen diikuti</span><strong>0</strong><small className="muted">belum terhubung</small></div>
        <div className="stat"><span className="muted">Juara</span><strong>0</strong><small className="muted">belum terhubung</small></div>
      </div>

      <h3>Akun</h3>
      <div className="profile-actions">
        <button type="button" className="btn" onClick={() => { setPinOpen((v) => !v); setPinMsg(null); }}>Ganti PIN</button>
        <button type="button" className="btn" onClick={onOpenSettings}>Musik dan efek</button>
        <button type="button" className="btn btn-danger" onClick={onLogout}>Keluar akun</button>
      </div>
      {pinOpen && (
        <form className="pin-form" onSubmit={submitPin}>
          <label>PIN lama
            <input className="input" type="password" inputMode="numeric" autoComplete="current-password" maxLength={6} value={oldPin} onChange={(e) => setOldPin(e.target.value.replace(/\D/g, ''))} required />
          </label>
          <label>PIN baru (4–6 angka)
            <input className="input" type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))} required />
          </label>
          <button type="submit" className="btn btn-primary" disabled={pinBusy}>{pinBusy ? 'Menyimpan…' : 'Simpan PIN'}</button>
        </form>
      )}
      {pinMsg && <p className={pinMsg.ok ? 'fine-print' : 'fine-print error-text'} role="status">{pinMsg.text}</p>}
      <p className="fine-print">Ulangi tutorial belum tersedia karena tutorial belum dibuat di game ini.</p>
    </Modal>
  );
}
