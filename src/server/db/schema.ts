/** Skema idempoten. Dijalankan setiap server start (CREATE ... IF NOT EXISTS). */
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS accounts (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'PLAYER' CHECK (role IN ('PLAYER', 'ADMIN')),
  banned BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS accounts_username_lower ON accounts (lower(username));

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  ip TEXT,
  user_agent TEXT
);
CREATE INDEX IF NOT EXISTS sessions_account ON sessions (account_id);

CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  actor_account_id INTEGER,
  actor_username TEXT,
  action TEXT NOT NULL,
  target TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_logs_created ON audit_logs (created_at DESC);

CREATE TABLE IF NOT EXISTS game_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by INTEGER
);

CREATE TABLE IF NOT EXISTS location_overrides (
  location_id TEXT PRIMARY KEY,
  available BOOLEAN NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by INTEGER
);

CREATE TABLE IF NOT EXISTS fish_overrides (
  species_id TEXT PRIMARY KEY,
  enabled BOOLEAN NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by INTEGER
);

CREATE TABLE IF NOT EXISTS presence (
  account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  scene TEXT NOT NULL CHECK (scene IN ('home', 'fishing')),
  location_id TEXT,
  room_id TEXT,
  last_seen TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS grants (
  id TEXT PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('fish')),
  species_id TEXT NOT NULL,
  weight NUMERIC(8,2) NOT NULL,
  created_by INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  claimed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS grants_pending ON grants (account_id) WHERE claimed_at IS NULL;

-- Telemetri dilaporkan klien. Server memvalidasi bentuk data, tetapi nilai tetap tidak diverifikasi ulang.
CREATE TABLE IF NOT EXISTS telemetry_catches (
  id SERIAL PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  species_id TEXT NOT NULL,
  location_id TEXT NOT NULL,
  rarity TEXT NOT NULL,
  weight NUMERIC(8,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS telemetry_catches_time ON telemetry_catches (created_at);
CREATE INDEX IF NOT EXISTS telemetry_catches_loc ON telemetry_catches (location_id, created_at);

CREATE TABLE IF NOT EXISTS telemetry_sales (
  id SERIAL PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  ledger_ref TEXT NOT NULL,
  coins INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (account_id, ledger_ref)
);
CREATE INDEX IF NOT EXISTS telemetry_sales_time ON telemetry_sales (created_at);

CREATE TABLE IF NOT EXISTS tournaments (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  location_id TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'closed')),
  created_by INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS events (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('bonus_rarity', 'double_weight', 'info')),
  description TEXT NOT NULL DEFAULT '',
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS tournament_rooms (
  id SERIAL PRIMARY KEY,
  code TEXT NOT NULL,
  location_id TEXT NOT NULL,
  admin_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'active', 'finished', 'cancelled')),
  duration_min INTEGER NOT NULL CHECK (duration_min BETWEEN 5 AND 7),
  started_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS tournament_rooms_code ON tournament_rooms (code) WHERE status IN ('waiting', 'active');
CREATE TABLE IF NOT EXISTS tournament_room_players (
  room_id INTEGER NOT NULL REFERENCES tournament_rooms(id) ON DELETE CASCADE,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (room_id, account_id)
);
CREATE TABLE IF NOT EXISTS tournament_rewards (
  id SERIAL PRIMARY KEY,
  room_id INTEGER NOT NULL REFERENCES tournament_rooms(id) ON DELETE CASCADE,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  place INTEGER NOT NULL CHECK (place BETWEEN 1 AND 3),
  coins INTEGER NOT NULL CHECK (coins > 0),
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  claimed_at TIMESTAMPTZ,
  UNIQUE (room_id, account_id)
);
CREATE INDEX IF NOT EXISTS tournament_rewards_pending ON tournament_rewards (account_id) WHERE claimed_at IS NULL;
CREATE TABLE IF NOT EXISTS tournament_seeds (
  id SERIAL PRIMARY KEY,
  room_id INTEGER NOT NULL REFERENCES tournament_rooms(id) ON DELETE CASCADE,
  fish_id TEXT NOT NULL,
  spot_id INTEGER NOT NULL,
  placed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE tournament_seeds ADD COLUMN IF NOT EXISTS caught_by INTEGER REFERENCES accounts(id) ON DELETE SET NULL;
ALTER TABLE tournament_seeds ADD COLUMN IF NOT EXISTS caught_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS tournament_seeds_room ON tournament_seeds (room_id);
CREATE TABLE IF NOT EXISTS tournament_announcements (
  id SERIAL PRIMARY KEY,
  room_id INTEGER NOT NULL REFERENCES tournament_rooms(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tournament_announcements_room ON tournament_announcements (room_id);
`;
