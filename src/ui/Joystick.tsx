import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { Vec2 } from '../game/world/homeWorld';

/** Virtual joystick for touch screens. Reports a movement axis in [-1, 1]. */
export function Joystick({ onChange }: { onChange: (v: Vec2) => void }) {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState<Vec2>({ x: 0, y: 0 });
  const RADIUS = 50;

  const update = (e: ReactPointerEvent) => {
    const el = base.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const len = Math.hypot(dx, dy);
    if (len > RADIUS) {
      dx = (dx / len) * RADIUS;
      dy = (dy / len) * RADIUS;
    }
    const v = { x: dx / RADIUS, y: dy / RADIUS };
    const dead = Math.hypot(v.x, v.y) < 0.12 ? { x: 0, y: 0 } : v;
    setKnob({ x: dx, y: dy });
    onChange(dead);
  };

  const end = () => {
    setKnob({ x: 0, y: 0 });
    onChange({ x: 0, y: 0 });
  };

  return (
    <div
      ref={base}
      className="joystick"
      role="application"
      aria-label="Joystick gerak. Geser untuk berjalan."
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        update(e);
      }}
      onPointerMove={(e) => {
        if (e.buttons || e.pointerType === 'touch') update(e);
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      <div className="joystick-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
    </div>
  );
}
