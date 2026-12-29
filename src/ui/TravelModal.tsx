import { useState } from 'react';
import { Modal } from './Modal';
import type { GameController } from '../game/gameController';
import { LOCATIONS } from '../game/config/locations';
import type { LocationId } from '../game/types';
import { Mascot } from './Mascot';

/** Ojek Pancing: free transport between fishing locations. Only Empang is implemented in Phase 1. */
export function TravelModal({ current, controller, onClose }: { current: LocationId; controller: GameController; onClose: () => void }) {
  const [message, setMessage] = useState<string | null>(null);
  return (
    <Modal title="Ojek Pancing" onClose={onClose}>
      <div className="travel-head">
        <Mascot size={70} />
        <p>"Mau mancing di mana, Bos? Gratis kok, asal jangan ngambek di jalan."</p>
      </div>
      <ul className="location-list">
        {Object.values(LOCATIONS).map((loc) => {
          const here = loc.id === current;
          return (
            <li key={loc.id} className={`location-item ${loc.available ? '' : 'locked'}`}>
              <div>
                <strong>{loc.name}</strong>
                <div className="muted">{loc.tagline}</div>
              </div>
              {!loc.available ? (
                <span className="badge-line">Segera hadir</span>
              ) : here ? (
                <span className="badge-line">Kamu di sini</span>
              ) : (
                <button
                  type="button"
                  className="btn btn-small btn-primary"
                  onClick={() => {
                    try {
                      controller.travel(loc.id);
                      onClose();
                    } catch (e) {
                      setMessage(e instanceof Error ? e.message : 'Gagal pindah lokasi.');
                    }
                  }}
                >
                  Naik Ojek
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {message && <p className="notice" role="alert">{message}</p>}
    </Modal>
  );
}
