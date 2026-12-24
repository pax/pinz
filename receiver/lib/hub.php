<?php
// Members hub (brief B11): personal links (/k/<token>), sessions and the shared board API.
declare(strict_types=1);
require_once __DIR__ . '/core.php';
require_once __DIR__ . '/proof.php';

const PINZ_HUB_MAX_BODY = 262144;
const PINZ_HUB_MAX_NOTES = 50;
const PINZ_SESSION_SECS = 180 * 86400;
const PINZ_TARGET_KEYS = ['pinzId', 'domId', 'selector', 'container', 'tag', 'label', 'href', 'table'];
const PINZ_NOTE_MAX = ['page_key' => 2000, 'document_id' => 2500, 'clean_url' => 2000, 'title' => 1000,
    'version' => 100, 'note' => 5000, 'quote' => 2000];
const PINZ_DATA_MAX = 8192;      // bytes of the `data` object as JSON
const PINZ_EXPORT_PAGE = 500;
const PINZ_KEY_MIN = 32;         // a shorter secret in the config counts as missing
const PINZ_ROLES = ['member', 'editor'];
const PINZ_VISIBILITY = ['members', 'app']; // 'app': off the board, only for a page that asks for the `app`
const PINZ_APP_NAME = '/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/D';
const PINZ_APP_FILTER = 10;      // names in one `app` query

function pinz_handle_hub(): never
{
    $f = pinz_family();
    if ($f === null) pinz_json(404, ['error' => 'not_found']);
    header('X-Content-Type-Options: nosniff');
    // dev mode drops the cookie protections, so it must never serve HTTPS.
    if ($f['dev'] && (!in_array(strtolower($_SERVER['HTTPS'] ?? ''), ['', 'off'], true)
        || str_contains(strtolower($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ''), 'https')
        || ($_SERVER['SERVER_PORT'] ?? '') === '443'
        || str_starts_with(strtolower($f['hub_origin']), 'https:'))) {
        pinz_json(503, ['error' => 'dev_mode_on_https']);
    }
    $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
    try {
        if (str_starts_with($path, '/k/')) pinz_hub_link($f, substr($path, 3));
        pinz_hub_api($f, $path);
    } catch (Throwable $e) {
        pinz_log('hub error: ' . $e->getMessage());
        pinz_json(500, ['error' => 'server_error']);
    }
}

// True when $url is on one of $origins. The URL must start with the exact origin, and only a path,
// a query or a fragment can follow. So credentials, other ports and longer host names fail.
function pinz_url_on(string $url, array $origins): bool
{
    if (preg_match('/[\x00-\x1f\x7f]/', $url)) return false;
    foreach ($origins as $o) {
        if (str_starts_with($url, $o) && in_array(substr($url, strlen($o), 1), ['', '/', '?', '#'], true)) return true;
    }
    return false;
}

// $session: the session cookie; otherwise the marker that pinz.js reads. An empty value removes the cookie.
function pinz_hub_cookie(array $f, bool $session, string $value): void
{
    $name = !$session ? 'pinz_m' : ($f['dev'] ? 'pinz_s' : '__Host-pinz_s');
    $opts = ['expires' => $value === '' ? 1 : time() + PINZ_SESSION_SECS, 'path' => '/',
        'secure' => !$f['dev'], 'httponly' => $session, 'samesite' => 'Lax'];
    if (!$session && !$f['dev']) $opts['domain'] = $f['cookie_domain'];
    setcookie($name, $value, $opts);
}

function pinz_hub_session_hash(array $f): string
{
    $v = $_COOKIE[$f['dev'] ? 'pinz_s' : '__Host-pinz_s'] ?? '';
    return is_string($v) && $v !== '' ? hash('sha256', $v) : '';
}

// --- GET /k/<token> ---

function pinz_hub_page(int $code, string $body): never
{
    http_response_code($code);
    header('Content-Type: text/html; charset=utf-8');
    echo '<!doctype html><html lang="en"><head><meta charset="utf-8">'
        . '<meta name="viewport" content="width=device-width,initial-scale=1"><title>Pinz</title></head>'
        . '<body style="font:16px/1.5 system-ui,sans-serif;max-width:40rem;margin:0 auto;padding:1rem">'
        . $body . '</body></html>';
    exit;
}

function pinz_hub_link(array $f, string $token): never
{
    header('Referrer-Policy: no-referrer');
    header('Cache-Control: no-store');
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
        header('Allow: GET');
        pinz_hub_page(405, '<p>Method not allowed.</p>');
    }
    $db = pinz_db();
    $q = $db->prepare('SELECT id FROM members WHERE token_hash = ? AND revoked_at IS NULL');
    $q->execute([hash('sha256', $token)]);
    $member = $q->fetchColumn();
    // An open read cursor makes a later write fail at once, without the busy timeout. Close each one first.
    $q->closeCursor();
    if ($member === false) pinz_hub_page(403, '<p>This link does not work. Ask the owner for a new link.</p>');

    $sid = bin2hex(random_bytes(32));
    $db->prepare('DELETE FROM sessions WHERE expires_at <= ?')->execute([pinz_now()]);
    $db->prepare('INSERT INTO sessions (id_hash, member_id, created_at, expires_at) VALUES (?,?,?,?)')
        ->execute([hash('sha256', $sid), $member, pinz_now(), gmdate('Y-m-d\TH:i:s\Z', time() + PINZ_SESSION_SECS)]);
    pinz_hub_cookie($f, true, $sid);
    pinz_hub_cookie($f, false, '1');

    $to = $_GET['to'] ?? '';
    if (is_string($to) && pinz_url_on($to, array_merge(...array_values($f['projects'])))) {
        header('Location: ' . $to, true, 303);
        exit;
    }
    $links = '';
    foreach ($f['projects'] as $name => $origins) {
        $links .= '<li><a href="' . pinz_h($origins[0]) . '/" rel="noreferrer">' . pinz_h((string) $name) . '</a></li>';
    }
    pinz_hub_page(200, '<p>Your link works. Open a project:</p><ul>' . $links . '</ul>');
}

// --- /api/ ---

function pinz_hub_api(array $f, string $path): never
{
    header('Vary: Origin');
    header('Cache-Control: no-store');
    if ($path === '/api/export' || $path === '/api/notes/status') pinz_hub_machine($f, $path);
    $method = $_SERVER['REQUEST_METHOD'] ?? '';
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    // Projects that own the origin. An empty, "null" or unlisted origin owns none.
    $owned = [];
    foreach ($f['projects'] as $name => $origins) {
        if (in_array($origin, $origins, true)) $owned[] = (string) $name;
    }
    if (!$owned) pinz_json(403, ['error' => 'bad_origin']);
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Credentials: true');
    if ($method === 'OPTIONS') {
        http_response_code(204);
        header('Access-Control-Allow-Methods: GET, POST');
        header('Access-Control-Allow-Headers: Content-Type, X-Pinz');
        header('Access-Control-Max-Age: 600');
        exit;
    }

    $routes = ['/api/me' => ['GET'], '/api/proof' => ['GET'], '/api/notes' => ['GET', 'POST'],
        '/api/notes/withdraw' => ['POST'], '/api/logout' => ['POST']];
    if (!isset($routes[$path])) pinz_json(404, ['error' => 'not_found']);
    if (!in_array($method, $routes[$path], true)) {
        pinz_json(405, ['error' => 'method_not_allowed'], ['Allow: ' . implode(', ', $routes[$path])]);
    }
    if (($_SERVER['HTTP_X_PINZ'] ?? '') !== '1') pinz_json(403, ['error' => 'bad_header']);

    $db = pinz_db();
    $hash = pinz_hub_session_hash($f);
    if ($path === '/api/logout') { // also without a valid session: "forget me" must always clear the cookies
        $db->prepare('DELETE FROM sessions WHERE id_hash = ?')->execute([$hash]);
        pinz_hub_cookie($f, true, '');
        pinz_hub_cookie($f, false, '');
        pinz_json(200, ['result' => 'logged_out']);
    }
    $q = $db->prepare('SELECT m.id, m.name FROM sessions s JOIN members m ON m.id = s.member_id
        WHERE s.id_hash = ? AND s.expires_at > ? AND m.revoked_at IS NULL');
    $q->execute([$hash, pinz_now()]);
    $me = $q->fetch();
    $q->closeCursor();
    if (!$me) {
        pinz_hub_cookie($f, false, '');
        pinz_json(401, ['error' => 'unauthorized']);
    }

    $in = null;
    if ($method === 'POST') $in = pinz_hub_body();
    $project = $method === 'POST' ? ($in->project ?? null) : ($_GET['project'] ?? null);
    if (!in_array($project, $owned, true)) pinz_json(403, ['error' => 'wrong_project']);

    if ($path === '/api/me') pinz_json(200, ['id' => (int) $me['id'], 'name' => $me['name'], 'role' => pinz_role($db, (int) $me['id'], $project)]);
    if ($path === '/api/proof') {
        $secret = pinz_hub_key($f, $project, 'proof');
        if ($secret === '') pinz_json(503, ['error' => 'not_configured']);
        $exp = time() + PINZ_PROOF_SECS;
        pinz_json(200, ['proof' => pinz_proof_make(['id' => (int) $me['id'], 'name' => $me['name'],
            'role' => pinz_role($db, (int) $me['id'], $project), 'project' => $project, 'exp' => $exp], $secret),
            'expires_at' => gmdate('Y-m-d\TH:i:s\Z', $exp)]);
    }
    if ($path === '/api/notes/withdraw') pinz_hub_withdraw($db, (int) $me['id'], $project, $in->id ?? null);
    if ($method === 'GET') pinz_hub_board($db, (int) $me['id'], $project);

    $notes = $in->notes ?? null;
    if (!is_array($notes)) pinz_json(422, ['error' => 'invalid', 'field' => 'notes']);
    if (count($notes) > PINZ_HUB_MAX_NOTES) pinz_json(413, ['error' => 'too_many', 'field' => 'notes']);
    $results = [];
    foreach ($notes as $n) {
        $results[] = pinz_hub_save($db, $f, (int) $me['id'], $project, $n);
    }
    pinz_json(200, ['results' => $results]);
}

function pinz_role(PDO $db, int $member, string $project): string
{
    $q = $db->prepare('SELECT role FROM roles WHERE member_id = ? AND project = ?');
    $q->execute([$member, $project]);
    $role = $q->fetchColumn();
    $q->closeCursor();
    return in_array($role, PINZ_ROLES, true) ? $role : 'member';
}

// A secret of a project from the config ('export' or 'proof'). '' when it is missing or too short.
function pinz_hub_key(array $f, string $project, string $kind): string
{
    $key = $f['keys'][$project][$kind] ?? '';
    return is_string($key) && strlen($key) >= PINZ_KEY_MIN ? $key : '';
}

// --- Server scripts of a project: the export and the status. A secret header, no session and no CORS headers. ---

function pinz_hub_machine(array $f, string $path): never
{
    $allow = $path === '/api/export' ? 'GET' : 'POST';
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== $allow) pinz_json(405, ['error' => 'method_not_allowed'], ["Allow: $allow"]);
    $in = $allow === 'POST' ? pinz_hub_body() : null;
    $project = $in ? ($in->project ?? null) : ($_GET['project'] ?? null);
    // One answer for an unknown project, a missing secret and a wrong secret.
    $key = is_string($project) && isset($f['projects'][$project]) ? pinz_hub_key($f, $project, 'export') : '';
    $given = hash_equals(hash('sha256', $key), hash('sha256', (string) ($_SERVER['HTTP_X_PINZ_KEY'] ?? '')));
    if ($key === '' || !$given) pinz_json(403, ['error' => 'bad_key']);
    if ($in) pinz_hub_status(pinz_db(), $project, $in);
    pinz_hub_export(pinz_db(), $project);
}

// Records in the order of their last change. `since` is the `next` value of the last answer.
function pinz_hub_export(PDO $db, string $project): never
{
    $since = $_GET['since'] ?? '0';
    if (!is_string($since) || !preg_match('/^\d{1,15}$/D', $since)) pinz_json(422, ['error' => 'invalid', 'field' => 'since']);
    // A revoked member has no rights any more, so the role is "member" again.
    $q = $db->prepare("SELECT n.*, m.name AS author,
        CASE WHEN m.revoked_at IS NULL THEN COALESCE(r.role, 'member') ELSE 'member' END AS role
        FROM notes n JOIN members m ON m.id = n.member_id
        LEFT JOIN roles r ON r.member_id = n.member_id AND r.project = n.project
        WHERE n.project = ? AND n.rev > ? ORDER BY n.rev LIMIT " . (PINZ_EXPORT_PAGE + 1));
    $q->execute([$project, (int) $since]);
    $rows = $q->fetchAll();
    $more = count($rows) > PINZ_EXPORT_PAGE;
    $rows = array_slice($rows, 0, PINZ_EXPORT_PAGE);
    $records = array_map(fn($r) => pinz_note_out($r) + ['member_id' => (int) $r['member_id'], 'role' => $r['role'],
        'sent_role' => $r['sent_role'], 'withdrawn_at' => $r['withdrawn_at']], $rows);
    pinz_json(200, ['project' => $project, 'records' => $records,
        'next' => $rows ? (int) end($rows)['rev'] : (int) $since, 'more' => $more]);
}

function pinz_hub_status(PDO $db, string $project, stdClass $in): never
{
    $id = $in->id ?? null;
    $status = $in->status ?? null;
    $reason = $in->reason ?? '';
    if (!is_string($id)) pinz_json(422, ['error' => 'invalid', 'field' => 'id']);
    if (!in_array($status, ['open', 'accepted', 'rejected'], true)) pinz_json(422, ['error' => 'invalid', 'field' => 'status']);
    if (!is_string($reason)) pinz_json(422, ['error' => 'invalid_type', 'field' => 'reason']);
    if (mb_strlen($reason) > 500) pinz_json(422, ['error' => 'too_long', 'field' => 'reason']);
    // An identical repeat changes nothing, so the note does not come back in the next export.
    $q = $db->prepare('UPDATE notes SET status = ?, reason = ?
        WHERE id = ? AND project = ? AND withdrawn_at IS NULL AND (status <> ? OR reason <> ?)');
    $q->execute([$status, $reason, $id, $project, $status, $reason]);
    if ($q->rowCount() > 0) pinz_json(200, ['result' => 'updated']);
    $q = $db->prepare('SELECT withdrawn_at IS NOT NULL FROM notes WHERE id = ? AND project = ?');
    $q->execute([$id, $project]);
    $gone = $q->fetchColumn();
    if ($gone === false) pinz_json(404, ['error' => 'not_found']);
    if ($gone) pinz_json(410, ['error' => 'withdrawn']);
    pinz_json(200, ['result' => 'unchanged']);
}

// The JSON body as objects, so that {} and [] in a highlight stay different.
function pinz_hub_body(): stdClass
{
    if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') {
        pinz_json(415, ['error' => 'unsupported_media_type']);
    }
    if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > PINZ_HUB_MAX_BODY) pinz_json(413, ['error' => 'too_large']);
    $raw = (string) file_get_contents('php://input', false, null, 0, PINZ_HUB_MAX_BODY + 1);
    if (strlen($raw) > PINZ_HUB_MAX_BODY) pinz_json(413, ['error' => 'too_large']);
    $in = json_decode($raw, false, 64);
    if (!$in instanceof stdClass) pinz_json(400, ['error' => 'invalid_json']);
    return $in;
}

// ISO 8601 UTC with milliseconds, so that string order is time order. Null when not valid.
function pinz_hub_time(mixed $v): ?string
{
    if (!is_string($v) || !preg_match('/^(\d{4})-(\d\d)-(\d\d)T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d{1,9})?Z$/D', $v, $m)
        || !checkdate((int) $m[2], (int) $m[3], (int) $m[1])) return null;
    return substr($v, 0, 19) . '.' . substr(str_pad(substr($m[5] ?? '', 1), 3, '0'), 0, 3) . 'Z';
}

// Returns the columns of a valid note, or [error code, field name] as a list.
function pinz_hub_check(stdClass $n, array $origins): array
{
    $id = $n->id ?? null;
    if (!is_string($id) || !preg_match('/^[A-Za-z0-9_-]{8,64}$/D', $id)) return ['invalid', 'id'];
    $visibility = $n->visibility ?? 'members';
    if (!in_array($visibility, PINZ_VISIBILITY, true)) return ['invalid', 'visibility'];
    $kind = $n->kind ?? null;
    if (!in_array($kind, ['page', 'site', 'element', 'text'], true)) return ['invalid', 'kind'];
    $row = ['kind' => $kind, 'visibility' => $visibility];
    foreach (PINZ_NOTE_MAX as $key => $max) {
        $v = $n->$key ?? '';
        if (!is_string($v)) return ['invalid_type', $key];
        if (mb_strlen($v) > $max) return ['too_long', $key];
        $row[$key] = $v;
    }
    if (!pinz_url_on($row['clean_url'], $origins)) return ['invalid', 'clean_url'];

    $app = $n->app ?? '';
    if (!is_string($app)) return ['invalid_type', 'app'];
    if ($app !== '' && !preg_match(PINZ_APP_NAME, $app)) return ['invalid', 'app'];
    if ($visibility === 'app' && $app === '') return ['invalid', 'visibility']; // no reader could ask for it
    $row['app'] = $app;
    $data = $n->data ?? null;
    if ($data !== null && !$data instanceof stdClass) return ['invalid_type', 'data'];

    $target = $n->target ?? null;
    if ($target !== null) {
        if (!$target instanceof stdClass) return ['invalid_type', 'target'];
        foreach ((array) $target as $key => $v) {
            if (!in_array($key, PINZ_TARGET_KEYS, true) || !is_string($v)) return ['invalid_type', 'target'];
            if (mb_strlen($v) > 2000) return ['too_long', 'target'];
        }
    }
    $highlight = $n->highlight ?? null;
    if ($highlight !== null && !$highlight instanceof stdClass) return ['invalid_type', 'highlight'];
    foreach (['target' => $target, 'highlight' => $highlight, 'data' => $data] as $key => $v) {
        $json = json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($json === false) return ['invalid', $key];
        if ($key === 'highlight' && strlen($json) > 16384) return ['too_long', $key];
        if ($key === 'data' && strlen($json) > PINZ_DATA_MAX) return ['too_long', $key];
        $row[$key] = $json;
    }
    foreach (['created_at', 'updated_at'] as $key) {
        $row[$key] = pinz_hub_time($n->$key ?? null);
        if ($row[$key] === null) return ['invalid', $key];
    }
    return $row;
}

// Creates or updates one note. The write lock makes the read and the write one step.
function pinz_hub_save(PDO $db, array $f, int $member, string $project, mixed $n): array
{
    $id = $n instanceof stdClass && is_string($n->id ?? null) && strlen($n->id) <= 64 ? $n->id : '';
    if (!$n instanceof stdClass) return ['id' => $id, 'result' => 'invalid_type', 'field' => 'note'];
    $row = pinz_hub_check($n, $f['projects'][$project]);
    if (array_is_list($row)) return ['id' => $id, 'result' => $row[0], 'field' => $row[1]];

    try {
        $db->exec('BEGIN IMMEDIATE');
        $q = $db->prepare('SELECT * FROM notes WHERE id = ?');
        $q->execute([$id]);
        $old = $q->fetch();
        $q->closeCursor();
        if ($old) {
            if ((int) $old['member_id'] !== $member || $old['project'] !== $project) {
                $result = 'conflict';
            } elseif ($old['withdrawn_at'] !== null) {
                $result = 'withdrawn';
            } else {
                unset($row['created_at']); // the first value stays
                if ($row['updated_at'] < $old['updated_at'] || $row === array_intersect_key(array_replace($row, $old), $row)) {
                    $result = 'unchanged';
                } else {
                    $row['sent_role'] = pinz_role($db, $member, $project); // after the comparison: a role change alone is no update
                    $set = implode(', ', array_map(fn($k) => "$k = ?", array_keys($row)));
                    $db->prepare("UPDATE notes SET $set WHERE id = ?")->execute([...array_values($row), $id]);
                    $result = 'updated';
                }
            }
        } else {
            $q = $db->prepare('SELECT COUNT(*) FROM notes WHERE member_id = ? AND received_at >= ?');
            $q->execute([$member, gmdate('Y-m-d\TH:i:s\Z', time() - 3600)]);
            $recent = (int) $q->fetchColumn();
            $q->closeCursor();
            if ($recent >= $f['notes_per_hour']) {
                $result = 'rate_limited';
            } else {
                $row += ['id' => $id, 'member_id' => $member, 'project' => $project, 'received_at' => pinz_now(),
                    'sent_role' => pinz_role($db, $member, $project)];
                $db->prepare('INSERT INTO notes (' . implode(', ', array_keys($row)) . ') VALUES ('
                    . implode(',', array_fill(0, count($row), '?')) . ')')->execute(array_values($row));
                $result = 'created';
            }
        }
        $db->exec('COMMIT');
    } catch (Throwable $e) {
        try { $db->exec('ROLLBACK'); } catch (Throwable) {}
        pinz_log('note error: ' . $e->getMessage());
        $result = 'server_error';
    }
    return ['id' => $id, 'result' => $result];
}

// SQL that removes the content of a note and keeps the row (withdraw by the author, delete by the owner).
function pinz_note_erase_sql(): string
{
    return "UPDATE notes SET page_key = '', document_id = '', clean_url = '', title = '', version = '',
        note = '', quote = '', target = 'null', highlight = 'null', app = '', data = 'null', reason = '', withdrawn_at = ? WHERE withdrawn_at IS NULL";
}

function pinz_hub_withdraw(PDO $db, int $member, string $project, mixed $id): never
{
    if (!is_string($id)) pinz_json(422, ['error' => 'invalid', 'field' => 'id']);
    $q = $db->prepare('SELECT member_id FROM notes WHERE id = ? AND project = ?');
    $q->execute([$id, $project]);
    $author = $q->fetchColumn();
    $q->closeCursor();
    if ($author === false) pinz_json(404, ['error' => 'not_found']);
    if ((int) $author !== $member) pinz_json(403, ['error' => 'not_author']);
    $db->prepare(pinz_note_erase_sql() . ' AND id = ?')->execute([pinz_now(), $id]);
    pinz_json(200, ['result' => 'withdrawn']);
}

// The public fields of a note. An explicit list: no member id, no token, no session value can leave the hub.
function pinz_note_out(array $r): array
{
    $note = [];
    foreach (['id', 'kind', 'page_key', 'document_id', 'clean_url', 'title', 'version', 'note', 'quote', 'app', 'visibility'] as $k) $note[$k] = $r[$k];
    foreach (['target', 'highlight', 'data'] as $k) $note[$k] = json_decode($r[$k]);
    foreach (['created_at', 'updated_at', 'author', 'status', 'reason', 'received_at'] as $k) $note[$k] = $r[$k];
    return $note;
}

function pinz_hub_board(PDO $db, int $member, string $project): never
{
    $sql = "SELECT n.*, m.name AS author FROM notes n JOIN members m ON m.id = n.member_id
        WHERE n.project = ? AND n.withdrawn_at IS NULL";
    $args = [$project];
    // Without `app`: the board. With `app`: the records of these types, on the board or not.
    if (isset($_GET['app'])) {
        $apps = is_string($_GET['app']) ? explode(',', $_GET['app']) : [];
        if (!$apps || count($apps) > PINZ_APP_FILTER || preg_grep(PINZ_APP_NAME, $apps) !== $apps) {
            pinz_json(422, ['error' => 'invalid', 'field' => 'app']);
        }
        $sql .= ' AND n.app IN (' . implode(',', array_fill(0, count($apps), '?')) . ')';
        $args = array_merge($args, $apps);
    } else {
        $sql .= " AND n.visibility = 'members'";
    }
    if (isset($_GET['page_key'])) {
        if (!is_string($_GET['page_key'])) pinz_json(422, ['error' => 'invalid', 'field' => 'page_key']);
        $sql .= ' AND n.page_key = ?';
        $args[] = $_GET['page_key'];
    }
    $q = $db->prepare($sql . ' ORDER BY n.received_at DESC, n.seq DESC LIMIT 500');
    $q->execute($args);
    $notes = [];
    foreach ($q as $r) $notes[] = pinz_note_out($r) + ['mine' => (int) $r['member_id'] === $member];
    pinz_json(200, ['notes' => $notes]);
}
