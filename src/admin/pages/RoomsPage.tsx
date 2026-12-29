import { adminApi } from '../api';
import { Badge, Card, Empty, Loading, PageHeader, Stat, fmtDate, useLoad } from '../ui';
import { ROOM_CAPACITY } from '../../shared/contracts';
import { useEffect } from 'react';

const REFRESH_MS = 10_000;

export function RoomsPage() {
  const { data, error, loading, reload } = useLoad(adminApi.rooms);
  useEffect(() => {
    const id = setInterval(reload, REFRESH_MS);
    return () => clearInterval(id);
  }, [reload]);
  return (
    <>
      <PageHeader title="Room Monitoring" subtitle={`Penghuni setiap room diperbarui otomatis setiap ${REFRESH_MS / 1000} detik. Kapasitas soft ${ROOM_CAPACITY} pemain per room.`} />
      <Loading error={error} loading={loading && !data} />
      {data && (
        <>
          <div className="stat-grid">
            <Stat label="Pemain aktif" value={data.activeCount} />
            <Stat label="Di rumah" value={data.home.length} />
            <Stat label="Di room memancing" value={data.rooms.reduce((n: number, r: any) => n + r.occupants.length, 0)} />
          </div>
          <Card title="Di rumah">
            {data.home.length === 0 ? <Empty>Tidak ada pemain di rumah.</Empty> : (
              <div className="chips">{data.home.map((o: any) => <Badge key={o.accountId} tone="neutral">{o.username}</Badge>)}</div>
            )}
          </Card>
          <div className="room-grid">
            {data.rooms.map((r: any) => (
              <Card key={r.id} className="room-card">
                <div className="room-head">
                  <strong>{r.id}</strong>
                  <Badge tone={r.occupants.length >= r.capacity ? 'warn' : r.occupants.length > 0 ? 'ok' : 'neutral'}>{r.occupants.length}/{r.capacity}</Badge>
                </div>
                {r.occupants.length === 0 ? <p className="admin-muted small">Kosong</p> : (
                  <ul className="plain">
                    {r.occupants.map((o: any) => (
                      <li key={o.accountId}>
                        {o.username} {o.role === 'ADMIN' && <Badge tone="info">DEV</Badge>}
                        <span className="admin-muted small"> · {fmtDate(o.lastSeen)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            ))}
          </div>
        </>
      )}
    </>
  );
}
