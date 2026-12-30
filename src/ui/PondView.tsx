import { useEffect, useRef } from 'react';
import { PondScene } from '../game/render/PondScene';
import type { GameController } from '../game/gameController';
import { ambienceFor } from '../audio/audioManager';
import { useAudio } from './audioContext';

/** Hosts the PixiJS canvas and connects it to the controller (frame ticks and session events). */
export function PondView({ controller, night = false }: { controller: GameController; night?: boolean }) {
  const nightRef = useRef(night);
  const sceneRef = useRef<PondScene | null>(null);
  useEffect(() => {
    nightRef.current = night;
    sceneRef.current?.setNight(night);
  }, [night]);
  const ref = useRef<HTMLDivElement>(null);
  const audio = useAudio();
  // Ambience lokasi (loop) selama berada di area memancing; berhenti saat keluar.
  useEffect(() => {
    audio.playAmbience(ambienceFor('empang'));
    return () => audio.stopAmbience();
  }, [audio]);

  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const scene = new PondScene('empang', () => controller.session.current);
    sceneRef.current = scene;
    scene.setNight(nightRef.current);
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
      sceneRef.current = null;
      scene.destroy();
    };
  }, [controller]);

  return <div ref={ref} className="pond-view" aria-label="Area memancing Empang" role="img" />;
}
