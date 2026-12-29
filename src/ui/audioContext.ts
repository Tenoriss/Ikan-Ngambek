import { createContext, useContext } from 'react';
import type { AudioManager } from '../audio/audioManager';

export const AudioContext = createContext<AudioManager | null>(null);

export function useAudio(): AudioManager {
  const a = useContext(AudioContext);
  if (!a) throw new Error('AudioContext belum tersedia');
  return a;
}
