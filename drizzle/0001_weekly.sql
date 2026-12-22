CREATE TABLE weekly_best (
  monday INTEGER NOT NULL, track INTEGER NOT NULL, id TEXT NOT NULL,
  ms INTEGER NOT NULL, PRIMARY KEY(monday,track,id)
);
--> statement-breakpoint
CREATE INDEX weekly_times ON weekly_best(monday,track,ms);
--> statement-breakpoint
CREATE UNIQUE INDEX quick_queue ON rooms(track) WHERE listed=2 AND start=0;
