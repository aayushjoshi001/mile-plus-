ALTER TABLE entries ADD COLUMN socket_url TEXT;
--> statement-breakpoint
ALTER TABLE entries ADD COLUMN listen_until INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE entries ADD COLUMN event_trace TEXT;
--> statement-breakpoint
CREATE TABLE gateway_config (
  id INTEGER PRIMARY KEY CHECK(id=1),
  sealed TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
