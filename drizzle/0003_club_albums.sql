CREATE TABLE club_albums (
  volume INTEGER PRIMARY KEY CHECK (volume BETWEEN 1 AND 999),
  link TEXT NOT NULL DEFAULT '',
  photos TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(photos))
);
