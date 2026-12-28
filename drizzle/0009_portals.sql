ALTER TABLE club_admin ADD COLUMN additional TEXT NOT NULL DEFAULT '[]';
--> statement-breakpoint
ALTER TABLE entries ADD COLUMN beacon_image TEXT;
--> statement-breakpoint
CREATE TABLE category_images (id TEXT PRIMARY KEY NOT NULL);
