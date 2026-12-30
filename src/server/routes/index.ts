import type { Db } from '../db/database';
import type { ServerConfig } from '../config';
import type { LoginLimiter } from '../auth/rateLimit';
import type { Access, Handler } from '../http/app';
import { authRoutes } from './auth';
import { playerRoutes } from './player';
import { adminRoutes } from './admin';
import { devRoutes } from './dev';
import { tournamentRoomRoutes } from './tournamentRooms';

export interface RouteDef {
  method: 'GET' | 'POST';
  path: string;
  access: Access;
  handler: Handler;
}

export interface RouteDeps {
  db: Db;
  config: ServerConfig;
  limiter: LoginLimiter;
}

export function buildRoutes(deps: RouteDeps): RouteDef[] {
  return [...authRoutes(deps), ...playerRoutes(deps), ...adminRoutes(deps), ...devRoutes(deps), ...tournamentRoomRoutes(deps)];
}
