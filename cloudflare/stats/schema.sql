-- One row per copy of PragatStage (a random ID made on first launch). No IP addresses, names or emails.
CREATE TABLE IF NOT EXISTS installs (
  id TEXT PRIMARY KEY,
  first_seen INTEGER NOT NULL,
  last_seen INTEGER NOT NULL,
  launches INTEGER NOT NULL DEFAULT 0,
  city TEXT, region TEXT, country TEXT,
  lat REAL, lon REAL,
  version TEXT, os TEXT
);
CREATE INDEX IF NOT EXISTS installs_last_seen ON installs (last_seen);
