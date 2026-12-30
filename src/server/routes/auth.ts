import { DUMMY_HASH_PROMISE, hashPassword, verifyPassword } from '../auth/password';
import { createSession, deleteSession, hashToken } from '../auth/sessions';
import { sessionCookie, type HandlerResult } from '../http/app';
import { HttpError, badRequest } from '../http/errors';
import { asString } from '../http/validate';
import { getSettings } from '../services/settings';
import { activeEvents } from '../services/events';
import { loadOverrides, effectiveFishEnabled, effectiveLocationAvailable } from '../services/catalog';
import { FISH_SPECIES } from '../../game/config/fish';
import { LOCATION_ORDER } from '../../game/config/locations';
import { PASSWORD_MAX, PASSWORD_MIN, SESSION_TTL_DAYS, USERNAME_PATTERN, type PublicConfig } from '../../shared/contracts';
import { recordAudit } from '../services/audit';
import type { RouteDef, RouteDeps } from './index';

const MAX_AGE = SESSION_TTL_DAYS * 24 * 3600;

function isUniqueViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && ((err as { code?: string }).code === '23505' || /duplicate key/i.test(String((err as Error).message)));
}

export function authRoutes({ db, config, limiter }: RouteDeps): RouteDef[] {
  return [
    {
      method: 'POST' as const,
      path: '/api/auth/register',
      access: 'public' as const,
      handler: async ({ body, ip, userAgent }): Promise<HandlerResult> => {
        const settings = await getSettings(db);
        if (!settings.registrationOpen) throw new HttpError(403, 'registration_closed', 'Pendaftaran akun sedang ditutup');
        const username = asString(body.username, 'Nama pemancing', 3, 16);
        if (!USERNAME_PATTERN.test(username)) throw badRequest('Nama hanya boleh huruf, angka, atau garis bawah');
        const password = typeof body.password === 'string' ? body.password : '';
        if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
          throw badRequest(`Kata sandi harus ${PASSWORD_MIN}–${PASSWORD_MAX} karakter`);
        }
        const hash = await hashPassword(password);
        let account: { id: number; username: string; role: 'PLAYER' | 'ADMIN' };
        try {
          const rows = await db.query<{ id: number; username: string; role: 'PLAYER' | 'ADMIN' }>(
            "INSERT INTO accounts (username, password_hash, role) VALUES ($1, $2, 'PLAYER') RETURNING id, username, role",
            [username, hash],
          );
          account = rows[0];
        } catch (err) {
          if (isUniqueViolation(err)) throw new HttpError(409, 'username_taken', 'Nama itu sudah dipakai');
          throw err;
        }
        const token = await createSession(db, account.id, ip, userAgent);
        return { status: 201, body: { account }, setCookie: sessionCookie(token, config.cookieSecure, MAX_AGE) };
      },
    },
    {
      method: 'POST' as const,
      path: '/api/auth/login',
      access: 'public' as const,
      handler: async ({ body, ip, userAgent }): Promise<HandlerResult> => {
        const username = typeof body.username === 'string' ? body.username.trim() : '';
        const password = typeof body.password === 'string' ? body.password : '';
        const key = `${ip}|${username.toLowerCase()}`;
        if (limiter.isBlocked(key)) throw new HttpError(429, 'rate_limited', 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.');

        const rows = await db.query<{ id: number; username: string; role: 'PLAYER' | 'ADMIN'; banned: boolean; password_hash: string }>(
          'SELECT id, username, role, banned, password_hash FROM accounts WHERE lower(username) = lower($1)',
          [username],
        );
        const row = rows[0];
        if (!row) {
          await verifyPassword(password, await DUMMY_HASH_PROMISE);
          limiter.recordFailure(key);
          throw new HttpError(401, 'invalid_credentials', 'Nama atau kata sandi salah');
        }
        const ok = await verifyPassword(password, row.password_hash);
        if (!ok) {
          limiter.recordFailure(key);
          throw new HttpError(401, 'invalid_credentials', 'Nama atau kata sandi salah');
        }
        limiter.reset(key);
        if (row.banned) throw new HttpError(403, 'banned', 'Akun ini diblokir');
        const settings = await getSettings(db);
        if (settings.maintenanceMode && row.role !== 'ADMIN') {
          throw new HttpError(503, 'maintenance', 'Server sedang dalam pemeliharaan. Coba lagi nanti.');
        }
        await db.query('UPDATE accounts SET last_login_at = now() WHERE id = $1', [row.id]);
        if (row.role === 'ADMIN') {
          await recordAudit(db, { actor: { id: row.id, username: row.username }, action: 'auth.admin_login', target: String(row.id), ip });
        }
        const token = await createSession(db, row.id, ip, userAgent);
        return {
          body: { account: { id: row.id, username: row.username, role: row.role } },
          setCookie: sessionCookie(token, config.cookieSecure, MAX_AGE),
        };
      },
    },
    {
      method: 'POST' as const,
      path: '/api/auth/logout',
      access: 'public' as const,
      handler: async ({ token }): Promise<HandlerResult> => {
        if (token) await deleteSession(db, token);
        return { body: { ok: true }, setCookie: null };
      },
    },
    {
      method: 'POST' as const,
      path: '/api/auth/pin',
      access: 'session' as const,
      handler: async ({ body, actor, token, ip }): Promise<HandlerResult> => {
        // Ganti PIN: wajib PIN lama. PIN baru 4–6 angka, disimpan sebagai hash (tidak pernah plaintext).
        const current = typeof body.currentPin === 'string' ? body.currentPin : '';
        const next = typeof body.newPin === 'string' ? body.newPin : '';
        if (!/^\d{4,6}$/.test(next)) throw badRequest('PIN baru harus 4–6 angka');
        const key = `pin|${actor!.id}`;
        if (limiter.isBlocked(key)) throw new HttpError(429, 'rate_limited', 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.');
        const rows = await db.query<{ password_hash: string }>('SELECT password_hash FROM accounts WHERE id = $1', [actor!.id]);
        const row = rows[0];
        if (!row || !(await verifyPassword(current, row.password_hash))) {
          limiter.recordFailure(key);
          throw new HttpError(401, 'invalid_credentials', 'PIN lama salah');
        }
        limiter.reset(key);
        const hash = await hashPassword(next);
        await db.query('UPDATE accounts SET password_hash = $1 WHERE id = $2', [hash, actor!.id]);
        // Cabut sesi lain; sesi perangkat ini tetap aktif.
        await db.query('DELETE FROM sessions WHERE account_id = $1 AND token_hash <> $2', [actor!.id, hashToken(token ?? '')]);
        await recordAudit(db, { actor: { id: actor!.id, username: actor!.username }, action: 'auth.pin_changed', target: String(actor!.id), ip });
        return { body: { ok: true } };
      },
    },
    {
      method: 'GET' as const,
      path: '/api/auth/me',
      access: 'session' as const,
      handler: async ({ actor }): Promise<HandlerResult> => {
        const settings = await getSettings(db);
        return { body: { account: { id: actor!.id, username: actor!.username, role: actor!.role }, maintenance: settings.maintenanceMode } };
      },
    },
    {
      method: 'GET' as const,
      path: '/api/public/config',
      access: 'public' as const,
      handler: async (): Promise<HandlerResult> => {
        const [settings, overrides, events] = await Promise.all([getSettings(db), loadOverrides(db), activeEvents(db)]);
        const body: PublicConfig = {
          maintenance: settings.maintenanceMode,
          registrationOpen: settings.registrationOpen,
          announcement: settings.announcement,
          locations: Object.fromEntries(LOCATION_ORDER.map((id) => [id, effectiveLocationAvailable(overrides, id)])),
          fish: Object.fromEntries(FISH_SPECIES.map((f) => [f.id, effectiveFishEnabled(overrides, f.id)])),
          events,
        };
        return { body };
      },
    },
  ];
}
