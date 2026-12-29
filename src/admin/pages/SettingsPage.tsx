import { useEffect, useState } from 'react';
import { adminApi } from '../api';
import { Card, Loading, PageHeader, useAction, useLoad } from '../ui';

export function SettingsPage() {
  const { data, error, loading, reload } = useLoad(adminApi.settings);
  const act = useAction();
  const [announcement, setAnnouncement] = useState('');
  useEffect(() => {
    if (data) setAnnouncement(data.settings.announcement);
  }, [data]);
  const s = data?.settings;

  const save = (patch: Record<string, unknown>, label: string) => act(label, () => adminApi.saveSettings(patch), reload);

  return (
    <>
      <PageHeader title="System Settings" subtitle="Pengaturan operasional. Mode pemeliharaan memblokir pemain biasa; admin tetap bisa masuk." />
      <Loading error={error} loading={loading && !data} />
      {s && (
        <div className="two-col">
          <Card title="Operasional">
            <div className="setting-line">
              <div>
                <strong>Mode pemeliharaan</strong>
                <p className="admin-muted">Pemain tidak bisa masuk atau memakai API game. Admin tetap bisa.</p>
              </div>
              <button
                type="button"
                className={`btn ${s.maintenanceMode ? 'btn-primary' : 'btn-danger'}`}
                onClick={() => save({ maintenanceMode: !s.maintenanceMode }, s.maintenanceMode ? 'Matikan pemeliharaan' : 'Aktifkan pemeliharaan')}
              >
                {s.maintenanceMode ? 'Matikan' : 'Aktifkan'}
              </button>
            </div>
            <div className="setting-line">
              <div>
                <strong>Pendaftaran akun</strong>
                <p className="admin-muted">Jika ditutup, pemain baru tidak bisa membuat akun.</p>
              </div>
              <button type="button" className="btn" onClick={() => save({ registrationOpen: !s.registrationOpen }, s.registrationOpen ? 'Tutup pendaftaran' : 'Buka pendaftaran')}>
                {s.registrationOpen ? 'Tutup pendaftaran' : 'Buka pendaftaran'}
              </button>
            </div>
          </Card>
          <Card title="Pengumuman">
            <p className="admin-muted">Ditampilkan sebagai banner di game untuk semua pemain. Kosongkan untuk menghapus.</p>
            <textarea value={announcement} maxLength={200} rows={3} onChange={(e) => setAnnouncement(e.target.value)} aria-label="Pengumuman" />
            <button type="button" className="btn btn-primary" onClick={() => save({ announcement }, 'Simpan pengumuman')}>Simpan pengumuman</button>
          </Card>
        </div>
      )}
    </>
  );
}
