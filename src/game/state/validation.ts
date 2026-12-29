/** Username rules: 3–16 characters, letters, digits and underscore. Unique checks belong to the backend (Phase 4). */
export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,16}$/;

export function validateUsername(raw: string): { ok: true; value: string } | { ok: false; message: string } {
  const value = raw.trim();
  if (value.length < 3) return { ok: false, message: 'Nama minimal 3 karakter.' };
  if (value.length > 16) return { ok: false, message: 'Nama maksimal 16 karakter.' };
  if (!USERNAME_PATTERN.test(value)) return { ok: false, message: 'Gunakan huruf, angka, atau garis bawah.' };
  return { ok: true, value };
}
