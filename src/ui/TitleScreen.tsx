import { Mascot } from './Mascot';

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
          <li>Jalan di kampung, dekati Bang Ojek</li>
          <li>Pilih lokasi dan waktu (siang atau malam)</li>
          <li>Lempar, tunggu gigitan, lalu tarik</li>
        </ul>
        <p className="fine-print">Akun diperlukan untuk menyimpan progres di server.</p>
      </section>
    </main>
  );
}
