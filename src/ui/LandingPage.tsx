import { Mascot } from './Mascot';

/**
 * Halaman depan publik: tampil sebelum login/registrasi. Tidak meminta akun.
 * "Mulai Bermain" membuka form login (AuthScreen) di App; "Jelajahi Game" menggulir ke fitur.
 */
const FEATURES: { title: string; text: string; image: string }[] = [
  { title: 'Eksplorasi Dunia', text: 'Jelajahi berbagai lokasi memancing yang unik.', image: 'feature-explore.png' },
  { title: 'Koleksi Ikan', text: 'Temukan ikan dari Common hingga Mythical dan lengkapi Fishdex.', image: 'feature-collection.png' },
  { title: 'Multiplayer', text: 'Bertemu pemain lain dan memancing bersama.', image: 'feature-multiplayer.png' },
  { title: 'Turnamen', text: 'Ikuti kompetisi memancing dan raih hadiah.', image: 'feature-tournament.png' },
  { title: 'Kustomisasi', text: 'Atur karakter, pakaian, perlengkapan, dan penampilan.', image: 'feature-custom.png' },
];

export function LandingPage({ onStart }: { onStart: () => void }) {
  const scrollToFeatures = () => {
    document.getElementById('fitur')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="landing">
      <header className="landing-hero" style={{ backgroundImage: 'url(/assets/landing/hero.png)' }}>
        <div className="landing-hero-inner">
          <div className="landing-brand">
            <Mascot size={70} />
            <h1 className="landing-logo">fishingKampung</h1>
          </div>
          <p className="landing-tagline">Lempar Pancing, Cari Rezeki, Jangan Sampai Ikan Ngambek!</p>
          <p className="landing-desc">
            Jelajahi berbagai lokasi, temukan ikan langka, kumpulkan koleksi, dan tantang teman-temanmu dalam petualangan
            memancing yang penuh kejutan.
          </p>
          <div className="landing-cta">
            <button type="button" className="btn btn-primary btn-large" onClick={onStart}>
              MULAI BERMAIN
            </button>
            <button type="button" className="btn btn-large landing-secondary" onClick={scrollToFeatures}>
              JELAJAHI GAME
            </button>
          </div>
        </div>
      </header>

      <section id="fitur" className="landing-features" aria-labelledby="fitur-judul">
        <h2 id="fitur-judul" className="landing-section-title">Apa yang bisa kamu lakukan?</h2>
        <ul className="feature-grid">
          {FEATURES.map((f) => (
            <li key={f.title} className="feature-card">
              <img src={`/assets/landing/${f.image}`} alt="" loading="lazy" className="feature-img" />
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <footer className="landing-footer">
        <p>Siap mancing? Akun diperlukan untuk menyimpan progres di server.</p>
        <button type="button" className="btn btn-primary btn-large" onClick={onStart}>
          MULAI BERMAIN
        </button>
      </footer>
    </div>
  );
}
