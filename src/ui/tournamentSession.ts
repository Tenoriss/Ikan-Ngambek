/**
 * Room turnamen yang sedang diikuti, disimpan di perangkat agar pemain yang putus koneksi
 * atau menutup layar bisa kembali ke room yang sama dengan skor yang sama.
 */
export interface SavedRoom {
  id: number;
  code: string;
}

export const SAVED_ROOM_KEY = 'fishingKampung:turnamen:room';

export function readSavedRoom(): SavedRoom | null {
  try {
    const raw = window.localStorage.getItem(SAVED_ROOM_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<SavedRoom>;
    return typeof v.id === 'number' && typeof v.code === 'string' ? { id: v.id, code: v.code } : null;
  } catch {
    return null;
  }
}

export function saveRoom(room: SavedRoom | null): void {
  if (room) window.localStorage.setItem(SAVED_ROOM_KEY, JSON.stringify({ id: room.id, code: room.code }));
  else window.localStorage.removeItem(SAVED_ROOM_KEY);
}
