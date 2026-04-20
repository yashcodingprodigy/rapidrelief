const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const DB_PATH = path.join(__dirname, "..", "data", "rapid_relief.db");
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  email       TEXT UNIQUE NOT NULL,
  password    TEXT NOT NULL,
  role        TEXT NOT NULL DEFAULT 'field_worker',  -- admin | coordinator | field_worker
  created_at  TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS disasters (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  type        TEXT NOT NULL,
  lat         REAL NOT NULL,
  lon         REAL NOT NULL,
  severity    REAL NOT NULL DEFAULT 0.5,
  affected    INTEGER DEFAULT 0,
  status      TEXT DEFAULT 'active',
  description TEXT,
  created_at  TEXT DEFAULT (datetime('now')),
  updated_at  TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS supply_centers (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  lat         REAL NOT NULL,
  lon         REAL NOT NULL,
  address     TEXT,
  contact     TEXT,
  created_at  TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS resources (
  id               TEXT PRIMARY KEY,
  supply_center_id TEXT REFERENCES supply_centers(id),
  type             TEXT NOT NULL,  -- food | water | medical | rescue_team | shelter
  unit             TEXT NOT NULL,
  quantity         INTEGER DEFAULT 0,
  reserved         INTEGER DEFAULT 0,
  min_threshold    INTEGER DEFAULT 10,
  updated_at       TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS requests (
  id                   TEXT PRIMARY KEY,
  disaster_id          TEXT REFERENCES disasters(id),
  requester_name       TEXT NOT NULL,
  requester_contact    TEXT,
  lat                  REAL NOT NULL,
  lon                  REAL NOT NULL,
  location_name        TEXT,
  population           INTEGER DEFAULT 0,
  damage_severity      REAL DEFAULT 0.5,
  accessibility        REAL DEFAULT 0.7,
  current_resources    REAL DEFAULT 0.0,
  days_since_disaster  INTEGER DEFAULT 0,
  notes                TEXT,
  status               TEXT DEFAULT 'submitted',
  priority             TEXT DEFAULT 'medium',
  priority_index       INTEGER DEFAULT 1,
  urgency_score        REAL DEFAULT 0.0,
  zone                 INTEGER,
  ml_resources         TEXT,   -- JSON blob from ML service
  created_at           TEXT DEFAULT (datetime('now')),
  updated_at           TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS allocations (
  id            TEXT PRIMARY KEY,
  request_id    TEXT REFERENCES requests(id),
  resource_id   TEXT REFERENCES resources(id),
  quantity      INTEGER NOT NULL,
  eta_hours     INTEGER,
  status        TEXT DEFAULT 'pending',  -- pending | in_transit | delivered
  notes         TEXT,
  created_at    TEXT DEFAULT (datetime('now')),
  updated_at    TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id          TEXT PRIMARY KEY,
  user_id     TEXT,
  type        TEXT,
  title       TEXT,
  message     TEXT,
  read        INTEGER DEFAULT 0,
  created_at  TEXT DEFAULT (datetime('now'))
);
`;

db.exec(SCHEMA);

module.exports = db;
