-- The original 5/10/21 values map to the three wildlife illustrations.
ALTER TABLE entries RENAME COLUMN distance TO artwork;
--> statement-breakpoint
ALTER TABLE entries ADD COLUMN distance REAL;
--> statement-breakpoint
ALTER TABLE entries ADD COLUMN category_id TEXT;
--> statement-breakpoint
ALTER TABLE entries ADD COLUMN category_name TEXT;
--> statement-breakpoint
ALTER TABLE entries ADD COLUMN category_time TEXT;
--> statement-breakpoint
ALTER TABLE entries ADD COLUMN category_description TEXT;
--> statement-breakpoint
ALTER TABLE entries ADD COLUMN category_includes TEXT;
--> statement-breakpoint
UPDATE entries SET distance=artwork, category_id=CAST(artwork AS TEXT),
 category_name=CASE artwork WHEN 5 THEN 'Asian Elephant' WHEN 10 THEN 'One-horned Rhino' ELSE 'Bengal Tiger' END,
 category_time=COALESCE((SELECT json_extract(config,CASE artwork WHEN 5 THEN '$.times[0]' WHEN 10 THEN '$.times[1]' ELSE '$.times[2]' END) FROM race_settings WHERE id=1),
 CASE artwork WHEN 5 THEN '07:00' WHEN 10 THEN '06:30' ELSE '06:00' END);
--> statement-breakpoint
ALTER TABLE club_profiles ADD COLUMN preferred_category TEXT;
