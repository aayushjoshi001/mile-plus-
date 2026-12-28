CREATE TABLE payment_profile (
  id INTEGER PRIMARY KEY CHECK(id=1),
  payload TEXT NOT NULL,
  payee TEXT NOT NULL,
  account_key TEXT NOT NULL,
  enabled INTEGER NOT NULL CHECK(enabled IN (0,1))
);
--> statement-breakpoint
ALTER TABLE entries ADD COLUMN channel TEXT NOT NULL DEFAULT 'gateway';
--> statement-breakpoint
ALTER TABLE entries ADD COLUMN receipt_key TEXT;
--> statement-breakpoint
CREATE INDEX idx_entries_receipt ON entries(receipt_key);
