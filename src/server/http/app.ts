import type { IncomingMessage, ServerResponse } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import type { Db } from '../db/database';
import type { ServerConfig } from '../config';
import { LoginLimiter } from '../auth/rateLimit';
import { deleteSession, findSessionAccount, type SessionAccount } from '../auth/sessions';
import { getSettings } from '../services/settings';
import { recordAudit } from '../services/audit';
import { HttpError } from './errors';
import { SESSION_COOKIE } from '../../shared/contracts';
import { buildRoutes, type RouteDef } from '../routes';

/**
 * Akses setiap route:
 * - public:  tanpa sesi.
 * - session: wajib sesi valid (tidak terpengaruh mode pemeliharaan).
 * - player:  wajib sesi, dibatasi saat mode pemeliharaan (ADMIN tetap bisa masuk).
 * - admin:   wajib sesi dengan role ADMIN yang dibaca dari database.
 */
export type Access = 'public' | 'session' | 'player' | 'admin';

export interface RequestContext {
  params: Record<string, string>;
  query: URLSearchParams;
  body: Record<string, unknown>;
  ip: string;
  userAgent: string;
  actor: SessionAccount | null;
  token: string | null;
  config: ServerConfig;
}

export interface HandlerResult {
  status?: number;
  body?: unknown;
  /** Set-Cookie untuk sesi; `null` menghapus cookie. */
  setCookie?: string | null;
}

export type Handler = (ctx: RequestContext) => Promise<HandlerResult>;

export interface AppDeps {
  db: Db;
  config: ServerConfig;
  limiter?: LoginLimiter;
}

const MAX_BODY_BYTES = 16 * 1024;
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
};

export function parseCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

export function sessionCookie(token: string, secure: boolean, maxAgeSec: number): string {
  return [`${SESSION_COOKIE}=${encodeURIComponent(token)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAgeSec}`, ...(secure ? ['Secure'] : [])].join('; ');
}

function send(res: ServerResponse, status: number, body: unknown, extraHeaders: Record<string, string> = {}): void {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    ...extraHeaders,
  });
  res.end(JSON.stringify(body));
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolveBody, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new HttpError(413, 'payload_too_large', 'Data terlalu besar'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolveBody(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function matchPath(pattern: string, path: string): Record<string, string> | null {
  const p = pattern.split('/');
  const u = path.split('/');
  if (p.length !== u.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) {
      params[p[i].slice(1)] = decodeURIComponent(u[i]);
    } else if (p[i] !== u[i]) {
      return null;
    }
  }
  return params;
}

export function createApp(deps: AppDeps) {
  const limiter = deps.limiter ?? new LoginLimiter();
  const routes: RouteDef[] = buildRoutes({ db: deps.db, config: deps.config, limiter });

  async function serveStatic(pathname: string, res: ServerResponse): Promise<boolean> {
    const dist = deps.config.distDir;
    if (!dist) return false;
    const root = resolve(dist);
    const requested = normalize(join(root, pathname === '/' ? 'index.html' : pathname));
    if (requested !== root && !requested.startsWith(root + sep)) return false;
    try {
      const info = await stat(requested);
      if (info.isFile()) {
        const data = await readFile(requested);
        res.writeHead(200, { 'Content-Type': MIME[extname(requested)] ?? 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
        res.end(data);
        return true;
      }
    } catch {
      /* fall through to SPA index */
    }
    // Rute SPA (mis. /admin/players) selalu dilayani index.html; data tetap dilindungi di API.
    if (!extname(pathname) || pathname.startsWith('/admin')) {
      const html = await readFile(join(root, 'index.html'));
      res.writeHead(200, { 'Content-Type': MIME['.html'] });
      res.end(html);
      return true;
    }
    return false;
  }

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const path = url.pathname;
    const method = (req.method ?? 'GET').toUpperCase();
    const ip = req.socket.remoteAddress ?? 'unknown';
    const userAgent = String(req.headers['user-agent'] ?? '');

    if (!path.startsWith('/api/')) {
      if (method !== 'GET' && method !== 'HEAD') return send(res, 405, { error: 'method_not_allowed', message: 'Metode tidak diizinkan' });
      if (!(await serveStatic(path, res))) send(res, 404, { error: 'not_found', message: 'Halaman tidak ditemukan' });
      return;
    }

    let route: RouteDef | undefined;
    let params: Record<string, string> = {};
    let pathMatched = false;
    for (const candidate of routes) {
      const m = matchPath(candidate.path, path);
      if (!m) continue;
      pathMatched = true;
      if (candidate.method === method) {
        route = candidate;
        params = m;
        break;
      }
    }
    if (!route) {
      return send(res, pathMatched ? 405 : 404, pathMatched ? { error: 'method_not_allowed', message: 'Metode tidak diizinkan' } : { error: 'not_found', message: 'Rute tidak ditemukan' });
    }

    try {
      // Perlindungan CSRF: mutasi hanya dari origin yang sama, dan body wajib JSON.
      if (method !== 'GET') {
        const origin = req.headers.origin;
        const host = req.headers.host ?? '';
        if (origin && origin !== `http://${host}` && origin !== `https://${host}`) {
          throw new HttpError(403, 'origin_mismatch', 'Permintaan lintas situs ditolak');
        }
        if (req.headers['sec-fetch-site'] === 'cross-site') throw new HttpError(403, 'origin_mismatch', 'Permintaan lintas situs ditolak');
      }

      let body: Record<string, unknown> = {};
      if (method !== 'GET') {
        const raw = await readBody(req);
        if (raw.trim().length > 0) {
          const type = String(req.headers['content-type'] ?? '');
          if (!type.includes('application/json')) throw new HttpError(415, 'unsupported_media_type', 'Body harus application/json');
          try {
            const parsed: unknown = JSON.parse(raw);
            if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error('bukan objek');
            body = parsed as Record<string, unknown>;
          } catch {
            throw new HttpError(400, 'bad_json', 'JSON tidak valid');
          }
        }
      }

      const token = parseCookie(req.headers.cookie, SESSION_COOKIE);
      let actor: SessionAccount | null = null;
      if (route.access !== 'public' && token) {
        actor = await findSessionAccount(deps.db, token);
        if (actor?.banned) {
          await deleteSession(deps.db, token);
          actor = null;
          throw new HttpError(403, 'banned', 'Akun ini diblokir');
        }
      }
      if (route.access !== 'public' && !actor) throw new HttpError(401, 'unauthenticated', 'Silakan masuk terlebih dahulu');

      if (route.access === 'player' || route.access === 'admin') {
        const settings = await getSettings(deps.db);
        if (settings.maintenanceMode && actor?.role !== 'ADMIN') {
          throw new HttpError(503, 'maintenance', 'Server sedang dalam pemeliharaan. Coba lagi nanti.');
        }
      }
      if (route.access === 'admin' && actor?.role !== 'ADMIN') {
        await recordAudit(deps.db, {
          actor: { id: actor!.id, username: actor!.username },
          action: 'security.forbidden',
          target: `${method} ${path}`,
          ip,
        });
        throw new HttpError(403, 'forbidden', 'Akses admin diperlukan');
      }

      const result = await route.handler({ params, query: url.searchParams, body, ip, userAgent, actor, token, config: deps.config });
      const headers: Record<string, string> = {};
      if (result.setCookie !== undefined) {
        headers['Set-Cookie'] = result.setCookie === null ? sessionCookie('', deps.config.cookieSecure, 0) : result.setCookie;
      }
      send(res, result.status ?? 200, result.body ?? { ok: true }, headers);
    } catch (err) {
      if (err instanceof HttpError) {
        send(res, err.status, { error: err.code, message: err.message });
        return;
      }
      console.error('[server] unhandled', method, path, err);
      send(res, 500, { error: 'internal', message: 'Terjadi kesalahan di server' });
    }
  }

  return { handle };
}
