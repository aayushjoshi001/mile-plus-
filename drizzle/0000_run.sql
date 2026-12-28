CREATE TABLE race_settings (
  id INTEGER PRIMARY KEY CHECK (id=1),
  config TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE entries (
  prn TEXT PRIMARY KEY,
  access_hash TEXT NOT NULL UNIQUE,
  mode TEXT NOT NULL CHECK(mode IN ('demo','uat','live')),
  merchant TEXT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  distance INTEGER NOT NULL CHECK(distance IN (5,10,21)),
  fee INTEGER NOT NULL CHECK(fee>0),
  qr TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL,
  checked_at INTEGER NOT NULL DEFAULT 0,
  paid_at INTEGER,
  trace TEXT,
  UNIQUE(mode,trace)
);
--> statement-breakpoint
CREATE INDEX idx_entries_pending ON entries(mode,status,checked_at);
--> statement-breakpoint
CREATE TABLE attempts (
  id TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
