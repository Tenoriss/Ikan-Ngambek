import { useEffect, useMemo, useState } from 'react';
import { GameController } from './game/gameController';
import { GameStore } from './game/state/gameStore';
import { createNewPlayer, type PlayerState } from './game/state/playerState';
import { SAVE_KEY, getBrowserStorage, loadState, saveKeyFor, saveState, type KeyValueStorage } from './game/state/storage';
import { wibDayKey } from './game/state/dayKey';
import { AudioManager, AUDIO_SETTINGS_KEY, loadAudioSettings, type AudioSettings } from './audio/audioManager';
import { AuthScreen } from './ui/AuthScreen';
import { LandingPage } from './ui/LandingPage';
import { GameShell } from './ui/GameShell';
import { AudioContext } from './ui/audioContext';
import { api } from './api/client';
import type { AccountView, PublicConfig } from './shared/contracts';
import { applyRuntimeOverrides } from './game/config/runtimeOverrides';
import { claimPendingGrants } from './ui/syncGrants';

interface Session {
  store: GameStore;
  controller: GameController;
  saveKey: string;
}

const CONFIG_REFRESH_MS = 60_000;

/** Creates a store that persists every change to local storage. Failures are reported, not swallowed. */
function createSession(player: PlayerState, storage: KeyValueStorage | null, saveKey: string, onSaveError: (msg: string) => void): Session {
  const store = new GameStore(player);
  if (storage) {
    store.subscribe(() => {
      try {
        saveState(storage, store.getState(), saveKey);
      } catch {
        onSaveError('Penyimpanan lokal penuh atau diblokir. Progres terbaru mungkin tidak tersimpan.');
      }
    });
  }
  return { store, controller: new GameController({ store }), saveKey };
}

/** Loads this account's local save. A legacy (pre-account) save is migrated only if it belongs to the same name. */
function loadAccountSave(storage: KeyValueStorage | null, username: string): PlayerState | null {
  if (!storage) return null;
  const key = saveKeyFor(username);
  const own = loadState(storage, key);
  if (own) return own;
  const legacy = loadState(storage, SAVE_KEY);
  if (legacy && legacy.username.toLowerCase() === username.toLowerCase()) {
    saveState(storage, legacy, key);
    storage.removeItem(SAVE_KEY);
    return legacy;
  }
  return null;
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
  const [checking, setChecking] = useState(true);
  const [account, setAccount] = useState<AccountView | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** Halaman landing dulu; form login muncul setelah "Mulai Bermain". Pesan (mis. sesi habis) langsung ke login. */
  const [started, setStarted] = useState(false);

  const refreshConfig = () =>
    api
      .publicConfig()
      .then((c) => {
        applyRuntimeOverrides({ locations: c.locations, fish: c.fish });
        setConfig(c);
      })
      .catch(() => {
        /* tetap pakai konfigurasi bawaan kode jika server belum bisa dihubungi */
      });

  // Startup: the game always starts at the auth gate, then the home hub. Never directly in fishing.
  useEffect(() => {
    let cancelled = false;
    refreshConfig();
    api
      .me()
      .then((r) => {
        if (cancelled) return;
        setAccount(r.account);
      })
      .catch(() => {
        /* belum masuk: tampilkan layar autentikasi */
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    const timer = setInterval(refreshConfig, CONFIG_REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Build the game session for the signed-in account.
  useEffect(() => {
    if (!account) {
      setSession(null);
      return;
    }
    const now = Date.now();
    const saved = loadAccountSave(storage, account.username);
    const player = saved ?? createNewPlayer(account.username, now, wibDayKey(new Date(now)));
    if (!saved && storage) {
      try {
        saveState(storage, player, saveKeyFor(account.username));
      } catch {
        setSaveError('Penyimpanan lokal tidak tersedia. Progres tidak akan tersimpan.');
      }
    }
    const created = createSession(player, storage, saveKeyFor(account.username), setSaveError);
    setSession(created);
    claimPendingGrants(created.store).catch(() => {
      /* grant akan dicoba lagi saat masuk berikutnya */
    });
  }, [account, storage]);

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      /* sesi lokal tetap dibersihkan */
    }
    setSession(null);
    setAccount(null);
    setNotice(null);
  };

  /** Deletes the local save for this account (not audio preferences) and starts a fresh character. */
  const resetSave = () => {
    if (!account) return;
    try {
      storage?.removeItem(saveKeyFor(account.username));
    } catch {
      /* nothing else to clean up */
    }
    const now = Date.now();
    const player = createNewPlayer(account.username, now, wibDayKey(new Date(now)));
    setSession(createSession(player, storage, saveKeyFor(account.username), setSaveError));
  };

  const banner = config?.maintenance
    ? 'Server sedang dalam mode pemeliharaan. Hanya admin yang bisa masuk.'
    : config?.announcement || null;

  return (
    <AudioContext.Provider value={audio}>
      {saveError && (
        <div className="global-error" role="alert" onClick={() => setSaveError(null)}>
          {saveError}
        </div>
      )}
      {banner && session && <div className="announce-bar" role="status">{banner}</div>}
      {checking ? (
        <main className="login"><p className="tagline">Memuat…</p></main>
      ) : session && account ? (
        <GameShell
          key={account.id}
          controller={session.controller}
          store={session.store}
          account={account}
          onReset={resetSave}
          onLogout={logout}
        />
      ) : !started && !notice ? (
        <LandingPage onStart={() => setStarted(true)} />
      ) : (
        <AuthScreen
          notice={notice}
          onBack={() => setStarted(false)}
          registrationOpen={config?.registrationOpen ?? true}
          onAuthenticated={(acc) => {
            setNotice(null);
            setAccount(acc);
          }}
        />
      )}
    </AudioContext.Provider>
  );
}
