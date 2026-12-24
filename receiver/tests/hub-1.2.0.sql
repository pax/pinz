-- Hub database written by the code of Pinz 1.2.0 (tag v1.2.0, database version 3). The upgrade test loads it. Do not edit.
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
INSERT INTO members VALUES(1,'Old editor','42c94df231055e4546e8a2cc444b0a70782b5e88876a4b51f5f2ae207f3cc1ac','2026-12-01T00:00:00Z',NULL);
INSERT INTO members VALUES(2,'Old member','9bdf10a691a1cfda89d9ff66629d1609ab176cec9b6a3146a8929f28937a9fce','2026-12-01T00:00:00Z',NULL);
INSERT INTO members VALUES(3,'Gone editor','1e99c30fd397ce5a3896a1bf1de55d22758fd5500a821f6e725cda946b49bfd2','2026-12-01T00:00:00Z','2026-12-10T00:00:00Z');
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
        , app TEXT NOT NULL DEFAULT '', data TEXT NOT NULL DEFAULT 'null', reason TEXT NOT NULL DEFAULT '', rev INTEGER NOT NULL DEFAULT 0);
INSERT INTO notes VALUES(1,'note-v3-000a',1,'alpha','page','/p.html','','http://127.0.0.1:41001/p.html','Old','','Old note-v3-000a','','null','null','2026-12-01T10:00:00.000Z','2026-12-01T10:00:00.000Z','2026-12-02T10:00:00Z','open','members',NULL,'','null','',1);
INSERT INTO notes VALUES(2,'note-v3-000b',1,'beta','page','/p.html','','https://beta.example.ro/p.html','Old','','Old note-v3-000b','','null','null','2026-12-01T10:00:00.000Z','2026-12-01T10:00:00.000Z','2026-12-02T10:00:00Z','open','members',NULL,'','null','',2);
INSERT INTO notes VALUES(3,'note-v3-000c',2,'alpha','page','/p.html','','http://127.0.0.1:41001/p.html','Old','','Old note-v3-000c','','null','null','2026-12-01T10:00:00.000Z','2026-12-01T10:00:00.000Z','2026-12-02T10:00:00Z','accepted','members',NULL,'fomo.problem','{"event_id":7}','Fixed',7);
INSERT INTO notes VALUES(4,'note-v3-000d',3,'alpha','page','/p.html','','http://127.0.0.1:41001/p.html','Old','','Old note-v3-000d','','null','null','2026-12-01T10:00:00.000Z','2026-12-01T10:00:00.000Z','2026-12-02T10:00:00Z','open','members',NULL,'','null','',4);
INSERT INTO notes VALUES(5,'note-v3-000e',1,'alpha','page','','','','','','','','null','null','2026-12-01T10:00:00.000Z','2026-12-01T10:00:00.000Z','2026-12-02T10:00:00Z','open','members','2026-12-03T10:00:00Z','','null','',8);
INSERT INTO notes VALUES(6,'note-v3-000f',2,'alpha','page','/p.html','','http://127.0.0.1:41001/p.html','Old','','Old note-v3-000f','','null','null','2026-12-01T10:00:00.000Z','2026-12-01T10:00:00.000Z','2026-12-02T10:00:00Z','open','members',NULL,'','null','',6);
CREATE TABLE roles (
            member_id INTEGER NOT NULL,
            project TEXT NOT NULL,
            role TEXT NOT NULL,
            PRIMARY KEY (member_id, project)
        );
INSERT INTO roles VALUES(1,'alpha','editor');
INSERT INTO roles VALUES(3,'alpha','editor');
DELETE FROM sqlite_sequence;
INSERT INTO sqlite_sequence VALUES('members',3);
INSERT INTO sqlite_sequence VALUES('notes',6);
CREATE INDEX idx_sub_ip ON submissions (ip_hash, received_at);
CREATE INDEX idx_sub_status ON submissions (status, id);
CREATE INDEX idx_notes_board ON notes (project, page_key);
CREATE INDEX idx_notes_member ON notes (member_id, received_at);
CREATE INDEX idx_sessions_member ON sessions (member_id);
CREATE INDEX idx_notes_rev ON notes (rev);
CREATE TRIGGER notes_rev_insert AFTER INSERT ON notes BEGIN
            UPDATE notes SET rev = (SELECT MAX(rev) + 1 FROM notes) WHERE seq = NEW.seq; END;
CREATE TRIGGER notes_rev_update AFTER UPDATE OF updated_at, status, reason, withdrawn_at ON notes BEGIN
            UPDATE notes SET rev = (SELECT MAX(rev) + 1 FROM notes) WHERE seq = NEW.seq; END;
COMMIT;
PRAGMA user_version=3;
