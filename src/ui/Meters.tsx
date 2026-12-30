import { useEffect, useState } from 'react';
import type { GameController } from '../game/gameController';
import { TUNING } from '../game/fishing/fishingMachine';
import { RARITIES } from '../game/config/rarity';
import { findAnySpecies } from '../game/config/tournamentSpecies';

/** Cast power meter. Sweet spot shows where a perfect landing happens. */
export function CastMeter({ controller }: { controller: GameController }) {
  const [power, setPower] = useState(0);
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      setPower(controller.session.current?.castPower ?? 0);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [controller]);
  return (
    <div className="meter cast-meter" aria-label="Kekuatan lemparan">
      <div className="meter-title">Kekuatan lemparan</div>
      <div className="cast-track">
        <div className="cast-sweet" style={{ left: `${TUNING.castSweetSpotMin * 100}%`, width: `${(TUNING.castSweetSpotMax - TUNING.castSweetSpotMin) * 100}%` }} />
        <div className="cast-needle" style={{ left: `${power * 100}%` }} />
      </div>
      <div className="meter-hint">Lepas saat jarum di zona emas</div>
    </div>
  );
}

/** Reel meter: tension gauge with safe band, catch progress, and escape warning. */
export function ReelMeter({ controller, night = false }: { controller: GameController; night?: boolean }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      setTick((t) => (t + 1) % 1_000_000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const m = controller.session.current;
  if (!m || !m.hooked) return null;
  const fish = findAnySpecies(m.hooked?.id ?? '');
  // Malam: ikan tidak dikenali sampai tertangkap. Nama asli tetap muncul di kartu hasil.
  const hidden = night;
  const tolerance = m.context.rod.tensionTolerance;
  const safeLo = TUNING.safeTensionMin;
  const safeHi = tolerance * 0.8;
  const danger = m.tension > tolerance * 0.85;
  const rarity = fish ? RARITIES[fish.rarity] : null;
  return (
    <div className="meter reel-meter" aria-label="Status tarikan">
      <div className="reel-head">
        <span className="reel-fish" style={{ color: rarity && !hidden ? `#${rarity.color.toString(16).padStart(6, '0')}` : undefined }}>
          {hidden ? 'Unknown' : (fish?.name ?? 'Ikan')}
        </span>
        <span className="reel-resist">Tarikan {hidden ? '?' : (fish?.resistance ?? 0)}</span>
      </div>
      <div className="reel-body">
        <div className="tension-track" aria-label={`Tegangan ${Math.round(m.tension)} dari 100`}>
          <div className="tension-safe" style={{ bottom: `${safeLo}%`, height: `${safeHi - safeLo}%` }} />
          <div className="tension-limit" style={{ bottom: `${tolerance}%` }} />
          <div className={`tension-fill ${danger ? 'danger' : ''}`} style={{ height: `${m.tension}%` }} />
        </div>
        <div className="reel-bars">
          <div className="bar-label">Tangkapan {Math.floor(m.progress)}%</div>
          <div className="bar"><div className="bar-fill progress" style={{ width: `${m.progress}%` }} /></div>
          <div className="bar-label">Ikan kabur {Math.floor(m.escapeMeter)}%</div>
          <div className="bar"><div className="bar-fill escape" style={{ width: `${m.escapeMeter}%` }} /></div>
          <div className="meter-hint">{danger ? 'Senar hampir putus! Lepas tombol.' : 'Jaga jarum di zona hijau.'}</div>
        </div>
      </div>
    </div>
  );
}
