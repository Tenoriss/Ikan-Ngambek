import { badRequest } from './errors';

/** Validator kecil. Setiap input dari klien diperiksa tipe dan rentangnya sebelum dipakai. */
export function asObject(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw badRequest('Body harus berupa objek JSON');
  return value as Record<string, unknown>;
}

export function asString(value: unknown, name: string, min: number, max: number): string {
  if (typeof value !== 'string') throw badRequest(`${name} harus berupa teks`);
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) throw badRequest(`${name} harus ${min}–${max} karakter`);
  return trimmed;
}

export function asNumber(value: unknown, name: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw badRequest(`${name} harus berupa angka`);
  if (value < min || value > max) throw badRequest(`${name} harus di antara ${min} dan ${max}`);
  return value;
}

export function asInt(value: unknown, name: string, min: number, max: number): number {
  const n = asNumber(value, name, min, max);
  if (!Number.isInteger(n)) throw badRequest(`${name} harus bilangan bulat`);
  return n;
}

export function asBoolean(value: unknown, name: string): boolean {
  if (typeof value !== 'boolean') throw badRequest(`${name} harus true atau false`);
  return value;
}

export function asOneOf<T extends string>(value: unknown, name: string, options: readonly T[]): T {
  if (typeof value !== 'string' || !options.includes(value as T)) throw badRequest(`${name} tidak valid`);
  return value as T;
}

export function asDate(value: unknown, name: string): Date {
  if (typeof value !== 'string') throw badRequest(`${name} harus berupa tanggal ISO`);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw badRequest(`${name} tidak valid`);
  return d;
}
