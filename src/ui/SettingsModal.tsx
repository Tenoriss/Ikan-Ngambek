import { useState } from 'react';
import { Modal } from './Modal';
import { useAudio } from './audioContext';

export function SettingsModal({
  username,
  onReset,
  onLogout,
  onClose,
}: {
  username: string;
  onReset: () => void;
  onLogout: () => void;
  onClose: () => void;
}) {
  const audio = useAudio();
  const [settings, setSettings] = useState(() => audio.getSettings());
  const [confirmReset, setConfirmReset] = useState(false);
  const update = (patch: Partial<typeof settings>) => {
    audio.setSettings(patch);
    setSettings({ ...settings, ...patch });
  };
  return (
    <Modal title="Pengaturan" onClose={onClose}>
      <section className="settings">
        <label className="setting-row">
          <span>Suara</span>
          <input type="checkbox" checked={!settings.muted} onChange={(e) => update({ muted: !e.target.checked })} />
        </label>
        <label className="setting-row">
          <span>Volume efek ({Math.round(settings.sfxVolume * 100)}%)</span>
          <input type="range" min={0} max={1} step={0.05} value={settings.sfxVolume} onChange={(e) => update({ sfxVolume: Number(e.target.value) })} />
        </label>
        <label className="setting-row">
          <span>Volume musik ({Math.round(settings.musicVolume * 100)}%)</span>
          <input type="range" min={0} max={1} step={0.05} value={settings.musicVolume} onChange={(e) => update({ musicVolume: Number(e.target.value) })} />
        </label>
      </section>
      <section className="account-zone">
        <h3>Akun</h3>
        <p className="muted">Masuk sebagai <strong>{username}</strong>.</p>
        <button type="button" className="btn" onClick={onLogout}>Keluar dari akun</button>
      </section>
      <section className="danger-zone">
        <h3>Data lokal</h3>
        <p className="muted">Menghapus progres akun ini di perangkat ini secara permanen (koin, ikan, Fishdex).</p>
        {confirmReset ? (
          <div className="row-gap">
            <button type="button" className="btn btn-danger" onClick={onReset}>Ya, hapus progres</button>
            <button type="button" className="btn" onClick={() => setConfirmReset(false)}>Batal</button>
          </div>
        ) : (
          <button type="button" className="btn btn-danger" onClick={() => setConfirmReset(true)}>Hapus progres</button>
        )}
      </section>
    </Modal>
  );
}
