import { useMemo, useState } from 'react';
import { GameController } from './game/gameController';
import { GameStore } from './game/state/gameStore';
import { createNewPlayer, type PlayerState } from './game/state/playerState';
import { SAVE_KEY, getBrowserStorage, loadState, saveState, type KeyValueStorage } from './game/state/storage';
import { wibDayKey } from './game/state/dayKey';
import { AudioManager, AUDIO_SETTINGS_KEY, loadAudioSettings, type AudioSettings } from './audio/audioManager';
import { LoginScreen } from './ui/LoginScreen';
import { GameScreen } from './ui/GameScreen';
import { AudioContext } from './ui/audioContext';

interface Session {
  store: GameStore;
  controller: GameController;
}

/** Creates a store that persists every change to local storage. Failures are reported, not swallowed. */
function createSession(player: PlayerState, storage: KeyValueStorage | null, onSaveError: (msg: string) => void): Session {
  const store = new GameStore(player);
  if (storage) {
    store.subscribe(() => {
      try {
        saveState(storage, store.getState());
      } catch {
        onSaveError('Penyimpanan lokal penuh atau diblokir. Progres terbaru mungkin tidak tersimpan.');
      }
    });
  }
  return { store, controller: new GameController({ store }) };
}

export function App() {
  const storage = useMemo(() => getBrowserStorage(), []);
  const audio = useMemo(
    () =>
      new AudioManager('/audio/', undefined, loadAudioSettings(storage), (s: AudioSettings) => {
        try {
          storage?.setItem(AUDIO_SETTINGS_KEY, JSON.stringify(s));
        } catch {
          /* audio preferences are non-critical */
        }
      }),
    [storage],
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(() => {
    const saved = storage ? loadState(storage) : null;
    return saved ? createSession(saved, storage, setSaveError) : null;
  });

  const start = (username: string) => {
    const now = Date.now();
    const player = createNewPlayer(username, now, wibDayKey(new Date(now)));
    try {
      if (storage) saveState(storage, player);
    } catch {
      setSaveError('Penyimpanan lokal tidak tersedia. Progres tidak akan tersimpan.');
    }
    setSession(createSession(player, storage, setSaveError));
  };

  /** Deletes the local game save (not audio preferences). */
  const resetSave = () => {
    try {
      storage?.removeItem(SAVE_KEY);
    } catch {
      /* nothing else to clean up */
    }
    setSession(null);
  };

  return (
    <AudioContext.Provider value={audio}>
      {saveError && (
        <div className="global-error" role="alert" onClick={() => setSaveError(null)}>
          {saveError}
        </div>
      )}
      {session ? (
        <GameScreen controller={session.controller} store={session.store} onReset={resetSave} />
      ) : (
        <LoginScreen onStart={start} />
      )}
    </AudioContext.Provider>
  );
}
