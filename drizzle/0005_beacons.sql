ALTER TABLE entries ADD COLUMN beacon INTEGER;
--> statement-breakpoint
CREATE UNIQUE INDEX idx_beacons ON entries(beacon);
