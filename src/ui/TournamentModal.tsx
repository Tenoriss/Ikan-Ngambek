import { useEffect, useRef, useState } from 'react';
import { api, ApiRequestError } from '../api/client';
import type { TournamentRoomView } from '../shared/contracts';
import { TOURNAMENT_FISH, TOURNAMENT_SEED_LIMIT, TOURNAMENT_SPOTS } from '../shared/tournamentFish';
import { LOCATION_ORDER, LOCATIONS } from '../game/config/locations';
import type { GameStore } from '../game/state/gameStore';
import { addLedger, type PlayerState } from '../game/state/playerState';
import { Modal } from './Modal';

/**
 * Layar turnamen. Semua data dan aturan berasal dari server (room, tebaran, hadiah).
 * Ruang tunggu dan layar main memuat ulang room tiap 3 detik, jadi pemain yang putus bisa masuk lagi
 * dengan kode yang sama dan skornya tetap.
 */
const CODE_KEY = 'fishingKampung:turnamen:kode';
const POLL_MS = 3000;

function errorText(err: unknown): string {
  if (err instanceof ApiRequestError) return err.message;
  return 'Koneksi ke server gagal, coba lagi';
}

function formatLeft(endsAt: string | null, now: number): string {
  if (!endsAt) return '--:--';
  const ms = Math.max(0, new Date(endsAt).getTime() - now);
  const total = Math.ceil(ms / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function TournamentModal({ state, store, isAdmin, onClose }: { state: PlayerState; store: GameStore; isAdmin: boolean; onClose: () => void }) {
  const [room, setRoom] = useState<TournamentRoomView | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [locationId, setLocationId] = useState<string>(LOCATION_ORDER[0]);
  const [durationMin, setDurationMin] = useState(5);
  const [fishId, setFishId] = useState(TOURNAMENT_FISH[0].id);
  const [spotId, setSpotId] = useState(TOURNAMENT_SPOTS[0].id);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [reward, setReward] = useState<number | null>(null);
  const claimed = useRef(false);

  // Muat ulang room tersimpan (putus koneksi / tutup layar lalu buka lagi).
  useEffect(() => {
    const saved = window.localStorage.getItem(CODE_KEY);
    if (!saved) return;
    api.joinTournamentRoom(saved)
      .then((res) => setRoom(res.room))
      .catch(() => window.localStorage.removeItem(CODE_KEY));
  }, []);

  // Sinkronisasi dengan server.
  useEffect(() => {
    if (!room || room.status === 'cancelled') return;
    let alive = true;
    const tick = () => {
      api.getTournamentRoom(room.id)
        .then((res) => { if (alive) setRoom(res.room); })
        .catch((err) => { if (alive) setNotice(errorText(err)); });
    };
    const id = window.setInterval(tick, POLL_MS);
    return () => { alive = false; window.clearInterval(id); };
  }, [room?.id, room?.status]);

  // Jam hitung mundur.
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Hadiah: diklaim sekali saat hasil tampil. Server yang menentukan jumlahnya; saldo lokal ikut bertambah.
  useEffect(() => {
    if (room?.status !== 'finished' || claimed.current) return;
    claimed.current = true;
    api.claimTournamentRewards()
      .then((res) => {
        setReward(res.coins);
        if (res.coins > 0) {
          const s = store.getState();
          const next = addLedger(s, Date.now(), 'coin_adjust', res.coins, 'Hadiah turnamen');
          store.set({ ...next, coins: s.coins + res.coins });
        }
      })
      .catch((err) => setNotice(errorText(err)));
  }, [room?.status]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setNotice(null);
    try {
      await action();
    } catch (err) {
      setNotice(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const remember = (r: TournamentRoomView | null) => {
    setRoom(r);
    if (r && r.status !== 'cancelled') window.localStorage.setItem(CODE_KEY, r.code);
    else window.localStorage.removeItem(CODE_KEY);
  };

  const leave = () => run(async () => {
    if (room) await api.leaveTournamentRoom(room.id);
    remember(null);
    claimed.current = false;
    setReward(null);
  });

  const screen = !room ? 'lobby' : room.status === 'waiting' ? 'waiting' : room.status === 'active' ? 'play' : room.status === 'finished' ? 'result' : 'lobby';
  const seedCount = (id: string) => room?.seeds.filter((s) => s.fishId === id).length ?? 0;
  const locationName = (id: string) => (LOCATIONS as Record<string, { name: string }>)[id]?.name ?? id;

  return (
    <Modal title="Turnamen" onClose={onClose} wide>
      {notice && <p className="notice" role="alert">{notice}</p>}

      {screen === 'lobby' && (
        <>
          <h3>Gabung dengan kode room</h3>
          <div className="toolbar">
            <input
              aria-label="Kode room"
              maxLength={8}
              value={joinCode}
              placeholder="contoh: KMP7QX"
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            />
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || joinCode.trim().length < 4}
              onClick={() => run(async () => { remember((await api.joinTournamentRoom(joinCode.trim())).room); })}
            >
              Gabung
            </button>
          </div>
          <p className="muted">2–20 pemain. Turnamen 5–7 menit. Nilai dari total berat ikan. Seri dimenangkan ikan terberat.</p>

          {isAdmin ? (
            <>
              <h3>Buat turnamen (admin)</h3>
              <p className="muted">Admin tidak ikut memancing. Admin menebar ikan turnamen ke titik di peta. Tidak ada biaya saat ini.</p>
              <label className="field">
                <span>Lokasi</span>
                <select value={locationId} onChange={(e) => setLocationId(e.target.value)}>
                  {LOCATION_ORDER.map((id) => <option key={id} value={id}>{locationName(id)}</option>)}
                </select>
              </label>
              <label className="field">
                <span>Durasi</span>
                <select value={durationMin} onChange={(e) => setDurationMin(Number(e.target.value))}>
                  {[5, 6, 7].map((m) => <option key={m} value={m}>{m} menit</option>)}
                </select>
              </label>
              <button
                type="button"
                className="btn btn-large"
                disabled={busy}
                onClick={() => run(async () => { remember((await api.createTournamentRoom(locationId, durationMin)).room); })}
              >
                Buat room
              </button>
            </>
          ) : (
            <p className="muted">Saldo kamu: {state.coins} Coin Fish. Hanya admin yang bisa membuat turnamen sekarang.</p>
          )}
        </>
      )}

      {screen === 'waiting' && room && (
        <>
          <h3>Ruang tunggu · kode {room.code}</h3>
          <p className="muted">{locationName(room.locationId)} · {room.durationMin} menit · {room.players.length} dari 2–20 pemain. Turnamen mulai setelah admin menekan mulai.</p>
          <ul className="fish-list">
            {room.players.map((p) => <li key={p} className="fish-row"><span>{p}</span></li>)}
          </ul>
          {room.isAdmin ? (
            <>
              <button type="button" className="btn btn-large" disabled={busy || room.players.length < 2} onClick={() => run(async () => { remember((await api.startTournamentRoom(room.id)).room); })}>
                Mulai turnamen
              </button>
              <button type="button" className="btn btn-large" style={{ marginTop: 8 }} disabled={busy} onClick={() => run(async () => { remember((await api.cancelTournamentRoom(room.id)).room); })}>
                Batalkan turnamen
              </button>
            </>
          ) : room.isMember ? (
            <button type="button" className="btn btn-large" disabled={busy} onClick={leave}>Keluar ruang</button>
          ) : null}
        </>
      )}

      {screen === 'play' && room && (
        <>
          <h3>Sedang main · sisa {formatLeft(room.endsAt, now)}</h3>
          <p className="muted">Peringkat dari total berat ikan. Ikan turnamen tidak bisa dijual.</p>
          <ol className="fish-list">
            {room.standings.map((r, i) => (
              <li key={r.username} className="fish-row"><span>{i + 1}. {r.username}</span><span>{r.totalWeight.toFixed(1)} kg</span></li>
            ))}
          </ol>
          {room.isAdmin && (
            <>
              <h3>Tebar ikan (admin)</h3>
              <p className="muted">Maks {TOURNAMENT_SEED_LIMIT} ekor per turnamen. Ikan langka hanya dari tebaran admin.</p>
              <div className="toolbar">
                <select aria-label="Jenis ikan" value={fishId} onChange={(e) => setFishId(e.target.value)}>
                  {TOURNAMENT_FISH.map((f) => <option key={f.id} value={f.id}>{f.name} ({seedCount(f.id)}/{f.quota})</option>)}
                </select>
                <select aria-label="Titik tebar" value={spotId} onChange={(e) => setSpotId(Number(e.target.value))}>
                  {TOURNAMENT_SPOTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy || room.seeds.length >= TOURNAMENT_SEED_LIMIT}
                  onClick={() => run(async () => {
                    const res = await api.seedTournamentFish(room.id, fishId, spotId);
                    setRoom({ ...room, seeds: res.seeds });
                  })}
                >
                  Tebar
                </button>
              </div>
            </>
          )}
          {room.announcements.length > 0 && (
            <>
              <h3>Pengumuman</h3>
              <ul className="fish-list">
                {room.announcements.slice(-5).map((a) => <li key={a.id} className="fish-row"><span>{a.text}</span></li>)}
              </ul>
            </>
          )}
        </>
      )}

      {screen === 'result' && room && (
        <>
          <h3>Hasil akhir · {room.code}</h3>
          <ol className="fish-list">
            {room.standings.length === 0 && <li className="fish-row"><span>Belum ada tangkapan</span></li>}
            {room.standings.map((r, i) => (
              <li key={r.username} className="fish-row"><span>{['🥇', '🥈', '🥉'][i] ?? `${i + 1}.`} {r.username}</span><span>{r.totalWeight.toFixed(1)} kg</span></li>
            ))}
          </ol>
          {room.players.length < 5 && <p className="muted">Hadiah hanya diberikan jika minimal 5 pemain.</p>}
          {reward !== null && reward > 0 && <p className="notice" role="status">Hadiah masuk: {reward} Coin Fish</p>}
          {reward === 0 && <p className="muted">Tidak ada hadiah untuk akunmu di turnamen ini.</p>}
          <p className="muted">Maksimal 3 hadiah per akun per hari.</p>
          <button type="button" className="btn btn-large" onClick={() => { remember(null); claimed.current = false; setReward(null); }}>Kembali</button>
        </>
      )}
    </Modal>
  );
}
