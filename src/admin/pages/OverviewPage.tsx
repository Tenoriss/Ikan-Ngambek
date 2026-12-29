import { adminApi } from '../api';
import { Badge, Card, Loading, PageHeader, Stat, Table, fmtDate, useLoad } from '../ui';

export function OverviewPage() {
  const { data, error, loading, reload } = useLoad(adminApi.overview);
  return (
    <>
      <PageHeader title="Overview Dashboard" subtitle="Ringkasan operasional langsung dari server. Diperbarui saat dibuka atau di-refresh." actions={<button type="button" className="btn" onClick={reload}>Refresh</button>} />
      <Loading error={error} loading={loading && !data} />
      {data && (
        <>
          <div className="stat-grid">
            <Stat label="Akun terdaftar" value={data.accounts.accounts} hint={`${data.accounts.admins} admin · ${data.accounts.banned} diblokir`} />
            <Stat label="Pemain aktif" value={data.activePlayers} hint="Heartbeat 60 detik terakhir" />
            <Stat label="Sedang memancing" value={data.playingNow} />
            <Stat label="Tangkapan hari ini" value={data.catchesToday} hint="Reset 00:00 WIB" />
            <Stat label="Koin dari penjualan" value={data.coinsFromSalesToday} hint="Hari ini (WIB)" />
            <Stat label="Turnamen aktif" value={data.activeTournaments} />
            <Stat label="Event berjalan" value={data.activeEvents} />
            <Stat label="Grant tertunda" value={data.pendingGrants} hint="Spawn yang belum diambil klien" />
          </div>
          <div className="two-col">
            <Card title="Status server">
              <ul className="kv">
                <li><span>Mode pemeliharaan</span><Badge tone={data.settings.maintenanceMode ? 'danger' : 'ok'}>{data.settings.maintenanceMode ? 'AKTIF' : 'Nonaktif'}</Badge></li>
                <li><span>Pendaftaran</span><Badge tone={data.settings.registrationOpen ? 'ok' : 'warn'}>{data.settings.registrationOpen ? 'Dibuka' : 'Ditutup'}</Badge></li>
                <li><span>Pengumuman</span><span>{data.settings.announcement || '—'}</span></li>
              </ul>
            </Card>
            <Card title="Aktivitas audit terbaru">
              {data.recentAudit.length === 0 ? (
                <p className="admin-muted">Belum ada aktivitas tercatat.</p>
              ) : (
                <Table head={['Waktu', 'Aktor', 'Aksi']}>
                  {data.recentAudit.map((r: any) => (
                    <tr key={r.id}>
                      <td>{fmtDate(r.created_at)}</td>
                      <td>{r.actor_username ?? 'sistem'}</td>
                      <td><code>{r.action}</code></td>
                    </tr>
                  ))}
                </Table>
              )}
            </Card>
          </div>
        </>
      )}
    </>
  );
}
