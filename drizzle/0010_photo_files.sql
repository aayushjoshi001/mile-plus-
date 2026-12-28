CREATE TABLE photo_files (
  key TEXT NOT NULL,
  part INTEGER NOT NULL,
  size INTEGER NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY (key, part)
);
