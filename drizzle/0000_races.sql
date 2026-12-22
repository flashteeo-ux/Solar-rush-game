CREATE TABLE rooms (
  code TEXT PRIMARY KEY, host TEXT NOT NULL, track INTEGER NOT NULL,
  listed INTEGER NOT NULL, start INTEGER NOT NULL, expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX expiry ON rooms(expires);
--> statement-breakpoint
CREATE TABLE racers (
  room TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
  id TEXT NOT NULL, kit INTEGER NOT NULL, stamp INTEGER NOT NULL,
  tick INTEGER DEFAULT 0, sim TEXT, finish INTEGER DEFAULT 0,
  PRIMARY KEY(room,id)
);
--> statement-breakpoint
CREATE TABLE scores (
  track INTEGER NOT NULL, id TEXT NOT NULL, ms INTEGER NOT NULL,
  kit INTEGER NOT NULL, recorded INTEGER NOT NULL, PRIMARY KEY(track,id)
);
--> statement-breakpoint
CREATE INDEX podium ON scores(track, ms, recorded);
