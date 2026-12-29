import { adminApi } from '../api';
import { Badge, Card, Loading, PageHeader, Table, useAction, useLoad } from '../ui';

export function FishPage() {
  const { data, error, loading, reload } = useLoad(adminApi.fish);
  const act = useAction();
  return (
    <>
      <PageHeader title="Fish Management" subtitle="Aktifkan atau nonaktifkan spesies. Nonaktif berarti tidak muncul saat memancing dan tidak bisa di-spawn DEV. Ikan terakhir di sebuah lokasi tidak bisa dinonaktifkan." />
      <Card>
        <Loading error={error} loading={loading && !data} />
        {data && (
          <Table head={['Ikan', 'Rarity', 'Lokasi', 'Berat (kg)', 'Harga/kg', 'Tangkapan', 'Status', '']}>
            {data.fish.map((f: any) => (
              <tr key={f.id}>
                <td><strong>{f.name}</strong><div className="admin-muted small">{f.id}</div></td>
                <td><Badge tone="info">{f.rarity}</Badge></td>
                <td>{f.locations.join(', ')}</td>
                <td>{f.minWeight}–{f.maxWeight}</td>
                <td>{f.pricePerKg}</td>
                <td>{f.catches}</td>
                <td>{f.enabled ? <Badge tone="ok">Aktif</Badge> : <Badge tone="danger">Nonaktif</Badge>}{f.overridden && <span className="admin-muted small"> · override</span>}</td>
                <td>
                  <button
                    type="button"
                    className={`btn btn-sm ${f.enabled ? 'btn-danger' : ''}`}
                    onClick={() => act(`${f.enabled ? 'Nonaktifkan' : 'Aktifkan'} ${f.name}`, () => adminApi.setFish(f.id, !f.enabled), reload)}
                  >
                    {f.enabled ? 'Nonaktifkan' : 'Aktifkan'}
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
