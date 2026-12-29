import { useState } from 'react';
import { adminApi } from '../api';
import { Card, Empty, Loading, PageHeader, Pager, Table, fmtDate, useLoad } from '../ui';

export function AuditPage() {
  const [action, setAction] = useState('');
  const [applied, setApplied] = useState('');
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useLoad(() => adminApi.audit(applied, page));
  return (
    <>
      <PageHeader title="Audit Logs" subtitle="Setiap tindakan admin, DEV, perubahan role, blokir, pengaturan, dan percobaan akses yang ditolak tercatat di sini." actions={<button type="button" className="btn" onClick={reload}>Refresh</button>} />
      <Card>
        <form className="toolbar" onSubmit={(e) => { e.preventDefault(); setPage(1); setApplied(action.trim()); }}>
          <input placeholder="Filter aksi, mis. dev. atau player.set_role" value={action} onChange={(e) => setAction(e.target.value)} maxLength={60} aria-label="Filter aksi" />
          <button type="submit" className="btn btn-primary">Terapkan</button>
        </form>
        <Loading error={error} loading={loading && !data} />
        {data && data.rows.length === 0 && <Empty>Tidak ada catatan.</Empty>}
        {data && data.rows.length > 0 && (
          <>
            <Table head={['Waktu', 'Aktor', 'Aksi', 'Target', 'Detail', 'IP']}>
              {data.rows.map((r: any) => (
                <tr key={r.id}>
                  <td>{fmtDate(r.created_at)}</td>
                  <td>{r.actor_username ?? 'sistem'}</td>
                  <td><code>{r.action}</code></td>
                  <td>{r.target ?? '—'}</td>
                  <td><code className="detail-json">{JSON.stringify(r.details)}</code></td>
                  <td className="admin-muted small">{r.ip ?? '—'}</td>
                </tr>
              ))}
            </Table>
            <Pager page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />
          </>
        )}
      </Card>
    </>
  );
}
