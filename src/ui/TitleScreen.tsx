import { Mascot } from './Mascot';

/**
 * Layar depan: judul, ilustrasi kampung dan empang, dan tombol Mulai. Tidak meminta login;
 * login baru muncul setelah "Mulai". Ilustrasinya SVG inline, jadi bekerja offline.
 */
export function TitleScreen({ onStart }: { onStart: () => void }) {
  return (
    <main className="title-screen">
      <div className="title-sky" aria-hidden="true">
        <span className="title-sun" />
        <span className="title-cloud c1" />
        <span className="title-cloud c2" />
        <span className="title-cloud c3" />
      </div>

      <svg className="title-art" viewBox="0 0 800 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        {/* Bukit jauh */}
        <path d="M0 230 Q120 150 260 215 T520 200 T800 225 V420 H0Z" fill="#8fc98a" />
        <path d="M0 270 Q160 205 330 260 T640 250 T800 270 V420 H0Z" fill="#6fb06a" />
        {/* Rumah kampung */}
        <rect x="150" y="230" width="150" height="110" fill="#f5deb3" />
        <path d="M136 236 L225 160 L314 236 Z" fill="#c0392b" />
        <rect x="200" y="290" width="36" height="50" fill="#6b4226" />
        <rect x="160" y="262" width="26" height="22" fill="#ffe38a" />
        <rect x="262" y="262" width="26" height="22" fill="#ffe38a" />
        <rect x="236" y="176" width="14" height="32" fill="#8d4e3a" />
        {/* Pohon */}
        <rect x="90" y="250" width="10" height="70" fill="#7a4d2a" />
        <circle cx="95" cy="235" r="40" fill="#3f8f3a" />
        <circle cx="72" cy="250" r="26" fill="#2f7a32" />
        <rect x="585" y="240" width="10" height="70" fill="#7a4d2a" />
        <circle cx="590" cy="225" r="46" fill="#3f8f3a" />
        <circle cx="620" cy="245" r="28" fill="#367f36" />
        {/* Empang dan dermaga */}
        <path d="M330 300 H800 V420 H330Z" fill="#2c7a8c" />
        <path d="M330 300 H800 V318 H330Z" fill="#6fd0e2" opacity="0.5" />
        <rect x="360" y="312" width="180" height="12" rx="3" fill="#8a5a30" />
        <rect x="372" y="324" width="6" height="30" fill="#5a4030" />
        <rect x="520" y="324" width="6" height="30" fill="#5a4030" />
        {/* Perahu */}
        <path d="M430 340 H540 L525 362 H445Z" fill="#a84330" />
        <rect x="455" y="330" width="60" height="6" fill="#7a4d2a" />
        {/* Lampu jalan */}
        <rect x="120" y="300" width="5" height="60" fill="#3a3a3a" />
        <circle cx="122" cy="296" r="9" fill="#fff1a8" />
      </svg>

      <div className="title-fish f1" aria-hidden="true">🐟</div>
      <div className="title-fish f2" aria-hidden="true">🐠</div>

      <section className="title-panel">
        <Mascot size={110} />
        <h1 className="title-logo">fishingKampung</h1>
        <p className="title-tagline">"Santai mancingnya, ngambek ikannya!"</p>
        <button type="button" className="btn btn-primary btn-large title-start" onClick={onStart}>
          Mulai Main
        </button>
        <ul className="title-steps" aria-label="Cara main">
          <li>Jalan di kampung, dekati Bang Ojek</li>
          <li>Pilih lokasi dan waktu (siang atau malam)</li>
          <li>Lempar, tunggu gigitan, lalu tarik</li>
        </ul>
        <p className="fine-print">Akun diperlukan untuk menyimpan progres di server.</p>
      </section>
    </main>
  );
}
