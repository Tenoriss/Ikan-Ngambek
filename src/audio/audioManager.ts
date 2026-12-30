/**
 * Audio infrastructure (Part 20). The owner supplies the real audio files; until then every
 * reference is a placeholder path under public/audio/. Missing files fail silently.
 */

export const SFX = {
  uiClick: 'sfx/ui_click',
  cast: 'sfx/cast',
  splash: 'sfx/splash',
  bite: 'sfx/bite',
  reel: 'sfx/reel',
  snap: 'sfx/line_snap',
  catch: 'sfx/catch',
  rareCatch: 'sfx/rare_catch',
  coin: 'sfx/coin',
  error: 'sfx/error',
} as const;

export const MUSIC = {
  empang: 'music/empang',
} as const;

/** Ambience loop per lokasi: public/audio/ambience/<lokasi>.mp3. File yang belum ada dilewati diam-diam. */
export type AmbienceKey = `ambience/${string}`;
export const ambienceFor = (locationId: string): AmbienceKey => `ambience/${locationId}`;

export type SfxKey = (typeof SFX)[keyof typeof SFX];
export type MusicKey = (typeof MUSIC)[keyof typeof MUSIC];

export interface AudioSettings {
  muted: boolean;
  sfxVolume: number; // 0–1
  musicVolume: number; // 0–1
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = { muted: false, sfxVolume: 0.8, musicVolume: 0.5 };

export const AUDIO_SETTINGS_KEY = 'ikan-ngambek:audio:v1';

export interface AudioBackend {
  create(src: string): { volume: number; currentTime: number; loop: boolean; play(): Promise<void> | void; pause(): void; load?(): void; addEventListener?(type: string, cb: () => void): void };
}

const browserBackend: AudioBackend = {
  create: (src) => new Audio(src),
};

export class AudioManager {
  private settings: AudioSettings;
  private missing = new Set<string>();
  private music: ReturnType<AudioBackend['create']> | null = null;
  private musicKey: MusicKey | null = null;
  private ambience: ReturnType<AudioBackend['create']> | null = null;
  private ambienceKey: AmbienceKey | null = null;

  constructor(
    private readonly basePath = '/audio/',
    private readonly backend: AudioBackend | null = typeof Audio !== 'undefined' ? browserBackend : null,
    initial: AudioSettings = DEFAULT_AUDIO_SETTINGS,
    private readonly persist?: (settings: AudioSettings) => void,
  ) {
    this.settings = { ...initial };
  }

  getSettings(): AudioSettings {
    return this.settings;
  }

  setSettings(next: Partial<AudioSettings>): void {
    this.settings = { ...this.settings, ...next };
    if (this.music) {
      this.music.volume = this.settings.muted ? 0 : this.settings.musicVolume;
    }
    if (this.ambience) this.ambience.volume = this.ambienceVolume();
    this.persist?.(this.settings);
  }

  private url(key: string): string {
    return `${this.basePath}${key}.mp3`;
  }

  playSfx(key: SfxKey): void {
    if (!this.backend || this.settings.muted || this.missing.has(key)) return;
    try {
      const a = this.backend.create(this.url(key));
      a.volume = this.settings.sfxVolume;
      const p = a.play();
      if (p && typeof (p as Promise<void>).catch === 'function') {
        (p as Promise<void>).catch(() => this.missing.add(key));
      }
    } catch {
      this.missing.add(key);
    }
  }

  playMusic(key: MusicKey): void {
    if (!this.backend || this.musicKey === key) return;
    this.stopMusic();
    this.musicKey = key;
    try {
      const m = this.backend.create(this.url(key));
      m.loop = true;
      m.volume = this.settings.muted ? 0 : this.settings.musicVolume;
      this.music = m;
      const p = m.play();
      if (p && typeof (p as Promise<void>).catch === 'function') (p as Promise<void>).catch(() => undefined);
    } catch {
      this.music = null;
    }
  }

  /** Ambience ikut volume musik (sedikit lebih pelan agar tidak menutupi efek). */
  private ambienceVolume(): number {
    return this.settings.muted ? 0 : this.settings.musicVolume * 0.6;
  }

  playAmbience(key: AmbienceKey): void {
    if (!this.backend || this.ambienceKey === key) return;
    this.stopAmbience();
    this.ambienceKey = key;
    try {
      const a = this.backend.create(this.url(key));
      a.loop = true;
      a.volume = this.ambienceVolume();
      this.ambience = a;
      const p = a.play();
      if (p && typeof (p as Promise<void>).catch === 'function') (p as Promise<void>).catch(() => undefined);
    } catch {
      this.ambience = null;
    }
  }

  stopAmbience(): void {
    this.ambience?.pause();
    this.ambience = null;
    this.ambienceKey = null;
  }

  stopMusic(): void {
    this.music?.pause();
    this.music = null;
    this.musicKey = null;
  }
}

export function loadAudioSettings(storage: { getItem(k: string): string | null } | null): AudioSettings {
  try {
    const raw = storage?.getItem(AUDIO_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_AUDIO_SETTINGS };
    const v = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      muted: typeof v.muted === 'boolean' ? v.muted : DEFAULT_AUDIO_SETTINGS.muted,
      sfxVolume: clamp01(v.sfxVolume, DEFAULT_AUDIO_SETTINGS.sfxVolume),
      musicVolume: clamp01(v.musicVolume, DEFAULT_AUDIO_SETTINGS.musicVolume),
    };
  } catch {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
}

function clamp01(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;
}
