-- IRI-01: isolated synthetic reference, never a production migration.
PRAGMA foreign_keys=ON;
CREATE TABLE inquiries (
 id TEXT PRIMARY KEY, request_key TEXT NOT NULL UNIQUE, payload_hash TEXT NOT NULL,
 name TEXT NOT NULL, organization TEXT, email TEXT NOT NULL, message TEXT NOT NULL,
 privacy_version TEXT NOT NULL, created_at TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'RECEIVED' CHECK(status IN ('RECEIVED','REVIEW','CONVERSATION','CLOSED')),
 revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0)
) STRICT;
CREATE TABLE inquiry_events (
 seq INTEGER PRIMARY KEY, inquiry_id TEXT NOT NULL REFERENCES inquiries(id) ON DELETE CASCADE,
 actor_id TEXT NOT NULL, previous_status TEXT NOT NULL, next_status TEXT NOT NULL,
 created_at TEXT NOT NULL
) STRICT;
CREATE TABLE notification_outbox (
 inquiry_id TEXT PRIMARY KEY REFERENCES inquiries(id) ON DELETE CASCADE,
 created_at TEXT NOT NULL
) STRICT;
