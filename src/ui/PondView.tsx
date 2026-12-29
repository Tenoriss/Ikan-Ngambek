import { useEffect, useRef } from 'react';
import { PondScene } from '../game/render/PondScene';
import type { GameController } from '../game/gameController';

/** Hosts the PixiJS canvas and connects it to the controller (frame ticks and session events). */
export function PondView({ controller }: { controller: GameController }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const scene = new PondScene('empang', () => controller.session.current);
    scene.setFrameListener((dt) => controller.tick(dt));
    controller.setEventListener((e) => scene.handleEvent(e));
    let cancelled = false;
    scene.mount(host).catch((err: unknown) => {
      if (!cancelled) console.error('Gagal memuat scene Pixi', err);
    });
    return () => {
      cancelled = true;
      controller.setEventListener(undefined);
      scene.setFrameListener(undefined);
      scene.destroy();
    };
  }, [controller]);

  return <div ref={ref} className="pond-view" aria-label="Area memancing Empang" role="img" />;
}
