CREATE TABLE sprints (
  id TEXT PRIMARY KEY NOT NULL,
  started INTEGER NOT NULL,
  elapsed INTEGER,
  initials TEXT
);
--> statement-breakpoint
CREATE INDEX expiry ON sprints(started) WHERE initials IS NULL;
--> statement-breakpoint
CREATE INDEX fastest ON sprints(elapsed, started) WHERE initials IS NOT NULL;
