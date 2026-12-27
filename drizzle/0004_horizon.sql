CREATE UNIQUE INDEX quick_skill ON rooms(track,listed) WHERE listed IN (5,6) AND start=0;
--> statement-breakpoint
CREATE TABLE clan_grid(room TEXT REFERENCES rooms(code) ON DELETE CASCADE, id TEXT, member TEXT REFERENCES club_users(id) ON DELETE CASCADE, tag TEXT NOT NULL, PRIMARY KEY(room,id), UNIQUE(room,member));
--> statement-breakpoint
CREATE TABLE season_best(month TEXT,track INTEGER,id TEXT,ms INTEGER,PRIMARY KEY(month,track,id));
--> statement-breakpoint
CREATE TABLE clan_best(month TEXT,track INTEGER,tag TEXT,ms INTEGER,PRIMARY KEY(month,track,tag));
