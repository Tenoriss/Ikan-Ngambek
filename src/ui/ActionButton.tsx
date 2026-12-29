import { useEffect, type PointerEvent as ReactPointerEvent } from 'react';
import type { GameController } from '../game/gameController';
import { useAudio } from './audioContext';

const LABELS: Record<string, { label: string; sub: string }> = {
  idle: { label: 'LEMPAR', sub: 'Tahan, lepas' },
  casting: { label: 'LEPAS!', sub: 'Pas di zona emas' },
  waiting: { label: 'TUNGGU', sub: 'Lihat bobber' },
  bite: { label: 'TARIK!', sub: 'Tekan sekarang' },
  reeling: { label: 'ULUR', sub: 'Tahan = tarik' },
  caught: { label: 'LEMPAR', sub: '' },
  escaped: { label: 'LEMPAR', sub: '' },
  line_broken: { label: 'LEMPAR', sub: '' },
};

/**
 * The single big action button. Pointer down/up map to press/release, which drive the cast
 * meter, the bite tap, and the hold-to-reel mechanic. Space bar does the same on desktop.
 */
export function ActionButton({ controller, phase, disabled }: { controller: GameController; phase: string; disabled: boolean }) {
  const audio = useAudio();
  const info = LABELS[phase] ?? LABELS.idle;
  const active = phase === 'bite' || phase === 'reeling' || phase === 'casting';

  useEffect(() => {
    const isEditable = (t: EventTarget | null) => t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    const down = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || isEditable(e.target) || disabled) return;
      if (document.querySelector('.overlay')) return;
      e.preventDefault();
      controller.press();
    };
    const up = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || isEditable(e.target)) return;
      if (document.querySelector('.overlay')) return;
      e.preventDefault();
      controller.release();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [controller, disabled]);

  const onDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (phase === 'idle' || phase === 'escaped' || phase === 'line_broken') audio.playSfx('sfx/ui_click');
    controller.press();
  };
  const onUp = () => controller.release();

  return (
    <button
      type="button"
      className={`action-btn phase-${phase} ${active ? 'is-active' : ''}`}
      disabled={disabled}
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onLostPointerCapture={onUp}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="action-label">{info.label}</span>
      {info.sub && <span className="action-sub">{info.sub}</span>}
    </button>
  );
}
