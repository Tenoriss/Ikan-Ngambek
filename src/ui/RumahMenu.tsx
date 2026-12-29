import { Modal } from './Modal';
import { sleepOptionsFor, type SleepOption } from '../game/state/sleep';
import type { TimeOfDay } from '../game/state/playerState';

/** Menu opened by entering the house: character, equipment, bag, Fishdex, and sleep. */
export function RumahMenu({
  onOpen,
  onClose,
  onSleep,
  isDev = false,
  clock = 'day',
  stamina,
}: {
  onOpen: (p: 'karakter' | 'tas' | 'fishdex' | 'dev') => void;
  onClose: () => void;
  onSleep: (option: SleepOption) => void;
  isDev?: boolean;
  clock?: TimeOfDay;
  stamina: number;
}) {
  const options = sleepOptionsFor(clock);
  return (
    <Modal title="Rumah" onClose={onClose}>
      <p className="muted">Rumahmu hangat dan rapi. Dari sini kamu bisa mengatur karakter, perlengkapan, dan hasil tangkapan.</p>
      <ul className="menu-list">
        <li><button type="button" className="menu-item" onClick={() => onOpen('karakter')}><strong>Karakter & Perlengkapan</strong><span className="muted">Lihat joran, umpan, dan kostum karakter.</span></button></li>
        <li><button type="button" className="menu-item" onClick={() => onOpen('tas')}><strong>Tas Ikan</strong><span className="muted">Pilih dan jual ikan hasil tangkapan.</span></button></li>
        <li><button type="button" className="menu-item" onClick={() => onOpen('fishdex')}><strong>Fishdex</strong><span className="muted">Lihat koleksi ikan yang sudah kamu temukan.</span></button></li>
        {isDev && (
          <li><button type="button" className="menu-item menu-dev" onClick={() => onOpen('dev')}><strong>🛠️ Karakter DEV</strong><span className="muted">Teleport, room hopping, spawn ikan, monitor server.</span></button></li>
        )}
      </ul>
      <h3>Tidur di kasur</h3>
      <p className="muted small">Stamina sekarang {Math.floor(stamina)}. Stamina pulih bertahap saat tidur, tidak langsung penuh.</p>
      <ul className="menu-list">
        {options.map((o) => (
          <li key={o.id}>
            <button type="button" className="menu-item" onClick={() => onSleep(o)}>
              <strong>{o.label}</strong>
              <span className="muted">{o.description}</span>
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
