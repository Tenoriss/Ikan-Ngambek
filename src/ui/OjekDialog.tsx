import { Mascot } from './Mascot';

/** Short conversation with the Ojek Pancing driver, then the trip menu opens. */
export function OjekDialog({ onOrder, onClose }: { onOrder: () => void; onClose: () => void }) {
  return (
    <div className="overlay dialog-overlay" role="dialog" aria-modal="true" aria-label="Bang Ojek">
      <section className="dialog-card">
        <div className="dialog-speaker">
          <Mascot size={54} />
          <strong>Bang Ojek</strong>
        </div>
        <p className="dialog-text">
          "Mau mancing ke mana, Bos? Gratis kok, asal jangan ngambek di jalan!"
        </p>
        <div className="row-gap">
          <button type="button" className="btn btn-primary" onClick={onOrder} autoFocus>Pesan Ojek Pancing</button>
          <button type="button" className="btn" onClick={onClose}>Nanti saja</button>
        </div>
      </section>
    </div>
  );
}
