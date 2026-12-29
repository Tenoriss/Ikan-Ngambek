import { useState, type FormEvent } from 'react';
import { adminApi } from '../api';
import { EVENT_KINDS, type EventKind } from '../../shared/contracts';
import { Badge, Card, Empty, Loading, PageHeader, Table, fmtDate, useAction, useLoad } from '../ui';

const toLocalInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export function EventsPage() {
  const { data, error, loading, reload } = useLoad(adminApi.events);
  const act = useAction();
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<EventKind>('bonus_rarity');
  const [description, setDescription] = useState('');
  const [startsAt, setStartsAt] = useState(toLocalInput(new Date()));
  const [endsAt, setEndsAt] = useState('');

  const create = (e: FormEvent) => {
    e.preventDefault();
    act(
      'Buat event',
      () =>
        adminApi.createEvent({
          title,
          kind,
          description,
          startsAt: new Date(startsAt).toISOString(),
          endsAt: endsAt ? new Date(endsAt).toISOString() : null,
        }),
      () => {
        setTitle('');
        setDescription('');
        reload();
      },
    );
  };

  return (
    <>
      <PageHeader title="Event Management" subtitle="Event dengan status aktif dan dalam rentang waktu akan tampil di konfigurasi publik untuk pemain." />
      <Card title="Buat event">
        <form className="form-grid" onSubmit={create}>
          <label>Judul<input value={title} onChange={(e) => setTitle(e.target.value)} minLength={3} maxLength={80} required /></label>
          <label>Jenis
            <select value={kind} onChange={(e) => setKind(e.target.value as EventKind)}>
              {EVENT_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
          </label>
          <label>Mulai<input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} required /></label>
          <label>Selesai (kosong = tanpa batas)<input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} /></label>
          <label className="span-2">Deskripsi<input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} /></label>
          <button type="submit" className="btn btn-primary">Buat event</button>
        </form>
      </Card>
      <Card title="Daftar event">
        <Loading error={error} loading={loading && !data} />
        {data && data.events.length === 0 && <Empty>Belum ada event.</Empty>}
        {data && data.events.length > 0 && (
          <Table head={['Judul', 'Jenis', 'Mulai', 'Selesai', 'Status', '']}>
            {data.events.map((ev: any) => (
              <tr key={ev.id}>
                <td><strong>{ev.title}</strong><div className="admin-muted small">{ev.description}</div></td>
                <td>{ev.kind}</td>
                <td>{fmtDate(ev.startsAt)}</td>
                <td>{ev.endsAt ? fmtDate(ev.endsAt) : 'Tanpa batas'}</td>
                <td>{ev.active ? <Badge tone="ok">Aktif</Badge> : <Badge tone="neutral">Nonaktif</Badge>}</td>
                <td>
                  <button type="button" className="btn btn-sm" onClick={() => act(ev.active ? 'Nonaktifkan event' : 'Aktifkan event', () => adminApi.setEventActive(ev.id, !ev.active), reload)}>
                    {ev.active ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}
