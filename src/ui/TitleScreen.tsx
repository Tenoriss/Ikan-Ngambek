import { Mascot } from './Mascot';

type StepKind = 'walk' | 'time' | 'hook';

/** Ikon garis sederhana, dibuat dengan SVG agar tampil sama di semua perangkat. */
function StepIcon({ kind }: { kind: StepKind }) {
  return (
    <svg className="step-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {kind === 'walk' && (
        <>
          <path d="M12 21s-6-5.6-6-10.5a6 6 0 0 1 12 0C18 15.4 12 21 12 21z" />
          <circle cx="12" cy="10.5" r="2.2" />
        </>
      )}
      {kind === 'time' && (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7.5V12l3 2" />
        </>
      )}
      {kind === 'hook' && (
        <>
          <path d="M4 12c2.5-4.5 8.5-5.5 12-2.5L20 7v10l-4-2.5C12.5 17.5 6.5 16.5 4 12z" />
          <circle cx="8.5" cy="11" r="0.9" />
        </>
      )}
    </svg>
  );
}

/**
 * Layar depan: judul, ilustrasi kampung dan empang, dan tombol Mulai. Tidak meminta login;
 * login baru muncul setelah "Mulai". Ilustrasinya SVG inline, jadi bekerja offline.
 */
export function TitleScreen({ onStart }: { onStart: () => void }) {
  return (
    <main className="title-screen" style={{ backgroundImage: "url(/title/title-bg.png)" }}>
      <section className="title-panel">
        <Mascot size={110} />
        <h1 className="title-logo">fishingKampung</h1>
        <p className="title-tagline">"Santai mancingnya, ngambek ikannya!"</p>
        <button type="button" className="btn btn-primary btn-large title-start" onClick={onStart}>
          Mulai Main
        </button>
        <ul className="title-steps" aria-label="Cara main">
          <li>
            <StepIcon kind="walk" />
            <span>Jalan di kampung, dekati Bang Ojek</span>
          </li>
          <li>
            <StepIcon kind="time" />
            <span>Pilih lokasi dan waktu (siang atau malam)</span>
          </li>
          <li>
            <StepIcon kind="hook" />
            <span>Lempar, tunggu gigitan, lalu tarik</span>
          </li>
        </ul>
        <p className="fine-print">Akun diperlukan untuk menyimpan progres di server.</p>
      </section>
    </main>
  );
}
