import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export const DATA_DIR = process.env.DATA_DIR || path.resolve('data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

export const db = new DatabaseSync(process.env.DB_FILE || path.join(DATA_DIR, 'matsfiske.db'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  display_name TEXT,
  bio TEXT DEFAULT '',
  home_region TEXT DEFAULT '',
  avatar_url TEXT,
  cover_url TEXT,
  fav_species TEXT DEFAULT '[]',
  fav_methods TEXT DEFAULT '[]',
  privacy TEXT DEFAULT '{}',
  lang TEXT DEFAULT 'sv',
  role TEXT DEFAULT 'user',
  banned INTEGER DEFAULT 0,
  is_demo INTEGER DEFAULT 0,
  token_version INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS gear (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  brand TEXT, model TEXT, details TEXT, color TEXT, size TEXT, notes TEXT,
  retired INTEGER DEFAULT 0,
  is_demo INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  started_at TEXT NOT NULL,
  ended_at TEXT,
  water_name TEXT, lat REAL, lng REAL,
  companions TEXT DEFAULT '',
  gear_ids TEXT DEFAULT '[]',
  weather TEXT DEFAULT '{}',
  notes TEXT DEFAULT '',
  media TEXT DEFAULT '[]',
  is_demo INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS catches (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id TEXT,
  species TEXT NOT NULL,
  weight_g REAL, length_cm REAL, girth_cm REAL,
  caught_at TEXT NOT NULL,
  lat REAL, lng REAL, water_name TEXT,
  method TEXT,
  lure_brand TEXT, lure_model TEXT, lure_color TEXT, lure_size TEXT,
  rod_id INTEGER, reel_id INTEGER, line_id INTEGER, lure_id INTEGER,
  rod_text TEXT, reel_text TEXT, line_text TEXT,
  water_temp REAL, air_temp REAL, wind_dir TEXT, wind_speed REAL, pressure REAL, weather TEXT,
  weather_source TEXT,
  depth_m REAL,
  released INTEGER DEFAULT 0,
  notes TEXT DEFAULT '',
  media TEXT DEFAULT '[]',
  location_privacy TEXT DEFAULT 'hidden',
  visibility TEXT DEFAULT 'followers',
  session_id INTEGER REFERENCES sessions(id) ON DELETE SET NULL,
  hidden INTEGER DEFAULT 0,
  is_demo INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(user_id, client_id)
);
CREATE INDEX IF NOT EXISTS idx_catches_user ON catches(user_id, species);
CREATE TABLE IF NOT EXISTS spots (
  id INTEGER PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,            -- spot | ramp | shop | water | permit
  name TEXT NOT NULL,
  lat REAL NOT NULL, lng REAL NOT NULL,
  notes TEXT DEFAULT '',
  url TEXT,
  privacy TEXT DEFAULT 'private',
  is_demo INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS competitions (
  id INTEGER PRIMARY KEY,
  owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  rules TEXT DEFAULT '',
  prizes TEXT DEFAULT '',
  start_at TEXT NOT NULL, end_at TEXT NOT NULL,
  location_name TEXT, region TEXT, lat REAL, lng REAL,
  species TEXT DEFAULT '[]',
  min_length_cm REAL DEFAULT 0,
  entry_fee REAL DEFAULT 0,
  format TEXT DEFAULT 'individual',
  venue TEXT DEFAULT 'shore',
  catch_release INTEGER DEFAULT 0,
  mode TEXT DEFAULT 'physical',
  scoring TEXT DEFAULT 'biggest',
  visibility TEXT DEFAULT 'public',
  invite_code TEXT UNIQUE,
  photo_required INTEGER DEFAULT 1,
  manual_approval INTEGER DEFAULT 0,
  max_participants INTEGER,
  organiser_name TEXT, organiser_contact TEXT, registration_url TEXT,
  source TEXT DEFAULT 'user', source_url TEXT, external_id TEXT,
  finalized INTEGER DEFAULT 0,
  hidden INTEGER DEFAULT 0,
  is_demo INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(source, external_id)
);
CREATE TABLE IF NOT EXISTS comp_teams (
  id INTEGER PRIMARY KEY,
  comp_id INTEGER NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  name TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS comp_participants (
  comp_id INTEGER NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  team_id INTEGER REFERENCES comp_teams(id) ON DELETE SET NULL,
  joined_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (comp_id, user_id)
);
CREATE TABLE IF NOT EXISTS comp_entries (
  id INTEGER PRIMARY KEY,
  comp_id INTEGER NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  catch_id INTEGER NOT NULL REFERENCES catches(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'approved',
  note TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(comp_id, catch_id)
);
CREATE TABLE IF NOT EXISTS comp_sources (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  url TEXT NOT NULL UNIQUE,
  kind TEXT DEFAULT 'ics',
  last_sync TEXT, last_status TEXT
);
CREATE TABLE IF NOT EXISTS follows (
  follower_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  followee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (follower_id, followee_id)
);
CREATE TABLE IF NOT EXISTS likes (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  catch_id INTEGER NOT NULL REFERENCES catches(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, catch_id)
);
CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY,
  catch_id INTEGER NOT NULL REFERENCES catches(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  hidden INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS groups (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  region TEXT DEFAULT '',
  kind TEXT DEFAULT 'group',     -- group | local
  private INTEGER DEFAULT 1,
  owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  invite_code TEXT UNIQUE,
  is_demo INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS group_members (
  group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT DEFAULT 'member',
  PRIMARY KEY (group_id, user_id)
);
CREATE TABLE IF NOT EXISTS group_posts (
  id INTEGER PRIMARY KEY,
  group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  hidden INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  payload TEXT DEFAULT '{}',
  read INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY,
  reporter_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  target_type TEXT NOT NULL,     -- catch | comment | user | competition | group_post
  target_id INTEGER NOT NULL,
  reason TEXT NOT NULL,
  status TEXT DEFAULT 'open',
  resolution TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS goals (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  kind TEXT NOT NULL,            -- weight | length | count | species | hours
  species TEXT,
  target REAL NOT NULL,
  year INTEGER,
  is_demo INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS user_achievements (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  earned_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, code)
);
CREATE TABLE IF NOT EXISTS push_subs (
  endpoint TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  keys TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS challenges (
  id INTEGER PRIMARY KEY,
  month TEXT NOT NULL,           -- YYYY-MM
  title_sv TEXT, title_en TEXT,
  desc_sv TEXT, desc_en TEXT,
  species TEXT,
  metric TEXT DEFAULT 'longest', -- longest | heaviest | count | species
  is_demo INTEGER DEFAULT 0
);
`);

export const one = (sql, ...p) => db.prepare(sql).get(...p);
export const all = (sql, ...p) => db.prepare(sql).all(...p);
export const run = (sql, ...p) => db.prepare(sql).run(...p);
export const tx = (fn) => {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
};
export const J = (s, d = null) => { try { return s == null ? d : JSON.parse(s); } catch { return d; } };
