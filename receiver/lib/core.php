<?php
// Pinz receiver core: config, database, auth, CSV, rate limit, hub settings. PHP 8.1+.
declare(strict_types=1);

function pinz_config(): array
{
    static $cfg = null;
    if ($cfg !== null) return $cfg;
    $path = $_SERVER['PINZ_CONFIG'] ?? getenv('PINZ_CONFIG') ?: __DIR__ . '/../config.php';
    $user = is_file($path) ? require $path : [];
    $cfg = array_merge([
        'db_path' => __DIR__ . '/../data/pinz.sqlite',
        'site_origin' => '',
        'sites' => [],
        'admin_user' => 'admin',
        'admin_password_hash' => '',
        'ip_salt' => '',
        'rate_per_10min' => 10,
        'rate_per_day' => 100,
        'inbox_url' => '/pinz/inbox/',
        'debug' => false,
        'anonymous' => true, // POST /pinz/api/submit. A members hub sets it to false.
        'family' => [],      // members hub (B11); empty means no hub
    ], is_array($user) ? $user : []);
    return $cfg;
}

// Members hub settings, or null when the config has no projects.
function pinz_family(): ?array
{
    $f = pinz_config()['family'];
    if (empty($f['projects'])) return null;
    $f += ['cookie_domain' => '', 'hub_origin' => '', 'dev' => false, 'notes_per_hour' => 300, 'keys' => []];
    $f['projects'] = array_map(fn($list) => array_map(fn($o) => rtrim($o, '/'), (array) $list), $f['projects']);
    $f['hub_origin'] = rtrim($f['hub_origin'], '/');
    $f['dev'] = $f['dev'] === true;
    return $f;
}

function pinz_log(string $msg): void
{
    if (pinz_config()['debug']) error_log('[pinz] ' . $msg);
}

function pinz_db(): PDO
{
    static $db = null;
    if ($db !== null) return $db;
    $path = pinz_config()['db_path'];
    if (!is_dir(dirname($path))) mkdir(dirname($path), 0700, true);
    $db = new PDO('sqlite:' . $path, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $db->exec('PRAGMA busy_timeout=5000');
    // The change to WAL on a new database does not use the busy timeout, so parallel first requests must retry.
    for ($try = 1; ; $try++) {
        try {
            $db->exec('PRAGMA journal_mode=WAL');
            break;
        } catch (PDOException $e) {
            if ($try >= 50) throw $e;
            usleep(100000);
        }
    }
    pinz_migrate($db);
    return $db;
}

// Upgrades the database to version 4. The write lock lets only one request upgrade at a time.
function pinz_migrate(PDO $db): void
{
    $version = fn(): int => (int) $db->query('PRAGMA user_version')->fetchColumn();
    if ($version() >= 4) return;
    $db->exec('BEGIN IMMEDIATE');
    if ($version() < 1) {
        $db->exec('CREATE TABLE IF NOT EXISTS submissions (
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
        )');
        $db->exec('CREATE INDEX idx_sub_ip ON submissions (ip_hash, received_at)');
        $db->exec('CREATE INDEX idx_sub_status ON submissions (status, id)');
        $db->exec('PRAGMA user_version=1');
    }
    if ($version() < 2) {
        $db->exec('CREATE TABLE members (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            token_hash TEXT NOT NULL UNIQUE,
            created_at TEXT NOT NULL,
            revoked_at TEXT
        )');
        $db->exec('CREATE TABLE sessions (
            id_hash TEXT PRIMARY KEY,
            member_id INTEGER NOT NULL,
            created_at TEXT NOT NULL,
            expires_at TEXT NOT NULL
        )');
        // A withdrawn or deleted note keeps its row without content, so an old copy cannot bring it back.
        // No CHECK on visibility: a later version adds values without a rebuild of the table.
        $db->exec('CREATE TABLE notes (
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
        )');
        $db->exec('CREATE INDEX idx_notes_board ON notes (project, page_key)');
        $db->exec('CREATE INDEX idx_notes_member ON notes (member_id, received_at)');
        $db->exec('CREATE INDEX idx_sessions_member ON sessions (member_id)');
        $db->exec('PRAGMA user_version=2');
    }
    if ($version() < 3) {
        $db->exec("ALTER TABLE notes ADD COLUMN app TEXT NOT NULL DEFAULT ''");
        $db->exec("ALTER TABLE notes ADD COLUMN data TEXT NOT NULL DEFAULT 'null'");
        $db->exec("ALTER TABLE notes ADD COLUMN reason TEXT NOT NULL DEFAULT ''");
        // rev is the cursor of the machine export: each change of a note gives it the next number.
        // Triggers set it, so no write statement can forget it (also not the code of version 2 after a rollback).
        $db->exec('ALTER TABLE notes ADD COLUMN rev INTEGER NOT NULL DEFAULT 0');
        $db->exec('UPDATE notes SET rev = seq');
        $db->exec('CREATE INDEX idx_notes_rev ON notes (rev)');
        $db->exec('CREATE TRIGGER notes_rev_insert AFTER INSERT ON notes BEGIN
            UPDATE notes SET rev = (SELECT MAX(rev) + 1 FROM notes) WHERE seq = NEW.seq; END');
        $db->exec('CREATE TRIGGER notes_rev_update AFTER UPDATE OF updated_at, status, reason, withdrawn_at ON notes BEGIN
            UPDATE notes SET rev = (SELECT MAX(rev) + 1 FROM notes) WHERE seq = NEW.seq; END');
        // A member without a row has the role "member".
        $db->exec('CREATE TABLE roles (
            member_id INTEGER NOT NULL,
            project TEXT NOT NULL,
            role TEXT NOT NULL,
            PRIMARY KEY (member_id, project)
        )');
        $db->exec('PRAGMA user_version=3');
    }
    if ($version() < 4) {
        // The role of the author at the time of the send. An old record gets the role that the member has now.
        // The default is for an insert of the 1.2.0 code after a rollback: it gives no role.
        $db->exec("ALTER TABLE notes ADD COLUMN sent_role TEXT NOT NULL DEFAULT ''");
        $db->exec("UPDATE notes SET sent_role = COALESCE((SELECT r.role FROM roles r
            WHERE r.member_id = notes.member_id AND r.project = notes.project AND r.role = 'editor'), 'member')");
        $db->exec('PRAGMA user_version=4');
    }
    $db->exec('COMMIT');
}

function pinz_json(int $code, array $data, array $headers = []): never
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    foreach ($headers as $h) header($h);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

// Returns the authenticated user name, or ends the request with 401/503.
function pinz_require_auth(): string
{
    $cfg = pinz_config();
    if ($cfg['admin_password_hash'] === '') {
        http_response_code(503);
        header('Content-Type: text/plain; charset=utf-8');
        exit("Inbox is not configured: set admin_password_hash.\n");
    }
    $h = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    $user = $_SERVER['PHP_AUTH_USER'] ?? null;
    $pass = $_SERVER['PHP_AUTH_PW'] ?? null;
    if ($user === null && stripos($h, 'Basic ') === 0) {
        $dec = base64_decode(substr($h, 6), true);
        if ($dec !== false && str_contains($dec, ':')) [$user, $pass] = explode(':', $dec, 2);
    }
    // Always run password_verify, so timing does not reveal a wrong user name.
    $ok = $user !== null
        && password_verify((string) $pass, $cfg['admin_password_hash'])
        & hash_equals($cfg['admin_user'], (string) $user);
    if (!$ok) {
        http_response_code(401);
        header('WWW-Authenticate: Basic realm="Pinz inbox", charset="UTF-8"');
        header('Content-Type: text/plain; charset=utf-8');
        exit("Authentication required.\n");
    }
    return $cfg['admin_user'];
}

// CSRF token bound to the auth user and to the password hash (changes when the password changes).
function pinz_csrf_token(string $user): string
{
    return hash_hmac('sha256', 'csrf:' . $user, pinz_config()['admin_password_hash']);
}

function pinz_ip_hash(): string
{
    $cfg = pinz_config();
    return hash('sha256', $cfg['ip_salt'] . '|' . ($_SERVER['REMOTE_ADDR'] ?? ''));
}

function pinz_now(): string
{
    return gmdate('Y-m-d\TH:i:s\Z');
}

// True when the client is over the limit.
function pinz_rate_limited(PDO $db, string $ipHash): bool
{
    $cfg = pinz_config();
    $q = $db->prepare('SELECT COUNT(*) FROM submissions WHERE ip_hash = ? AND received_at >= ?');
    foreach ([[600, $cfg['rate_per_10min']], [86400, $cfg['rate_per_day']]] as [$sec, $max]) {
        $q->execute([$ipHash, gmdate('Y-m-d\TH:i:s\Z', time() - $sec)]);
        if ((int) $q->fetchColumn() >= $max) return true;
    }
    return false;
}

function pinz_h(string $s): string
{
    return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function pinz_csv_cell(string $v): string
{
    return $v !== '' && strpos("=+-@\t\r", $v[0]) !== false ? "'" . $v : $v;
}

// Writes rows to the output as CSV with UTF-8 BOM. $header and each row are lists of strings.
function pinz_csv_write($out, array $header, iterable $rows): void
{
    fwrite($out, "\xEF\xBB\xBF");
    fputcsv($out, $header, ',', '"', '');
    foreach ($rows as $r) {
        fputcsv($out, array_map(fn($v) => pinz_csv_cell((string) $v), $r), ',', '"', '');
    }
}
