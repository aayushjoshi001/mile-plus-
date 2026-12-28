ALTER TABLE entries ADD COLUMN review TEXT;
--> statement-breakpoint
ALTER TABLE entries ADD COLUMN reported_at INTEGER;
--> statement-breakpoint
ALTER TABLE entries ADD COLUMN reported_trace TEXT;
--> statement-breakpoint
ALTER TABLE entries ADD COLUMN reviewed_at INTEGER;
--> statement-breakpoint
ALTER TABLE entries ADD COLUMN reviewed_by TEXT;
--> statement-breakpoint
ALTER TABLE entries ADD COLUMN notice_state TEXT;
--> statement-breakpoint
CREATE TABLE notification_config(id INTEGER PRIMARY KEY CHECK(id=1),sealed TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX idx_entry_review ON entries(review,reported_at);
