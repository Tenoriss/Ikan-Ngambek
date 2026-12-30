import { useEffect, useRef, useState } from 'react';
import { HomeScene } from '../game/render/HomeScene';
import { HOME_INTERACTABLES, HOME_WORLD, type InteractableId, type Vec2 } from '../game/world/homeWorld';
import { InputState } from '../game/input/inputState';
import { Joystick } from './Joystick';
import { TopHud } from './TopHud';
import type { PlayerState } from '../game/state/playerState';
import { regenStamina } from '../game/state/playerState';
import { useNow } from './hooks';

const ACTION_LABEL: Record<InteractableId, string> = {
  rumah: 'Masuk Rumah',
  toko: 'Belanja',
  ojek: 'Bicara',
};

export interface HomeViewProps {
  state: PlayerState;
  spawn: 'door' | 'ojek';
  paused: boolean;
  onInteract: (id: InteractableId) => void;
  onOpen: (panel: 'tas' | 'fishdex' | 'karakter' | 'profil' | 'turnamen') => void;
  onSettings: () => void;
  /** Waktu dalam game malam? Mengubah tampilan rumah. */
  night?: boolean;
  /** Detik berjalan di rumah, untuk menguras stamina. */
  onWalk?: (seconds: number) => void;
}

/**
 * Home hub screen: explore the village with joystick or keyboard, interact with buildings and NPCs.
 * No fishing UI is shown here.
 */
export function HomeView({ state, spawn, paused, onInteract, onOpen, onSettings, night = false, onWalk }: HomeViewProps) {
  const host = useRef<HTMLDivElement>(null);
  const input = useRef(new InputState());
  const pausedRef = useRef(paused);
  const nearbyRef = useRef<InteractableId | null>(null);
  const onInteractRef = useRef(onInteract);
  const [nearby, setNearby] = useState<InteractableId | null>(null);
  const now = useNow(1000);
  const stamina = Math.floor(regenStamina(state, now).stamina);

  useEffect(() => {
    pausedRef.current = paused;
    if (paused) input.current.setJoystick({ x: 0, y: 0 });
  }, [paused]);
  useEffect(() => {
    onInteractRef.current = onInteract;
  }, [onInteract]);
  const sceneRef = useRef<HomeScene | null>(null);
  const nightRef = useRef(night);
  const onWalkRef = useRef(onWalk);
  useEffect(() => {
    nightRef.current = night;
    sceneRef.current?.setNight(night);
  }, [night]);
  useEffect(() => {
    onWalkRef.current = onWalk;
  }, [onWalk]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const scene = new HomeScene({
      username: state.username,
      input: () => (pausedRef.current ? { x: 0, y: 0 } : input.current.axis()),
      onNearbyChange: (id) => {
        nearbyRef.current = id;
        setNearby(id);
      },
      onWalk: (seconds) => onWalkRef.current?.(seconds),
    });
    sceneRef.current = scene;
    scene.setNight(nightRef.current);
    scene.setSpawn(spawn === 'ojek' ? HOME_WORLD.spawnOjek : HOME_WORLD.spawnDoor);
    let cancelled = false;
    scene.mount(el).catch((err: unknown) => {
      if (!cancelled) console.error('Gagal memuat scene rumah', err);
    });
    const unbind = input.current.bindKeyboard(window, () => {
      if (pausedRef.current || !nearbyRef.current) return;
      onInteractRef.current(nearbyRef.current);
    });
    return () => {
      cancelled = true;
      unbind();
      sceneRef.current = null;
      scene.destroy();
    };
    // The scene is created once per visit to the home screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onJoy = (v: Vec2) => input.current.setJoystick(v);
  const actionLabel = nearby ? ACTION_LABEL[nearby] : null;
  const nearbyName = nearby ? HOME_INTERACTABLES.find((i) => i.id === nearby)?.label : null;

  return (
    <div className="game home">
      <div ref={host} className="pond-view" role="img" aria-label="Rumah pemancing dan lingkungan sekitarnya" />

      <TopHud username={state.username} place="Rumah" coins={state.coins} stamina={stamina} onSettings={onSettings} />

      <nav className="home-nav" aria-label="Menu rumah">
        <button type="button" className="chip-btn" onClick={() => onOpen('karakter')}>🧑 Karakter</button>
        <button type="button" className="chip-btn" onClick={() => onOpen('tas')}>🎒 Tas ({state.inventory.length})</button>
        <button type="button" className="chip-btn" onClick={() => onOpen('fishdex')}>📖 Fishdex</button>
        <button type="button" className="chip-btn" onClick={() => onOpen('profil')}>👤 Profil</button>
        <button type="button" className="chip-btn" onClick={() => onOpen('turnamen')}>🏆 Turnamen</button>
      </nav>

      <div className="hint-top">
        {stamina < 1
          ? 'Kamu kelelahan. Tidur di rumah untuk memulihkan stamina.'
          : nearbyName
            ? `Dekat ${nearbyName}. Tekan ${actionLabel} (E).`
            : night
              ? 'Malam di desa. Ojek Pancing masih ada di sebelah kanan.'
              : 'Jalan-jalan dulu. Ojek Pancing ada di sebelah kanan.'}
      </div>

      <div className="home-controls">
        <Joystick onChange={onJoy} />
        <button
          type="button"
          className={`interact-btn ${nearby ? 'ready' : ''}`}
          disabled={!nearby}
          onClick={() => nearby && onInteract(nearby)}
        >
          {actionLabel ?? 'Jalan'}
        </button>
      </div>
    </div>
  );
}
