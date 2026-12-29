import { adminApi } from '../api';
import { Card, Empty, Loading, PageHeader, Stat, Table, useLoad } from '../ui';

export function EconomyPage() {
  const { data, error, loading, reload } = useLoad(adminApi.economy);
  return (
    <>
      <PageHeader title="Game Economy" subtitle="Statistik ekonomi dari telemetri klien (hari ini memakai awal hari WIB) dan konfigurasi aktif dari kode." actions={<button type="button" className="btn" onClick={reload}>Refresh</button>} />
      <Loading error={error} loading={loading && !data} />
      {data && (
        <>
          <div className="stat-grid">
            <Stat label="Tangkapan hari ini" value={data.today.catches} />
            <Stat label="Berat rata-rata" value={`${data.today.averageWeight} kg`} />
            <Stat label="Koin dari penjualan hari ini" value={data.today.coinsFromSales} hint={`Batas harian ${data.config.economy.dailySellCap}`} />
            <Stat label="Total tangkapan" value={data.allTime.catches} />
            <Stat label="Total koin penjualan" value={data.allTime.coinsFromSales} />
          </div>
          <div className="two-col">
            <Card title="Tangkapan per rarity">
              {Object.keys(data.catchesByRarity).length === 0 ? <Empty>Belum ada data.</Empty> : (
                <Table head={['Rarity', 'Jumlah']}>
                  {Object.entries(data.catchesByRarity).map(([r, n]) => <tr key={r}><td>{r}</td><td>{n as number}</td></tr>)}
                </Table>
              )}
              <h3>Spesies terbanyak</h3>
              {data.topSpecies.length === 0 ? <Empty>Belum ada data.</Empty> : (
                <Table head={['Spesies', 'Jumlah']}>
                  {data.topSpecies.map((s: any) => <tr key={s.speciesId}><td>{s.speciesId}</td><td>{s.catches}</td></tr>)}
                </Table>
              )}
            </Card>
            <Card title="Konfigurasi aktif (kode)">
              <ul className="kv">
                <li><span>Koin awal</span><span>{data.config.economy.startingCoins}</span></li>
                <li><span>Stamina maks</span><span>{data.config.economy.maxStamina}</span></li>
                <li><span>Batas jual harian</span><span>{data.config.economy.dailySellCap} koin</span></li>
                <li><span>Reward rekor pribadi</span><span>{data.config.economy.personalRecordReward}</span></li>
                <li><span>Kapasitas tas</span><span>{data.config.economy.inventoryCapacityFish}</span></li>
                <li><span>Cacing awal</span><span>{data.config.startingWorms}</span></li>
                <li><span>Cacing gratis</span><span>{data.config.freeWormAmount} / {data.config.freeWormCooldownSec}s</span></li>
                <li><span>Zona reset</span><span>{data.config.economy.dailyResetTimeZone}</span></li>
              </ul>
              <h3>Joran</h3>
              <Table head={['Joran', 'Tier', 'Harga']}>
                {data.config.rods.map((r: any) => <tr key={r.id}><td>{r.name}</td><td>{r.tier}</td><td>{r.price}</td></tr>)}
              </Table>
              <h3>Rarity</h3>
              <Table head={['Rarity', 'Pengali nilai', 'Reward penemuan']}>
                {data.config.rarities.map((r: any) => <tr key={r.id}><td>{r.label}</td><td>×{r.valueMultiplier}</td><td>{r.discoveryReward}</td></tr>)}
              </Table>
            </Card>
          </div>
          <p className="admin-muted small">{data.note}</p>
        </>
      )}
    </>
  );
}
