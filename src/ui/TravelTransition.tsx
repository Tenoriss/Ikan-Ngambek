import { useEffect, useRef } from 'react';
import { MotorbikeIcon } from './MotorbikeIcon';

export const TRAVEL_DURATION_MS = 2800;

/**
 * Full-screen trip animation: the motorbike rides along a road while the scene changes behind it.
 * Calls onDone when the trip is over so the caller can switch scenes.
 */
export function TravelTransition({ label, toward, onDone }: { label: string; toward: 'fishing' | 'home'; onDone: () => void }) {
  // Keep the latest callback without restarting the timer on every parent render.
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    const t = setTimeout(() => doneRef.current(), TRAVEL_DURATION_MS);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className={`travel-transition ${toward}`} role="status" aria-live="assertive">
      <div className="travel-sky" />
      <div className="travel-hills" />
      <div className="travel-road">
        <div className="travel-stripes" />
      </div>
      <div className="travel-bike"><MotorbikeIcon width={240} /></div>
      <div className="travel-caption">
        <p>{toward === 'fishing' ? 'Menuju' : 'Pulang ke'} <strong>{label}</strong></p>
        <div className="travel-progress"><div style={{ animationDuration: `${TRAVEL_DURATION_MS}ms` }} /></div>
      </div>
    </div>
  );
}
