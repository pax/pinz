<?php
// Pinz receiver core: config, database, auth, CSV, rate limit. PHP 8.1+.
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
    ], is_array($user) ? $user : []);
    return $cfg;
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
    $db->exec('PRAGMA journal_mode=WAL');
    $db->exec('PRAGMA busy_timeout=5000');
    if ((int) $db->query('PRAGMA user_version')->fetchColumn() < 1) {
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
    return $db;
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
