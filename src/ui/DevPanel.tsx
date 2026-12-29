import { useEffect, useState } from 'react';
import { api, ApiRequestError, type DevMonitorView } from '../api/client';
import { LOCATIONS, LOCATION_ORDER } from '../game/config/locations';
import { FISH_SPECIES } from '../game/config/fish';
import { isLocationAvailable } from '../game/config/runtimeOverrides';
import type { LocationId } from '../game/types';
import type { GameStore } from '../game/state/gameStore';
import { claimPendingGrants } from './syncGrants';
import { Modal } from './Modal';

const MONITOR_MS = 10_000;

/**
 * Panel karakter DEV. Hanya dirender untuk akun ADMIN. Setiap tombol memanggil endpoint /api/dev/*
 * yang divalidasi dan dicatat server; klien tidak pernah memutuskan izin sendiri.
 */
export function DevPanel({
  username,
  store,
  scene,
  locationId,
  roomId,
  onTeleport,
  onClose,
}: {
  username: string;
  store: GameStore;
  scene: 'home' | 'fishing';
  locationId: LocationId;
  roomId: string | null;
  onTeleport: (id: LocationId) => void;
  onClose: () => void;
}) {
  const [monitor, setMonitor] = useState<DevMonitorView | null>(null);
  const [monitorError, setMonitorError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [speciesId, setSpeciesId] = useState(FISH_SPECIES[0].id);
  const species = FISH_SPECIES.find((f) => f.id === speciesId) ?? FISH_SPECIES[0];
  const [weight, setWeight] = useState<number>(species.minWeight);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      api
        .devMonitor()
        .then((m) => {
          if (!cancelled) {
            setMonitor(m);
            setMonitorError(null);
          }
        })
        .catch((err: unknown) => {
          if (!cancelled) setMonitorError(err instanceof ApiRequestError ? err.message : 'Monitor tidak tersedia');
        });
    void load();
    const id = setInterval(load, MONITOR_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  const run = async (label: string, fn: () => Promise<unknown>) => {
    setStatus(`${label}…`);
    try {
      await fn();
      setStatus(`${label}: berhasil`);
    } catch (err) {
      setStatus(err instanceof ApiRequestError ? `${label} ditolak: ${err.message}` : `${label} gagal`);
    }
  };

  const teleport = (id: LocationId) =>
    run(`Teleport ke ${LOCATIONS[id].name}`, async () => {
      await api.devTeleport(id);
      onTeleport(id);
    });

  const hop = (room: string) => run(`Pindah ke ${room}`, () => api.devRoomHop(room));

  const spawn = () =>
    run(`Spawn ${species.name} ${weight} kg`, async () => {
      await api.devSpawn(species.id, weight);
      await claimPendingGrants(store);
    });

  const roomsHere = LOCATION_ORDER.includes(locationId) ? [1, 2, 3].map((i) => `${locationId}-${i}`) : [];

  return (
    <Modal title="Karakter DEV" onClose={onClose} wide>
      <div className="dev-grid">
        <section className="dev-card">
          <h3>Identitas</h3>
          <p>
            <strong>{username}</strong> <span className="dev-badge">DEV</span>
          </p>
          <p className="muted">Mode: {scene === 'home' ? 'Rumah' : `Memancing · ${LOCATIONS[locationId].name}`}{roomId ? ` · ${roomId}` : ''}</p>
          <p className="muted">Setiap tindakan DEV dicatat di Audit Logs admin.</p>
        </section>

        <section className="dev-card">
          <h3>Teleport antar lokasi</h3>
          <div className="dev-btns">
            {LOCATION_ORDER.map((id) => (
              <button key={id} type="button" className="btn" onClick={() => teleport(id)} disabled={id === locationId && scene === 'fishing'}>
                {LOCATIONS[id].name}
                {!isLocationAvailable(id) && <small> · tertutup</small>}
              </button>
            ))}
          </div>
        </section>

        <section className="dev-card">
          <h3>Room hopping</h3>
          {scene !== 'fishing' ? (
            <p className="muted">Masuk ke lokasi memancing dulu untuk pindah room.</p>
          ) : (
            <div className="dev-btns">
              {roomsHere.map((r) => (
                <button key={r} type="button" className={`btn ${r === roomId ? 'btn-primary' : ''}`} onClick={() => hop(r)} disabled={r === roomId}>
                  {r}
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="dev-card">
          <h3>Spawn ikan (tervalidasi server)</h3>
          <label className="dev-field">
            <span>Spesies</span>
            <select
              value={speciesId}
              onChange={(e) => {
                setSpeciesId(e.target.value);
                const s = FISH_SPECIES.find((f) => f.id === e.target.value);
                if (s) setWeight(s.minWeight);
              }}
            >
              {FISH_SPECIES.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </label>
          <label className="dev-field">
            <span>Berat (kg, {species.minWeight}–{species.maxWeight})</span>
            <input type="number" step="0.01" min={species.minWeight} max={species.maxWeight} value={weight} onChange={(e) => setWeight(Number(e.target.value))} />
          </label>
          <button type="button" className="btn btn-primary" onClick={spawn}>Spawn ke tas saya</button>
        </section>

        <section className="dev-card dev-wide">
          <h3>Monitor server</h3>
          {monitorError && <p className="field-error">{monitorError}</p>}
          {monitor ? (
            <>
              <p className="muted">
                Pemain aktif: <strong>{monitor.players.length}</strong> · Sedang memancing:{' '}
                <strong>{monitor.players.filter((p) => p.scene === 'fishing').length}</strong> · Maintenance:{' '}
                {monitor.settings.maintenanceMode ? 'ON' : 'off'} · Server {new Date(monitor.serverTime).toLocaleTimeString('id-ID')}
              </p>
              <ul className="dev-list">
                {monitor.players.slice(0, 12).map((p) => (
                  <li key={p.accountId}>
                    <strong>{p.username}</strong> <span className="muted">{p.scene === 'home' ? 'di rumah' : `${p.roomId ?? p.locationId}`}</span>
                  </li>
                ))}
              </ul>
              {monitor.tournaments.length === 0 ? (
                <p className="muted">Tidak ada turnamen aktif.</p>
              ) : (
                monitor.tournaments.map((t) => (
                  <div key={t.tournamentId} className="dev-tour">
                    <strong>{t.name}</strong>
                    <ol>
                      {t.leaderboard.slice(0, 5).map((r) => (
                        <li key={r.rank}>{r.username} — {r.bestWeight} kg ({r.catches} tangkapan)</li>
                      ))}
                    </ol>
                  </div>
                ))
              )}
              <p className="muted dev-debug">
                Debug: {monitor.debug.databaseEngine} · Node {monitor.debug.nodeVersion} · uptime {monitor.debug.uptimeSec}s · TTL presence {monitor.debug.presenceTtlSec}s
              </p>
            </>
          ) : (
            !monitorError && <p className="muted">Memuat monitor…</p>
          )}
        </section>
      </div>
      {status && <p className="dev-status" role="status">{status}</p>}
      {LOCATION_ORDER.some((id) => !isLocationAvailable(id)) && (
        <p className="muted">Lokasi bertanda "tertutup" hanya bisa dimasuki DEV. Pemain biasa tidak bisa memesannya.</p>
      )}
    </Modal>
  );
}
