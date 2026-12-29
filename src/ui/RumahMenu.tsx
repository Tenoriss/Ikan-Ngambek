import { Modal } from './Modal';

/** Menu opened by entering the house: character, equipment, bag and Fishdex. */
export function RumahMenu({
  onOpen,
  onClose,
  onSleep,
  isDev = false,
  night = false,
  stamina,
}: {
  onOpen: (p: 'karakter' | 'tas' | 'fishdex' | 'dev') => void;
  onClose: () => void;
  onSleep: () => void;
  isDev?: boolean;
  night?: boolean;
  stamina: number;
}) {
  return (
    <Modal title="Rumah" onClose={onClose}>
      <p className="muted">Rumahmu hangat dan rapi. Dari sini kamu bisa mengatur karakter, perlengkapan, dan hasil tangkapan.</p>
      <ul className="menu-list">
        <li><button type="button" className="menu-item" onClick={() => onOpen('karakter')}><strong>Karakter & Perlengkapan</strong><span className="muted">Lihat joran, umpan, dan kostum karakter.</span></button></li>
        <li><button type="button" className="menu-item" onClick={() => onOpen('tas')}><strong>Tas Ikan</strong><span className="muted">Pilih dan jual ikan hasil tangkapan.</span></button></li>
        <li>
          <button type="button" className="menu-item" onClick={onSleep}>
            <strong>Tidur di kasur</strong>
            <span className="muted">
              {night ? 'Sudah malam. ' : ''}Stamina pulih penuh (sekarang {Math.floor(stamina)}) dan hari berganti pagi.
            </span>
          </button>
        </li>
        <li><button type="button" className="menu-item" onClick={() => onOpen('fishdex')}><strong>Fishdex</strong><span className="muted">Lihat koleksi ikan yang sudah kamu temukan.</span></button></li>
        {isDev && (
          <li><button type="button" className="menu-item menu-dev" onClick={() => onOpen('dev')}><strong>🛠️ Karakter DEV</strong><span className="muted">Teleport, room hopping, spawn ikan, monitor server.</span></button></li>
        )}
      </ul>
    </Modal>
  );
}
