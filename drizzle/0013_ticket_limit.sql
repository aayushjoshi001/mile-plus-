CREATE INDEX idx_entries_phone ON entries(phone);
--> statement-breakpoint
CREATE INDEX idx_entries_email ON entries(lower(email));
