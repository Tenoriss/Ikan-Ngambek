import { useState, type FormEvent } from 'react';
import { adminApi } from '../api';
import { LOCATION_ORDER, LOCATIONS } from '../../game/config/locations';
import { TOURNAMENT_STATUSES, type TournamentStatus } from '../../shared/contracts';
import { Badge, Card, Empty, Loading, PageHeader, Table, fmtDate, useAction, useLoad } from '../ui';

const statusTone: Record<TournamentStatus, 'neutral' | 'ok' | 'warn'> = { draft: 'neutral', active: 'ok', closed: 'warn' };

/** Waktu lokal untuk input datetime-local, dalam zona browser. */
const toLocalInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export function TournamentsPage() {
  const { data, error, loading, reload } = useLoad(adminApi.tournaments);
  const act = useAction();
  const [openId, setOpenId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [locationId, setLocationId] = useState('empang');
  const now = new Date();
  const [startsAt, setStartsAt] = useState(toLocalInput(now));
  const [endsAt, setEndsAt] = useState(toLocalInput(new Date(now.getTime() + 2 * 3600_000)));
  const [status, setStatus] = useState<TournamentStatus>('draft');

  const create = (e: FormEvent) => {
    e.preventDefault();
    act('Buat turnamen', () => adminApi.createTournament({ name, locationId, startsAt: new Date(startsAt).toISOString(), endsAt: new Date(endsAt).toISOString(), status }), () => {
      setName('');
      reload();
    });
  };

  return (
    <>
      <PageHeader title="Tournament Management" subtitle="Papan peringkat dihitung server dari tangkapan terlapor di lokasi dan rentang waktu turnamen (berat terbesar per pemain)." />
      <Card title="Buat turnamen baru">
        <form className="form-grid" onSubmit={create}>
          <label>Nama<input value={name} onChange={(e) => setName(e.target.value)} minLength={3} maxLength={60} required /></label>
          <label>Lokasi
            <select value={locationId} onChange={(e) => setLocationId(e.target.value)}>
              {LOCATION_ORDER.map((id) => <option key={id} value={id}>{LOCATIONS[id].name}</option>)}
            </select>
          </label>
          <label>Mulai<input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} required /></label>
          <label>Selesai<input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} required /></label>
          <label>Status
            <select value={status} onChange={(e) => setStatus(e.target.value as TournamentStatus)}>
              {TOURNAMENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <button type="submit" className="btn btn-primary">Buat turnamen</button>
        </form>
      </Card>
      <Card title="Daftar turnamen">
        <Loading error={error} loading={loading && !data} />
        {data && data.tournaments.length === 0 && <Empty>Belum ada turnamen.</Empty>}
        {data && data.tournaments.length > 0 && (
          <Table head={['Nama', 'Lokasi', 'Mulai', 'Selesai', 'Status', 'Ubah status', '']}>
            {data.tournaments.map((t: any) => (
              <tr key={t.id}>
                <td><strong>{t.name}</strong></td>
                <td>{LOCATIONS[t.locationId as keyof typeof LOCATIONS]?.name ?? t.locationId}</td>
                <td>{fmtDate(t.startsAt)}</td>
                <td>{fmtDate(t.endsAt)}</td>
                <td><Badge tone={statusTone[t.status as TournamentStatus]}>{t.status}</Badge></td>
                <td>
                  <select value={t.status} onChange={(e) => act(`Status ${t.name}`, () => adminApi.setTournamentStatus(t.id, e.target.value as TournamentStatus), reload)}>
                    {TOURNAMENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </td>
                <td><button type="button" className="btn btn-sm" onClick={() => setOpenId(openId === t.id ? null : t.id)}>{openId === t.id ? 'Tutup' : 'Papan peringkat'}</button></td>
              </tr>
            ))}
          </Table>
        )}
        {openId !== null && <Leaderboard id={openId} />}
      </Card>
    </>
  );
}

function Leaderboard({ id }: { id: number }) {
  const { data, error, loading } = useLoad(() => adminApi.tournament(id));
  return (
    <div className="leaderboard">
      <h3>Papan peringkat</h3>
      <Loading error={error} loading={loading && !data} />
      {data && (data.leaderboard.length === 0 ? <Empty>Belum ada tangkapan terlapor dalam rentang turnamen ini.</Empty> : (
        <Table head={['#', 'Pemain', 'Berat terbesar', 'Tangkapan']}>
          {data.leaderboard.map((r: any) => <tr key={r.accountId}><td>{r.rank}</td><td>{r.username}</td><td>{r.bestWeight} kg</td><td>{r.catches}</td></tr>)}
        </Table>
      ))}
    </div>
  );
}
