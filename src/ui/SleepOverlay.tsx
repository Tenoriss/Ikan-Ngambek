import { useEffect, useRef } from 'react';
import { useNow } from './hooks';
import { sleepOutcome, sleepStaminaAt, type SleepOption, type SleepOutcome } from '../game/state/sleep';
import type { TimeOfDay } from '../game/state/playerState';

export interface SleepSession {
  option: SleepOption;
  startedAt: number;
  startStamina: number;
  clockBefore: TimeOfDay;
}

/**
 * Overlay saat tidur di rumah. Stamina naik bertahap dan waktu berjalan.
 * Selesai otomatis saat durasi habis, atau pemain bisa bangun kapan saja.
 */
export function SleepOverlay({ session, onWake }: { session: SleepSession; onWake: (outcome: SleepOutcome) => void }) {
  const now = useNow(250);
  const elapsed = Math.max(0, (now - session.startedAt) / 1000);
  const outcome = sleepOutcome(session.clockBefore, session.option, session.startStamina, elapsed);
  const progress = Math.min(1, elapsed / session.option.durationSec);
  const finished = useRef(false);

  // Bangun otomatis tepat saat durasi habis.
  useEffect(() => {
    if (outcome.completed && !finished.current) {
      finished.current = true;
      onWake(outcome);
    }
  });

  const wake = () => {
    if (finished.current) return;
    finished.current = true;
    onWake(outcome);
  };

  const timeLabel = outcome.clock === 'night' ? 'Malam' : 'Siang';
  const targetLabel = session.option.target === 'night' ? 'malam' : 'pagi';

  return (
    <div className="sleep-overlay" role="dialog" aria-modal="true" aria-label="Sedang tidur">
      <div className="sleep-card">
        <p className="sleep-zz" aria-hidden="true">Zzz</p>
        <h2>{session.option.label}</h2>
        <p className="muted">Sampai {targetLabel}. Kamu tidur di kasur rumah.</p>

        <div className="sleep-meter-label">
          <span>Waktu tidur</span>
          <span>{Math.floor(progress * 100)}%</span>
        </div>
        <div className="sleep-bar" aria-hidden="true">
          <div style={{ width: `${progress * 100}%` }} />
        </div>

        <div className="sleep-meter-label">
          <span>Stamina</span>
          <span>{Math.floor(sleepStaminaAt(session.startStamina, elapsed))} / 100</span>
        </div>
        <div className="sleep-bar stamina" aria-hidden="true">
          <div style={{ width: `${sleepStaminaAt(session.startStamina, elapsed)}%` }} />
        </div>

        <p className="sleep-clock">Di luar sekarang: {timeLabel}</p>
        <button type="button" className="btn btn-primary btn-large" onClick={wake}>
          Bangun sekarang
        </button>
        <p className="muted small">Bangun lebih awal: waktu tidak berganti dan stamina hanya sebagian.</p>
      </div>
    </div>
  );
}
