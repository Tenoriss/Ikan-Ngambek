import { useState } from 'react';
import type { PlayerState } from '../game/state/playerState';
import { Modal } from './Modal';

/**
 * Layar turnamen (tahap UI). Semua data di sini CONTOH: turnamen belum lewat server.
 * Aturan yang ditampilkan mengikuti brief: 2–20 pemain, 5–7 menit, nilai dari total berat,
 * seri dimenangkan ikan terberat, hadiah 500/350/150 hanya jika minimal 5 pemain.
 * Aksi nyata (buat room, gabung, hadiah) belum berfungsi sampai server turnamen dibuat.
 */
type Screen = 'lobby' | 'waiting' | 'play' | 'result';

const SAMPLE_PLAYERS = ['Pemain_Uji', 'Aten_01', 'Sari_Kampung', 'Joko_7'];
const SAMPLE_RANK = [
  { name: 'Aten_01', kg: 4.8 },
  { name: 'Pemain_Uji', kg: 3.1 },
  { name: 'Sari_Kampung', kg: 2.6 },
  { name: 'Joko_7', kg: 1.2 },
];

export function TournamentModal({ state, onClose }: { state: PlayerState; onClose: () => void }) {
  const [screen, setScreen] = useState<Screen>('lobby');
  const [code, setCode] = useState('');

  return (
    <Modal title="Turnamen" onClose={onClose}>
      <p className="notice" role="note">Tampilan contoh. Turnamen belum tersambung ke server, jadi aksi di sini belum menyimpan apa pun.</p>

      {screen === 'lobby' && (
        <>
          <h3>Gabung dengan kode room</h3>
          <div className="toolbar">
            <input
              aria-label="Kode room"
              maxLength={6}
              value={code}
              placeholder="contoh: KMP7QX"
              onChange={(e) => setCode(e.target.value.toUpperCase())}
            />
            <button type="button" className="btn btn-primary" disabled={code.length < 4} onClick={() => setScreen('waiting')}>Gabung</button>
          </div>
          <h3>Jadi admin turnamen</h3>
          <p className="muted">Biaya 1000 Coin Fish. Admin memilih lokasi dan mendapat kode room. Coin kembali jika dibatalkan sebelum mulai atau jika server bermasalah.</p>
          <p className="muted">Saldo kamu: {state.coins} Coin Fish.</p>
          <button type="button" className="btn btn-large" disabled>Buat turnamen (belum tersedia)</button>
          <button type="button" className="btn btn-large" style={{ marginTop: 8 }} onClick={() => setScreen('play')}>Lihat contoh layar main</button>
          <button type="button" className="btn btn-large" style={{ marginTop: 8 }} onClick={() => setScreen('result')}>Lihat contoh hasil akhir</button>
        </>
      )}

      {screen === 'waiting' && (
        <>
          <h3>Ruang tunggu · kode {code || 'KMP7QX'}</h3>
          <p className="muted">Pemain {SAMPLE_PLAYERS.length} dari 2–20. Turnamen mulai setelah admin menekan mulai.</p>
          <ul className="fish-list">
            {SAMPLE_PLAYERS.map((p) => <li key={p} className="fish-row"><span>{p}</span></li>)}
          </ul>
          <button type="button" className="btn btn-large" onClick={() => setScreen('play')}>Mulai (contoh)</button>
          <button type="button" className="btn btn-large" style={{ marginTop: 8 }} onClick={() => setScreen('lobby')}>Keluar ruang</button>
        </>
      )}

      {screen === 'play' && (
        <>
          <h3>Sedang main · sisa 05:00</h3>
          <p className="muted">Peringkat dari total berat ikan. Ikan turnamen tidak bisa dijual.</p>
          <ol className="fish-list">
            {SAMPLE_RANK.map((r) => <li key={r.name} className="fish-row"><span>{r.name}</span><span>{r.kg.toFixed(1)} kg</span></li>)}
          </ol>
          <button type="button" className="btn btn-large" onClick={() => setScreen('result')}>Akhiri (contoh)</button>
        </>
      )}

      {screen === 'result' && (
        <>
          <h3>Hasil akhir</h3>
          <ol className="fish-list">
            <li className="fish-row"><span>🥇 Aten_01</span><span>500 Coin</span></li>
            <li className="fish-row"><span>🥈 Pemain_Uji</span><span>350 Coin</span></li>
            <li className="fish-row"><span>🥉 Sari_Kampung</span><span>150 Coin</span></li>
          </ol>
          <p className="muted">Hadiah hanya diberikan jika minimal 5 pemain, dan maksimal 3 kali per akun per hari.</p>
          <button type="button" className="btn btn-large" onClick={() => setScreen('lobby')}>Kembali</button>
        </>
      )}
    </Modal>
  );
}
