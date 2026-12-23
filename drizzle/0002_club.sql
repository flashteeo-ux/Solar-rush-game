CREATE TABLE club_users(id TEXT PRIMARY KEY, secret TEXT UNIQUE NOT NULL, name TEXT UNIQUE COLLATE NOCASE, clan TEXT);
--> statement-breakpoint
CREATE INDEX club_members ON club_users(clan);
--> statement-breakpoint
CREATE TABLE club_saves(owner TEXT PRIMARY KEY REFERENCES club_users ON DELETE CASCADE, revision TEXT NOT NULL, saved_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE club_parts(owner TEXT REFERENCES club_saves ON DELETE CASCADE, part INTEGER, data TEXT NOT NULL, PRIMARY KEY(owner,part));
--> statement-breakpoint
CREATE TABLE club_contacts(sender TEXT REFERENCES club_users ON DELETE CASCADE, recipient TEXT REFERENCES club_users ON DELETE CASCADE, accepted INTEGER DEFAULT 0, PRIMARY KEY(sender,recipient), CHECK(sender<>recipient));
--> statement-breakpoint
CREATE UNIQUE INDEX club_pair ON club_contacts(min(sender,recipient),max(sender,recipient));
--> statement-breakpoint
CREATE INDEX club_incoming ON club_contacts(recipient);
--> statement-breakpoint
CREATE TABLE club_invites(sender TEXT REFERENCES club_users ON DELETE CASCADE, recipient TEXT REFERENCES club_users ON DELETE CASCADE, code TEXT NOT NULL, sent INTEGER NOT NULL, PRIMARY KEY(sender,recipient));
--> statement-breakpoint
CREATE INDEX club_mail ON club_invites(recipient);
--> statement-breakpoint
CREATE TABLE club_routes(id TEXT PRIMARY KEY,pilot TEXT REFERENCES club_users ON DELETE CASCADE,title TEXT NOT NULL,code TEXT NOT NULL,created INTEGER NOT NULL, UNIQUE(pilot,code));
--> statement-breakpoint
CREATE INDEX club_latest ON club_routes(created);
--> statement-breakpoint
CREATE TABLE club_likes(route TEXT REFERENCES club_routes ON DELETE CASCADE,pilot TEXT REFERENCES club_users ON DELETE CASCADE, PRIMARY KEY(route,pilot));
--> statement-breakpoint
CREATE TABLE club_times(pilot TEXT REFERENCES club_users ON DELETE CASCADE,season INTEGER,leg INTEGER,ms INTEGER NOT NULL, PRIMARY KEY(pilot,season,leg));
--> statement-breakpoint
CREATE INDEX club_weeks ON club_times(season);
--> statement-breakpoint
CREATE TABLE club_limits(bucket TEXT PRIMARY KEY,until_ms INTEGER NOT NULL,hits INTEGER NOT NULL);
