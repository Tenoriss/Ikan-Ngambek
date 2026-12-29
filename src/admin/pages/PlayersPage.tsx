import { useState } from 'react';
import { adminApi } from '../api';
import { Badge, Card, Empty, Loading, PageHeader, Pager, Table, fmtDate, useAction, useLoad } from '../ui';

export function PlayersPage() {
  const [q, setQ] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<number | null>(null);
  const { data, error, loading, reload } = useLoad(() => adminApi.players(submitted, page));
  const act = useAction();

  return (
    <>
      <PageHeader title="Player Management" subtitle="Cari akun, lihat aktivitas, ubah role, atau blokir akun. Setiap perubahan dicatat di audit log." />
      <Card>
        <form className="toolbar" onSubmit={(e) => { e.preventDefault(); setPage(1); setSubmitted(q.trim()); }}>
          <input placeholder="Cari nama pemancing…" value={q} onChange={(e) => setQ(e.target.value)} maxLength={40} aria-label="Cari pemain" />
          <button type="submit" className="btn btn-primary">Cari</button>
        </form>
        <Loading error={error} loading={loading && !data} />
        {data && data.rows.length === 0 && <Empty>Tidak ada akun yang cocok.</Empty>}
        {data && data.rows.length > 0 && (
          <>
            <Table head={['Nama', 'Role', 'Status', 'Tangkapan', 'Aktif', 'Daftar', 'Login terakhir', '']}>
              {data.rows.map((r: any) => (
                <tr key={r.id}>
                  <td><strong>{r.username}</strong></td>
                  <td><Badge tone={r.role === 'ADMIN' ? 'info' : 'neutral'}>{r.role}</Badge></td>
                  <td>{r.banned ? <Badge tone="danger">Diblokir</Badge> : <Badge tone="ok">Aktif</Badge>}</td>
                  <td>{r.catches}</td>
                  <td>{r.live_scene ? <Badge tone="ok">{r.live_scene === 'fishing' ? 'Memancing' : 'Rumah'}</Badge> : <span className="admin-muted">offline</span>}</td>
                  <td>{fmtDate(r.created_at)}</td>
                  <td>{fmtDate(r.last_login_at)}</td>
                  <td><button type="button" className="btn btn-sm" onClick={() => setSelected(r.id)}>Detail</button></td>
                </tr>
              ))}
            </Table>
            <Pager page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />
          </>
        )}
      </Card>
      {selected !== null && (
        <PlayerDetail
          id={selected}
          onClose={() => setSelected(null)}
          onChanged={reload}
          act={act}
        />
      )}
    </>
  );
}

function PlayerDetail({ id, onClose, onChanged, act }: { id: number; onClose: () => void; onChanged: () => void; act: ReturnType<typeof useAction> }) {
  const detail = useLoad(() => adminApi.player(id));
  const d = detail.data;
  return (
    <div className="drawer-overlay" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="drawer" role="dialog" aria-label="Detail pemain">
        <header className="card-head">
          <h2>{d?.account.username ?? 'Memuat…'}</h2>
          <button type="button" className="btn btn-sm" onClick={onClose}>Tutup</button>
        </header>
        <Loading error={detail.error} loading={detail.loading && !d} />
        {d && (
          <>
            <ul className="kv">
              <li><span>ID akun</span><span>{d.account.id}</span></li>
              <li><span>Role</span><Badge tone={d.account.role === 'ADMIN' ? 'info' : 'neutral'}>{d.account.role}</Badge></li>
              <li><span>Status</span>{d.account.banned ? <Badge tone="danger">Diblokir</Badge> : <Badge tone="ok">Aktif</Badge>}</li>
              <li><span>Sesi aktif</span><span>{d.activeSessions}</span></li>
              <li><span>Daftar</span><span>{fmtDate(d.account.created_at)}</span></li>
              <li><span>Login terakhir</span><span>{fmtDate(d.account.last_login_at)}</span></li>
            </ul>
            <div className="row-actions">
              {d.account.role === 'PLAYER' ? (
                <button type="button" className="btn" onClick={() => act('Jadikan ADMIN', () => adminApi.setRole(id, 'ADMIN'), () => { detail.reload(); onChanged(); })}>Jadikan ADMIN</button>
              ) : (
                <button type="button" className="btn" onClick={() => act('Turunkan ke PLAYER', () => adminApi.setRole(id, 'PLAYER'), () => { detail.reload(); onChanged(); })}>Turunkan ke PLAYER</button>
              )}
              {d.account.banned ? (
                <button type="button" className="btn" onClick={() => act('Buka blokir', () => adminApi.setBanned(id, false), () => { detail.reload(); onChanged(); })}>Buka blokir</button>
              ) : (
                <button type="button" className="btn btn-danger" onClick={() => act('Blokir akun', () => adminApi.setBanned(id, true), () => { detail.reload(); onChanged(); })}>Blokir akun</button>
              )}
            </div>
            <h3>Tangkapan per spesies</h3>
            {d.catches.length === 0 ? <Empty>Belum ada tangkapan terlapor.</Empty> : (
              <Table head={['Spesies', 'Jumlah', 'Terberat']}>
                {d.catches.map((c: any) => <tr key={c.species_id}><td>{c.species_id}</td><td>{c.n}</td><td>{c.best} kg</td></tr>)}
              </Table>
            )}
            <h3>Grant ikan terakhir</h3>
            {d.grants.length === 0 ? <Empty>Belum ada grant.</Empty> : (
              <Table head={['Dibuat', 'Spesies', 'Berat', 'Diklaim']}>
                {d.grants.map((g: any) => <tr key={g.id}><td>{fmtDate(g.created_at)}</td><td>{g.species_id}</td><td>{g.weight} kg</td><td>{g.claimed_at ? fmtDate(g.claimed_at) : <Badge tone="warn">Tertunda</Badge>}</td></tr>)}
              </Table>
            )}
            <h3>Riwayat audit (akun ini)</h3>
            {d.audit.length === 0 ? <Empty>Tidak ada.</Empty> : (
              <Table head={['Waktu', 'Aksi', 'Aktor']}>
                {d.audit.map((a: any) => <tr key={a.id}><td>{fmtDate(a.created_at)}</td><td><code>{a.action}</code></td><td>{a.actor_account_id ?? '—'}</td></tr>)}
              </Table>
            )}
          </>
        )}
      </aside>
    </div>
  );
}
