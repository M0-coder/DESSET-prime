-- IRI-02: synthetic persistent laboratory, not a production migration.
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS lab_meta (id INTEGER PRIMARY KEY CHECK(id=1), verifier TEXT NOT NULL) STRICT;
CREATE TABLE IF NOT EXISTS lab_inquiries (
 id TEXT PRIMARY KEY, request_tag TEXT NOT NULL UNIQUE, payload_tag TEXT NOT NULL,
 sealed TEXT NOT NULL, created_at INTEGER NOT NULL,
 status TEXT NOT NULL DEFAULT 'RECEIVED' CHECK(status IN ('RECEIVED','REVIEW','CONVERSATION','CLOSED')),
 revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0)
) STRICT;
CREATE TABLE IF NOT EXISTS lab_events (
 seq INTEGER PRIMARY KEY, inquiry_id TEXT NOT NULL REFERENCES lab_inquiries(id) ON DELETE CASCADE,
 previous_status TEXT NOT NULL, next_status TEXT NOT NULL, at INTEGER NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS lab_outbox (
 inquiry_id TEXT PRIMARY KEY REFERENCES lab_inquiries(id) ON DELETE CASCADE,
 state TEXT NOT NULL DEFAULT 'PENDING' CHECK(state IN ('PENDING','SENT','DEAD')),
 attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 3),
 next_at INTEGER NOT NULL, lease TEXT, lease_until INTEGER
) STRICT;
