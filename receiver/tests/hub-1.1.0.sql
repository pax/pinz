-- Hub database written by the code of Pinz 1.1.0 (tag v1.1.0). The upgrade test loads it. Do not edit.
PRAGMA foreign_keys=OFF;
BEGIN TRANSACTION;
CREATE TABLE submissions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            submission_id TEXT NOT NULL UNIQUE,
            content_hash TEXT NOT NULL,
            site TEXT NOT NULL,
            scope TEXT NOT NULL,
            message TEXT NOT NULL,
            page_url TEXT NOT NULL DEFAULT "",
            page_title TEXT NOT NULL DEFAULT "",
            version TEXT NOT NULL DEFAULT "",
            quote TEXT NOT NULL DEFAULT "",
            element_label TEXT NOT NULL DEFAULT "",
            element_selector TEXT NOT NULL DEFAULT "",
            element_tag TEXT NOT NULL DEFAULT "",
            reply_email TEXT NOT NULL DEFAULT "",
            status TEXT NOT NULL DEFAULT "open",
            received_at TEXT NOT NULL,
            ip_hash TEXT NOT NULL
        );
CREATE TABLE members (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            token_hash TEXT NOT NULL UNIQUE,
            created_at TEXT NOT NULL,
            revoked_at TEXT
        );
INSERT INTO members VALUES(1,'Old member','9bdf10a691a1cfda89d9ff66629d1609ab176cec9b6a3146a8929f28937a9fce','2026-12-01T00:00:00Z',NULL);
CREATE TABLE sessions (
            id_hash TEXT PRIMARY KEY,
            member_id INTEGER NOT NULL,
            created_at TEXT NOT NULL,
            expires_at TEXT NOT NULL
        );
CREATE TABLE notes (
            seq INTEGER PRIMARY KEY AUTOINCREMENT,
            id TEXT NOT NULL UNIQUE,
            member_id INTEGER NOT NULL,
            project TEXT NOT NULL,
            kind TEXT NOT NULL,
            page_key TEXT NOT NULL DEFAULT "",
            document_id TEXT NOT NULL DEFAULT "",
            clean_url TEXT NOT NULL DEFAULT "",
            title TEXT NOT NULL DEFAULT "",
            version TEXT NOT NULL DEFAULT "",
            note TEXT NOT NULL DEFAULT "",
            quote TEXT NOT NULL DEFAULT "",
            target TEXT NOT NULL DEFAULT "null",
            highlight TEXT NOT NULL DEFAULT "null",
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            received_at TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT "open",
            visibility TEXT NOT NULL DEFAULT "members",
            withdrawn_at TEXT
        );
INSERT INTO notes VALUES(1,'note-old-000a',1,'alpha','page','/p.html','','http://127.0.0.1:41001/p.html','Old','','Old note a','','null','null','2026-12-01T10:00:00.000Z','2026-12-01T10:00:00.000Z','2026-12-23T21:46:48Z','open','members',NULL);
INSERT INTO notes VALUES(2,'note-old-000b',1,'alpha','page','/p.html','','http://127.0.0.1:41001/p.html','Old','','Old note b','','null','null','2026-12-01T10:00:00.000Z','2026-12-01T10:00:00.000Z','2026-12-23T21:46:48Z','resolved','members',NULL);
DELETE FROM sqlite_sequence;
INSERT INTO sqlite_sequence VALUES('members',1);
INSERT INTO sqlite_sequence VALUES('notes',2);
CREATE INDEX idx_sub_ip ON submissions (ip_hash, received_at);
CREATE INDEX idx_sub_status ON submissions (status, id);
CREATE INDEX idx_notes_board ON notes (project, page_key);
CREATE INDEX idx_notes_member ON notes (member_id, received_at);
CREATE INDEX idx_sessions_member ON sessions (member_id);
COMMIT;
PRAGMA user_version=2;
