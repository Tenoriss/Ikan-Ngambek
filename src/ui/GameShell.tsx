import { useState } from 'react';
import { regenStamina, timeOfDayOf, type TimeOfDay } from '../game/state/playerState';
import type { GameController } from '../game/gameController';
import type { GameStore } from '../game/state/gameStore';
import type { InteractableId } from '../game/world/homeWorld';
import { LOCATIONS } from '../game/config/locations';
import type { LocationId } from '../game/types';
import type { AccountView } from '../shared/contracts';
import { useControllerSnapshot, useStoreState } from './hooks';
import { HomeView } from './HomeView';
import { FishingView, type FishingPanel } from './FishingView';
import { RumahMenu } from './RumahMenu';
import { OjekDialog } from './OjekDialog';
import { SleepOverlay, type SleepSession } from './SleepOverlay';
import { type SleepOption, type SleepOutcome } from '../game/state/sleep';
import { TravelMenu } from './TravelMenu';
import { TravelTransition } from './TravelTransition';
import { EquipmentModal } from './EquipmentModal';
import { InventoryModal } from './InventoryModal';
import { FishdexModal } from './FishdexModal';
import { ShopModal } from './ShopModal';
import { SettingsModal } from './SettingsModal';
import { ProfileModal } from './ProfileModal';
import { TournamentModal } from './TournamentModal';
import { useTournamentFishing } from './useTournamentFishing';
import { DevPanel } from './DevPanel';
import { usePresence, useCatchTelemetry, useSaleTelemetry } from './telemetry';

/**
 * Top-level game flow. Owns where the player is (home hub or a fishing location), the Ojek Pancing
 * trips between them, and which panel is open. Scenes are mounted only while active.
 */

type Mode = 'home' | 'fishing';
type Travel = { toward: 'fishing'; location: LocationId } | { toward: 'home' } | null;
type Panel = 'rumah' | 'karakter' | 'tas' | 'fishdex' | 'toko' | 'settings' | 'profil' | 'turnamen' | 'ojekDialog' | 'ojek' | 'dev' | null;

export function GameShell({
  controller,
  store,
  account,
  onReset,
  onLogout,
}: {
  controller: GameController;
  store: GameStore;
  account: AccountView;
  onReset: () => void;
  onLogout: () => void;
}) {
  const state = useStoreState(store);
  const snap = useControllerSnapshot(controller);
  const [mode, setMode] = useState<Mode>('home');
  const [spawn, setSpawn] = useState<'door' | 'ojek'>('door');
  const [travel, setTravel] = useState<Travel>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sleep, setSleep] = useState<SleepSession | null>(null);
  const locationId = controller.session.location;
  const roomId = usePresence(mode, locationId);
  useCatchTelemetry(snap.caught);
  useTournamentFishing(controller, locationId, snap.caught);
  useSaleTelemetry(store);
  const isDev = account.role === 'ADMIN';

  const fishingBusy = snap.phase !== 'idle' && snap.phase !== 'escaped' && snap.phase !== 'line_broken';
  const night = timeOfDayOf(state) === 'night';

  const handleInteract = (id: InteractableId) => {
    if (id === 'rumah') setPanel('rumah');
    else if (id === 'toko') setPanel('toko');
    else if (id === 'ojek') setPanel('ojekDialog');
  };

  const orderTrip = (location: LocationId, clock: TimeOfDay) => {
    // Waktu berangkat menentukan siang/malam untuk rumah dan lokasi memancing.
    controller.setTimeOfDay(clock);
    setPanel(null);
    setTravel({ toward: 'fishing', location });
  };

  /** Mulai tidur di kasur rumah. Stamina naik bertahap; hasil ditulis saat pemain bangun. */
  const sleepHere = (option: SleepOption) => {
    setSleep({
      option,
      startedAt: Date.now(),
      startStamina: regenStamina(state, Date.now()).stamina,
      clockBefore: timeOfDayOf(state),
    });
    setPanel(null);
  };

  const wakeUp = (outcome: SleepOutcome) => {
    controller.finishSleep({ clock: outcome.clock, stamina: outcome.stamina });
    setSleep(null);
    const pulih = `Stamina ${Math.floor(outcome.stamina)}.`;
    if (outcome.completed) setNotice(outcome.clock === 'day' ? `Pagi hari. ${pulih}` : `Sudah malam. ${pulih}`);
    else setNotice(`Kamu bangun lebih awal. ${pulih}`);
  };

  const goHome = () => {
    if (fishingBusy) return;
    setTravel({ toward: 'home' });
  };

  /** Called when the trip animation ends: the destination scene becomes active. */
  const finishTravel = () => {
    const t = travel;
    if (!t) return;
    if (t.toward === 'fishing') {
      try {
        controller.travel(t.location);
        setMode('fishing');
      } catch (e) {
        setNotice(e instanceof Error ? e.message : 'Perjalanan gagal.');
        setMode('home');
        setSpawn('ojek');
      }
    } else {
      setSpawn('ojek');
      setMode('home');
    }
    setTravel(null);
  };

  /** DEV teleport: server sudah memvalidasi dan mencatat; klien langsung pindah tanpa animasi ojek. */
  const devTeleport = (id: LocationId) => {
    if (fishingBusy) {
      setNotice('Selesaikan memancing dulu sebelum teleport.');
      return;
    }
    controller.teleport(id);
    setMode('fishing');
    setPanel(null);
  };

  const travelLabel = travel?.toward === 'fishing' ? LOCATIONS[travel.location].name : travel?.toward === 'home' ? 'Rumah' : '';
  const paused = panel !== null || travel !== null || sleep !== null;
  const openFishingPanel = (p: FishingPanel) => setPanel(p);

  return (
    <>
      {mode === 'home' ? (
        <HomeView
          key="home"
          state={state}
          spawn={spawn}
          paused={paused}
          onInteract={handleInteract}
          onOpen={(p) => setPanel(p)}
          onSettings={() => setPanel('settings')}
          night={night}
          onWalk={(seconds) => controller.drainWalk(seconds)}
        />
      ) : (
        <FishingView
          key="fishing"
          controller={controller}
          store={store}
          onOpen={openFishingPanel}
          night={night}
          isDev={isDev}
          onGoHome={goHome}
          onSettings={() => setPanel('settings')}
        />
      )}

      {sleep && <SleepOverlay session={sleep} onWake={wakeUp} />}

      {travel && <TravelTransition label={travelLabel} toward={travel.toward} onDone={finishTravel} />}

      {panel === 'rumah' && (
        <RumahMenu
          isDev={isDev}
          clock={timeOfDayOf(state)}
          stamina={regenStamina(state, Date.now()).stamina}
          onSleep={sleepHere}
          onOpen={(p) => setPanel(p)}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === 'karakter' && <EquipmentModal state={state} onClose={() => setPanel(null)} />}
      {panel === 'turnamen' && <TournamentModal state={state} store={store} isAdmin={account.role === 'ADMIN'} onClose={() => setPanel(null)} />}
      {panel === 'profil' && (
        <ProfileModal
          state={state}
          onClose={() => setPanel(null)}
          onOpenCharacter={() => setPanel('karakter')}
          onOpenSettings={() => setPanel('settings')}
          onLogout={onLogout}
        />
      )}
      {panel === 'tas' && <InventoryModal state={state} controller={controller} onClose={() => setPanel(null)} />}
      {panel === 'fishdex' && <FishdexModal state={state} onClose={() => setPanel(null)} />}
      {panel === 'toko' && <ShopModal state={state} controller={controller} onClose={() => setPanel(null)} />}
      {panel === 'settings' && <SettingsModal username={account.username} onReset={onReset} onLogout={onLogout} onClose={() => setPanel(null)} />}
      {panel === 'ojekDialog' && <OjekDialog onOrder={() => setPanel('ojek')} onClose={() => setPanel(null)} />}
      {panel === 'ojek' && <TravelMenu current={mode === 'fishing' ? locationId : null} clock={timeOfDayOf(state)} onOrder={orderTrip} onClose={() => setPanel(null)} />}
      {panel === 'dev' && isDev && (
        <DevPanel
          username={account.username}
          store={store}
          scene={mode}
          locationId={locationId}
          roomId={roomId}
          onTeleport={devTeleport}
          onClose={() => setPanel(null)}
        />
      )}

      {notice && (
        <div className="toast toast-alert global-toast" role="alert" onClick={() => setNotice(null)}>
          {notice}
        </div>
      )}
    </>
  );
}
