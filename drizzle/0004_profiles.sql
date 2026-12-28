CREATE TABLE club_profiles (
  user_id TEXT PRIMARY KEY NOT NULL,
  display_name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  preferred_distance INTEGER CHECK(preferred_distance IN (5,10,21))
);
--> statement-breakpoint
CREATE TABLE club_admin (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  email TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK(revision > 0)
);
--> statement-breakpoint
ALTER TABLE entries ADD COLUMN owner_id TEXT;
--> statement-breakpoint
CREATE INDEX idx_entries_owner ON entries(owner_id,created_at DESC,prn);
