import { adminApi } from '../api';
import { Badge, Card, Loading, PageHeader, useAction, useLoad } from '../ui';

export function LocationsPage() {
  const { data, error, loading, reload } = useLoad(adminApi.locations);
  const act = useAction();
  return (
    <>
      <PageHeader title="Location Management" subtitle="Buka atau tutup lokasi untuk pemain. Lokasi Empang (lokasi awal) selalu dibuka. DEV tetap bisa masuk lokasi tertutup." />
      <Loading error={error} loading={loading && !data} />
      {data && (
        <div className="loc-admin-grid">
          {data.locations.map((l: any) => (
            <Card key={l.id} className="loc-admin">
              <div className="loc-admin-head">
                <div>
                  <h2>{l.name}</h2>
                  <p className="admin-muted">{l.tagline}</p>
                </div>
                {l.available ? <Badge tone="ok">Dibuka</Badge> : <Badge tone="danger">Ditutup</Badge>}
              </div>
              <ul className="kv">
                <li><span>Kesulitan</span><span>{'★'.repeat(l.difficulty)}{'☆'.repeat(5 - l.difficulty)}</span></li>
                <li><span>Pengali harga</span><span>×{l.priceMultiplier}</span></li>
                <li><span>Biaya stamina</span><span>{l.staminaCost}</span></li>
                <li><span>Jumlah ikan</span><span>{l.fishCount}</span></li>
                <li><span>Pemain sekarang</span><span>{l.playersNow}</span></li>
                <li><span>Tangkapan (total)</span><span>{l.catches}</span></li>
                <li><span>Turnamen aktif</span><span>{l.activeTournaments}</span></li>
                <li><span>Default kode</span><span>{l.defaultAvailable ? 'Dibuka' : 'Belum tersedia'}{l.overridden ? ' · override' : ''}</span></li>
              </ul>
              <button
                type="button"
                className={`btn ${l.available ? 'btn-danger' : 'btn-primary'}`}
                disabled={l.protected && l.available}
                title={l.protected ? 'Lokasi awal tidak bisa ditutup' : undefined}
                onClick={() => act(`${l.available ? 'Tutup' : 'Buka'} ${l.name}`, () => adminApi.setLocation(l.id, !l.available), reload)}
              >
                {l.available ? 'Tutup lokasi' : 'Buka lokasi'}
              </button>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
