<?php
// Members hub tests (brief B11). run.php includes this file and provides start_server(), req() and check().
declare(strict_types=1);

const SITE_A = 'http://127.0.0.1:41001';   // project "alpha": no server is necessary, only the Origin text
const SITE_B = 'https://beta.example.ro';  // project "beta"

$family = ['projects' => ['alpha' => [SITE_A], 'beta' => [SITE_B]], 'cookie_domain' => 'example.ro',
    'hub_origin' => 'https://pinz.example.ro'];
$devFamily = ['dev' => true, 'hub_origin' => 'http://127.0.0.1:41000'] + $family;

// All Set-Cookie lines of the last request (req() keeps only one header for each name).
function reqc(string $method, string $url, array $headers = [], ?string $body = null): array
{
    $ctx = stream_context_create(['http' => [
        'method' => $method, 'header' => implode("\r\n", $headers), 'content' => $body ?? '',
        'ignore_errors' => true, 'follow_location' => 0,
    ]]);
    $res = @file_get_contents($url, false, $ctx);
    $h = [];
    $cookies = [];
    $status = 0;
    foreach ($http_response_header ?? [] as $line) {
        if (preg_match('#^HTTP/\S+ (\d+)#', $line, $m)) $status = (int) $m[1];
        elseif (str_contains($line, ':')) {
            [$k, $v] = explode(':', $line, 2);
            $h[strtolower($k)] = trim($v);
            if (strtolower($k) === 'set-cookie') $cookies[explode('=', trim($v))[0]] = trim($v);
        }
    }
    return [$status, $h, (string) $res, $cookies];
}

function owner_post(array $s, array $fields, bool $csrf = true): array
{
    global $auth;
    [, , $html] = req('GET', $s['origin'] . '/pinz/inbox/?view=members', $auth);
    preg_match('/name="csrf" value="([0-9a-f]+)"/', $html, $m);
    if ($csrf) $fields['csrf'] = $m[1] ?? '';
    return req('POST', $s['origin'] . '/pinz/inbox/', array_merge($auth, ['Content-Type: application/x-www-form-urlencoded']), http_build_query($fields));
}

// Adds a member and returns the token of the link.
function add_member(array $s, string $name): string
{
    [, , $html] = owner_post($s, ['view' => 'members', 'action' => 'add', 'name' => $name]);
    preg_match('#/k/([0-9a-f]{64})</code>#', $html, $m);
    return $m[1] ?? '';
}

// Uses the link and returns the headers for API calls.
function login(array $s, string $token, string $origin = SITE_A, bool $dev = false): array
{
    [, , , $c] = reqc('GET', $s['origin'] . "/k/$token");
    $name = $dev ? 'pinz_s' : '__Host-pinz_s';
    $pair = explode(';', $c[$name] ?? "$name=none")[0];
    return ["Origin: $origin", 'X-Pinz: 1', "Cookie: $pair"];
}

function note(string $id, array $over = []): array
{
    return $over + ['id' => $id, 'kind' => 'page', 'page_key' => '/p.html', 'document_id' => 'pinz:alpha:/p.html:body',
        'clean_url' => SITE_A . '/p.html', 'title' => 'Page', 'version' => '1', 'note' => 'A note', 'quote' => '',
        'target' => null, 'highlight' => null, 'created_at' => '2026-12-01T10:00:00.000Z', 'updated_at' => '2026-12-01T10:00:00.000Z'];
}

function api(array $s, string $method, string $path, array $headers, mixed $body = null): array
{
    if ($body !== null) {
        $headers[] = 'Content-Type: application/json';
        if (!is_string($body)) $body = json_encode($body);
    }
    [$st, $h, $b, $c] = reqc($method, $s['origin'] . $path, $headers, $body);
    return [$st, json_decode($b, true), $h, $c, $b];
}

// Sends notes and returns the result words, joined with commas.
function send(array $s, array $who, array $notes, string $project = 'alpha'): string
{
    [$st, $d] = api($s, 'POST', '/api/notes', $who, ['project' => $project, 'notes' => $notes]);
    return isset($d['results']) ? implode(',', array_column($d['results'], 'result')) : "http $st " . ($d['error'] ?? '');
}

function board(array $s, array $who, string $query = 'project=alpha'): array
{
    [, $d] = api($s, 'GET', "/api/notes?$query", $who);
    return array_column($d['notes'] ?? [], null, 'id');
}

function sql(array $s, string $query): mixed
{
    return (new PDO('sqlite:' . $s['db']))->query($query)->fetchColumn();
}

// Sends the same kind of request to several servers at the same time. Returns the bodies.
function parallel(array $requests): array
{
    $socks = [];
    foreach ($requests as [$s, $headers, $body]) {
        $p = parse_url($s['origin']);
        $sock = fsockopen($p['host'], $p['port']);
        $socks[] = [$sock, "POST /api/notes HTTP/1.0\r\nHost: {$p['host']}\r\n" . implode("\r\n", $headers)
            . "\r\nContent-Type: application/json\r\nContent-Length: " . strlen($body) . "\r\n\r\n" . $body];
    }
    foreach ($socks as [$sock, $raw]) fwrite($sock, $raw);
    return array_map(function ($x) {
        $res = stream_get_contents($x[0]);
        fclose($x[0]);
        return (string) substr((string) strstr($res, "\r\n\r\n"), 4);
    }, $socks);
}

// --- Database versions ---

$old = new PDO("sqlite:$tmp/upgrade.sqlite");
$old->exec('CREATE TABLE submissions (id INTEGER PRIMARY KEY AUTOINCREMENT, submission_id TEXT NOT NULL UNIQUE,
    content_hash TEXT NOT NULL, site TEXT NOT NULL, scope TEXT NOT NULL, message TEXT NOT NULL,
    page_url TEXT NOT NULL DEFAULT "", page_title TEXT NOT NULL DEFAULT "", version TEXT NOT NULL DEFAULT "",
    quote TEXT NOT NULL DEFAULT "", element_label TEXT NOT NULL DEFAULT "", element_selector TEXT NOT NULL DEFAULT "",
    element_tag TEXT NOT NULL DEFAULT "", reply_email TEXT NOT NULL DEFAULT "", status TEXT NOT NULL DEFAULT "open",
    received_at TEXT NOT NULL, ip_hash TEXT NOT NULL);
    CREATE INDEX idx_sub_ip ON submissions (ip_hash, received_at);
    CREATE INDEX idx_sub_status ON submissions (status, id);
    INSERT INTO submissions (submission_id, content_hash, site, scope, message, received_at, ip_hash)
        VALUES ("old-0001-aaaa", "x", "demo", "site", "Before upgrade", "2026-12-01T00:00:00Z", "y");
    PRAGMA user_version=1');
$old = null;
$up = start_server('upgrade');
[$st, , $html] = req('GET', $up['origin'] . '/pinz/inbox/', $auth);
check('version 1 database upgrades to 4 and keeps its rows', $st === 200 && str_contains($html, 'Before upgrade')
    && (int) sql($up, 'PRAGMA user_version') === 4 && (int) sql($up, 'SELECT COUNT(*) FROM notes') === 0, "$st");
check('new database gets version 4 with all tables', (int) sql($s, 'PRAGMA user_version') === 4
    && (int) sql($s, "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name IN ('submissions','members','sessions','notes','roles')") === 5);

[$st] = req('GET', $s['origin'] . '/api/me', ['Origin: ' . SITE_A, 'X-Pinz: 1']);
check('API answers 404 without a family config', $st === 404, (string) $st);
[$st] = req('GET', $s['origin'] . '/k/abc');
check('/k/ answers 404 without a family config', $st === 404, (string) $st);

// --- Members page ---

$hub = start_server('hub', ['family' => $family, 'anonymous' => false]);
[$st] = post_json($hub, $valid);
check('anonymous submit answers 404 when it is off', $st === 404, (string) $st);
[$st] = req('GET', $hub['origin'] . '/pinz/inbox/?view=members');
check('members page without auth returns 401', $st === 401, (string) $st);
[$st] = owner_post($hub, ['view' => 'members', 'action' => 'add', 'name' => 'Eve'], false);
check('add member without CSRF returns 403', $st === 403, (string) $st);

$tokA = add_member($hub, 'Ana <b>');
$tokB = add_member($hub, '=Bob');
check('add member shows a link', strlen($tokA) === 64 && strlen($tokB) === 64 && $tokA !== $tokB);
[, , $html] = req('GET', $hub['origin'] . '/pinz/inbox/?view=members', $auth);
check('members page escapes the name and does not show the link again',
    str_contains($html, 'Ana &lt;b&gt;') && !str_contains($html, 'Ana <b>') && !str_contains($html, $tokA));
check('the hub stores only the hash of the token', sql($hub, 'SELECT token_hash FROM members ORDER BY id LIMIT 1') === hash('sha256', $tokA));
[$st] = owner_post($hub, ['view' => 'members', 'action' => 'add', 'name' => '  ']);
check('empty member name returns 400', $st === 400, (string) $st);

// --- /k/ ---

$to = SITE_A . '/p.html?x=1';
[$st, $h, , $c] = reqc('GET', $hub['origin'] . "/k/$tokA?to=" . rawurlencode($to));
check('valid link with good "to" answers 303', $st === 303 && ($h['location'] ?? '') === $to, "$st " . ($h['location'] ?? ''));
check('link answer has no-referrer and no-store', ($h['referrer-policy'] ?? '') === 'no-referrer' && ($h['cache-control'] ?? '') === 'no-store');
$sc = $c['__Host-pinz_s'] ?? '';
check('session cookie: __Host-, HttpOnly, Secure, Lax, Path=/, 180 days, no Domain',
    preg_match('/^__Host-pinz_s=[0-9a-f]{64};/', $sc) === 1 && stripos($sc, '; HttpOnly') !== false && stripos($sc, '; secure') !== false
    && stripos($sc, '; SameSite=Lax') !== false && preg_match('#; path=/(;|$)#i', $sc) === 1
    && preg_match('/Max-Age=(15552000|15551999)\b/i', $sc) === 1 && stripos($sc, 'domain=') === false, $sc);
$mc = $c['pinz_m'] ?? '';
check('marker cookie: Domain, Secure, Lax, readable by scripts',
    str_starts_with($mc, 'pinz_m=1;') && stripos($mc, 'domain=example.ro') !== false && stripos($mc, '; secure') !== false
    && stripos($mc, '; SameSite=Lax') !== false && stripos($mc, 'httponly') === false, $mc);
$sid = explode(';', explode('=', $sc, 2)[1])[0];
check('the hub stores only the hash of the session', (int) sql($hub, "SELECT COUNT(*) FROM sessions WHERE id_hash = '" . hash('sha256', $sid) . "'") === 1
    && (int) sql($hub, "SELECT COUNT(*) FROM sessions WHERE id_hash = '$sid'") === 0);

$bad = ['prefix trick' => SITE_B . '.evil.com/', 'user-info trick' => SITE_B . '@evil.com/', 'credentials' => 'https://u:p@beta.example.ro/',
    'other scheme' => 'http://beta.example.ro/', 'javascript:' => 'javascript:alert(1)', 'other port' => SITE_B . ':8443/',
    'relative' => '/p.html', 'protocol-relative' => '//beta.example.ro/', 'backslash' => SITE_B . '\\@evil.com/',
    'newline' => SITE_B . "/\r\nX-Evil: 1", 'leading space' => ' ' . SITE_B . '/', 'missing' => null];
foreach ($bad as $label => $value) {
    [$st, $h, $b] = reqc('GET', $hub['origin'] . "/k/$tokA" . ($value === null ? '' : '?to=' . rawurlencode($value)));
    check("bad \"to\" ($label) gives the plain page, no redirect", $st === 200 && !isset($h['location'])
        && str_contains($b, 'href="' . SITE_B . '/"') && !str_contains($b, 'evil'), "$st " . ($h['location'] ?? ''));
}
[$st, $h] = reqc('GET', $hub['origin'] . "/k/$tokA?to[]=x");
check('"to" as an array gives the plain page', $st === 200 && !isset($h['location']), (string) $st);
[$st, $h, , $c] = reqc('GET', $hub['origin'] . '/k/' . str_repeat('0', 64));
check('unknown token answers 403 without cookies', $st === 403 && !$c && ($h['referrer-policy'] ?? '') === 'no-referrer', (string) $st);
$before = (int) sql($hub, 'SELECT COUNT(*) FROM sessions');
[$st] = reqc('HEAD', $hub['origin'] . "/k/$tokA");
check('HEAD on a link makes no session', $st === 405 && (int) sql($hub, 'SELECT COUNT(*) FROM sessions') === $before, (string) $st);

// --- CORS and refusals ---

$a = login($hub, $tokA);
$b = login($hub, $tokB);
[$aOrigin, $x, $aCookie] = $a;

[$st, $h] = req('OPTIONS', $hub['origin'] . '/api/notes', [$aOrigin, 'Access-Control-Request-Method: POST']);
check('preflight from a listed origin works without a session', $st === 204 && ($h['access-control-allow-origin'] ?? '') === SITE_A
    && ($h['access-control-allow-credentials'] ?? '') === 'true' && str_contains($h['access-control-allow-headers'] ?? '', 'X-Pinz')
    && str_contains($h['access-control-allow-headers'] ?? '', 'Content-Type') && ($h['vary'] ?? '') === 'Origin', "$st");
[$st, $h] = req('OPTIONS', $hub['origin'] . '/api/notes', ['Origin: https://evil.example']);
check('preflight from an unlisted origin is refused without CORS headers', $st === 403 && !isset($h['access-control-allow-origin']), (string) $st);
[$st, $d, $h] = api($hub, 'GET', '/api/me?project=alpha', $a);
check('/api/me returns only the id, the name and the role, with CORS headers', $st === 200
    && $d === ['id' => (int) sql($hub, "SELECT id FROM members WHERE name = 'Ana <b>'"), 'name' => 'Ana <b>', 'role' => 'member']
    && ($h['access-control-allow-origin'] ?? '') === SITE_A && ($h['access-control-allow-credentials'] ?? '') === 'true'
    && ($h['vary'] ?? '') === 'Origin', "$st " . json_encode($d));
foreach (['missing' => null, '"null"' => 'null', 'unlisted' => 'https://evil.example', 'prefix trick' => SITE_B . '.evil.com',
    'trailing slash' => SITE_A . '/'] as $label => $o) {
    [$st, , $h] = api($hub, 'GET', '/api/me?project=alpha', array_merge($o === null ? [] : ["Origin: $o"], [$x, $aCookie]));
    check("Origin $label is refused", $st === 403 && !isset($h['access-control-allow-origin']), (string) $st);
}
[$st, $d] = api($hub, 'GET', '/api/me?project=alpha', ['Origin: ' . SITE_B, $x, $aCookie]);
check('origin of another project is refused (read)', $st === 403 && $d['error'] === 'wrong_project', "$st");
check('origin of another project is refused (write)', send($hub, ['Origin: ' . SITE_B, $x, $aCookie], [note('note-cross-1')]) === 'http 403 wrong_project');
[$st] = api($hub, 'GET', '/api/me', $a);
check('missing project is refused', $st === 403, (string) $st);
[$st] = api($hub, 'GET', '/api/me?project=alpha', [$aOrigin, $aCookie]);
check('missing X-Pinz header is refused', $st === 403, (string) $st);
[$st] = api($hub, 'POST', '/api/notes', [$aOrigin, $aCookie], ['project' => 'alpha', 'notes' => [note('note-nohdr-1')]]);
check('write without X-Pinz header stores nothing', $st === 403 && (int) sql($hub, 'SELECT COUNT(*) FROM notes') === 0, (string) $st);
[$st, $d, $h, $c] = api($hub, 'GET', '/api/me?project=alpha', [$aOrigin, $x]);
check('no session answers 401 and clears the marker', $st === 401 && ($h['access-control-allow-origin'] ?? '') === SITE_A
    && str_contains($c['pinz_m'] ?? '', 'Max-Age=0') && stripos($c['pinz_m'] ?? '', 'domain=example.ro') !== false, "$st " . json_encode($c));
[$st] = api($hub, 'GET', '/api/me?project=alpha', [$aOrigin, $x, 'Cookie: __Host-pinz_s=' . str_repeat('a', 64)]);
check('unknown session answers 401', $st === 401, (string) $st);
[$st] = api($hub, 'GET', '/api/me?project=alpha', [$aOrigin, $x, 'Cookie: pinz_s=' . explode('=', $aCookie)[1]]);
check('session under the dev cookie name is not accepted', $st === 401, (string) $st);
[$st] = api($hub, 'PUT', '/api/notes', $a);
check('wrong method returns 405', $st === 405, (string) $st);

// --- Notes ---

$target = ['pinzId' => '', 'domId' => '', 'selector' => 'body > p:nth-of-type(1)', 'container' => 'body', 'tag' => 'p',
    'label' => 'Text <i>', 'href' => '', 'table' => ''];
$el = note('note-elem-0001', ['kind' => 'element', 'target' => $target, 'note' => "=1+1 <script>x</script>\nRată 😀"]);
$hlJson = '{"id":"h1","target":{"selector":[]},"bodies":[],"meta":{},"note":"Ș"}';
$raw = str_replace('"HL"', $hlJson, json_encode(['project' => 'alpha', 'notes' => [
    note('note-text-0001', ['kind' => 'text', 'note' => '', 'quote' => 'quoted', 'highlight' => 'HL', 'page_key' => '/q.html'])]]));
check('new note is created', send($hub, $a, [$el]) === 'created');
check('same note again is unchanged', send($hub, $a, [$el]) === 'unchanged');
[, $d] = api($hub, 'POST', '/api/notes', $a, $raw);
check('highlight note is created', ($d['results'][0]['result'] ?? '') === 'created', json_encode($d));
$newer = ['note' => 'Edited', 'updated_at' => '2026-12-02T10:00:00Z'] + $el;
check('newer updated_at updates', send($hub, $a, [$newer]) === 'updated');
check('older updated_at is unchanged', send($hub, $a, [$el]) === 'unchanged' && board($hub, $a)['note-elem-0001']['note'] === 'Edited');
check('update keeps created_at', board($hub, $a)['note-elem-0001']['created_at'] === '2026-12-01T10:00:00.000Z');
check('same id from another member is a conflict', send($hub, $b, [['updated_at' => '2026-12-09T10:00:00Z'] + $el]) === 'conflict'
    && board($hub, $a)['note-elem-0001']['note'] === 'Edited');
check('same id in another project is a conflict',
    send($hub, ['Origin: ' . SITE_B, $x, $aCookie], [['clean_url' => SITE_B . '/x'] + $el], 'beta') === 'conflict');

$invalid = [
    'short id' => ['id' => 'x'], 'kind' => ['kind' => 'other'], 'visibility' => ['visibility' => 'public'],
    'note type' => ['note' => 5], 'long note' => ['note' => str_repeat('a', 5001)], 'long quote' => ['quote' => str_repeat('a', 2001)],
    'foreign clean_url' => ['clean_url' => 'https://evil.example/'], 'other project clean_url' => ['clean_url' => SITE_B . '/'],
    'prefix clean_url' => ['clean_url' => SITE_A . '0/'], 'empty clean_url' => ['clean_url' => ''],
    'target key' => ['target' => ['other' => 'x']], 'target type' => ['target' => 'p'], 'target list' => ['target' => ['a']],
    'long target' => ['target' => ['label' => str_repeat('a', 2001)]], 'highlight type' => ['highlight' => [1]],
    'long highlight' => ['highlight' => ['x' => str_repeat('a', 17000)]], 'date' => ['updated_at' => '2026-13-01T10:00:00Z'],
    'date format' => ['created_at' => 'yesterday'],
];
foreach ($invalid as $label => $over) {
    $res = send($hub, $a, [$over + note('note-bad-00001')]);
    check("note with a bad field is refused: $label", in_array($res, ['invalid', 'invalid_type', 'too_long'], true), $res);
}
check('none of the bad notes is stored', (int) sql($hub, "SELECT COUNT(*) FROM notes WHERE id = 'note-bad-00001'") === 0);
check('one bad note does not stop the others', send($hub, $a, [note('note-good-0001'), 'text', note('note-bad-00002', ['kind' => 'x']),
    note('note-good-0002', ['kind' => 'site'])]) === 'created,invalid_type,invalid,created');
check('highest allowed lengths are accepted', send($hub, $a, [note('note-max-00001', ['note' => str_repeat('ă', 5000), 'quote' => str_repeat('a', 2000)])]) === 'created');
check('more than 50 notes are refused', send($hub, $a, array_map(fn($i) => note("note-many-$i"), range(10, 60))) === 'http 413 too_many');
check('body over 256 KB is refused', send($hub, $a, array_map(fn($i) => note("note-huge-$i", ['note' => str_repeat('a', 5000), 'title' => str_repeat('a', 1000)]), range(10, 59))) === 'http 413 too_large');
[$st] = api($hub, 'POST', '/api/notes', $a, 'not json');
check('invalid JSON returns 400', $st === 400, (string) $st);
[$st] = req('POST', $hub['origin'] . '/api/notes', array_merge($a, ['Content-Type: text/plain']), '{}');
check('non-JSON content type returns 415 (API)', $st === 415, (string) $st);

// --- Board ---

[, $d, , , $json] = api($hub, 'GET', '/api/notes?project=alpha', $b);
$all = board($hub, $b);
$keys = array_keys($all['note-elem-0001']);
sort($keys);
$want = ['app', 'author', 'clean_url', 'created_at', 'data', 'document_id', 'highlight', 'id', 'kind', 'mine', 'note', 'page_key', 'quote',
    'reason', 'received_at', 'status', 'target', 'title', 'updated_at', 'version', 'visibility'];
check('board returns exactly the documented fields', $keys === $want, implode(',', $keys));
check('board returns no token, session or IP', !str_contains($json, $tokA) && !str_contains($json, hash('sha256', $tokA))
    && !str_contains($json, $sid) && !str_contains($json, 'member_id') && !str_contains($json, 'ip_hash'));
check('board shows author and mine', $all['note-elem-0001']['author'] === 'Ana <b>' && $all['note-elem-0001']['mine'] === false
    && board($hub, $a)['note-elem-0001']['mine'] === true);
check('board is newest first', ($d['notes'][0]['id'] ?? '') === 'note-max-00001', $d['notes'][0]['id'] ?? '');
check('target and highlight round-trip, {} stays an object', $all['note-elem-0001']['target'] === $target
    && str_contains($json, '"highlight":' . $hlJson));
check('page_key filters the board', array_keys(board($hub, $a, 'project=alpha&page_key=' . rawurlencode('/q.html'))) === ['note-text-0001']);
[$st, $d] = api($hub, 'GET', '/api/notes?project=beta', ['Origin: ' . SITE_B, $x, $b[2]]);
check('board of the other project is separate', $st === 200 && $d['notes'] === [], "$st");

// --- Withdraw ---

$wd = fn(array $who, string $id, string $project = 'alpha') => api($hub, 'POST', '/api/notes/withdraw', $who, ['project' => $project, 'id' => $id]);
[$st] = $wd($b, 'note-elem-0001');
check('withdraw by another member is refused', $st === 403 && isset(board($hub, $a)['note-elem-0001']), (string) $st);
[$st] = $wd(['Origin: ' . SITE_B, $x, $aCookie], 'note-elem-0001', 'beta');
check('withdraw through another project is refused', $st === 404 && isset(board($hub, $a)['note-elem-0001']), (string) $st);
[$st] = $wd($a, 'note-none-0001');
check('withdraw of an unknown note returns 404', $st === 404, (string) $st);
[$st, $d] = $wd($a, 'note-elem-0001');
check('author can withdraw', $st === 200 && $d['result'] === 'withdrawn' && !isset(board($hub, $b)['note-elem-0001']), "$st");
[$st] = $wd($a, 'note-elem-0001');
check('withdraw again still answers 200', $st === 200, (string) $st);
check('withdraw removes the content of the row',
    sql($hub, "SELECT note || quote || title || clean_url || page_key || target || highlight FROM notes WHERE id = 'note-elem-0001'") === 'nullnull');
check('old copy of a withdrawn note does not come back', send($hub, $a, [$el]) === 'withdrawn' && send($hub, $a, [$newer]) === 'withdrawn'
    && send($hub, $a, [['updated_at' => '2030-01-01T00:00:00Z'] + $el]) === 'withdrawn' && !isset(board($hub, $a)['note-elem-0001']));

// --- Owner inbox of notes ---

send($hub, $b, [note('note-bob-00001', ['note' => '@SUM(A1)', 'title' => 'T <b>x</b>', 'target' => $target, 'kind' => 'element'])]);
$inbox = $hub['origin'] . '/pinz/inbox/';
[$st] = req('GET', $inbox);
check('notes inbox without auth returns 401', $st === 401, (string) $st);
[$st] = req('GET', $inbox . 'export.csv?view=notes');
check('notes export without auth returns 401', $st === 401, (string) $st);
[$st, , $html] = req('GET', $inbox, $auth);
check('inbox of a hub lists the notes and escapes them', $st === 200 && str_contains($html, '@SUM(A1)') && str_contains($html, 'T &lt;b&gt;x&lt;/b&gt;')
    && str_contains($html, 'Ana &lt;b&gt;') && !str_contains($html, '<b>x</b>') && str_contains($html, 'Text &lt;i&gt;'), (string) $st);
[, , $html] = req('GET', "$inbox?view=notes&project=beta", $auth);
check('inbox project filter', !str_contains($html, '@SUM(A1)'));
[$st] = owner_post($hub, ['view' => 'notes', 'id' => 'note-bob-00001', 'status' => 'resolved'], false);
check('note status without CSRF returns 403', $st === 403, (string) $st);
[$st] = owner_post($hub, ['view' => 'notes', 'id' => 'note-bob-00001', 'action' => 'delete'], false);
check('note delete without CSRF returns 403', $st === 403 && isset(board($hub, $a)['note-bob-00001']), (string) $st);
[$st] = owner_post($hub, ['view' => 'notes', 'id' => 'note-bob-00001', 'status' => 'resolved']);
check('owner can resolve a note', $st === 303 && board($hub, $a)['note-bob-00001']['status'] === 'resolved', (string) $st);
[, , $html] = req('GET', $inbox, $auth);
check('resolved note leaves the open filter', !str_contains($html, '@SUM(A1)'));
[$st, $h, $csv] = req('GET', "{$inbox}export.csv?view=notes&status=all", $auth);
check('notes CSV has BOM and formula protection', $st === 200 && str_starts_with($csv, "\xEF\xBB\xBF") && str_contains($h['content-type'] ?? '', 'text/csv')
    && str_contains($csv, "'@SUM(A1)") && str_contains($csv, "'=Bob") && !str_contains($csv, 'note-elem-0001'), (string) $st);
[$st] = owner_post($hub, ['view' => 'notes', 'id' => 'note-bob-00001', 'action' => 'delete']);
check('owner can delete a note, and it does not come back', $st === 303 && !isset(board($hub, $a)['note-bob-00001'])
    && send($hub, $b, [note('note-bob-00001')]) === 'withdrawn', (string) $st);
[$st, , $html] = req('GET', "$inbox?view=submissions", $auth);
check('anonymous messages stay reachable on a hub', $st === 200 && str_contains($html, 'name="view" value="submissions"'), (string) $st);

// --- Logout, expiry, revoke, new link ---

$a2 = login($hub, $tokA);
[$st, , , $c] = api($hub, 'POST', '/api/logout', $a2);
check('logout clears both cookies', $st === 200 && str_contains($c['__Host-pinz_s'] ?? '', 'Max-Age=0')
    && stripos($c['__Host-pinz_s'], 'secure') !== false && str_contains($c['pinz_m'] ?? '', 'Max-Age=0'), json_encode($c));
[$st] = api($hub, 'GET', '/api/me?project=alpha', $a2);
check('logged-out session is refused', $st === 401, (string) $st);
[$st] = api($hub, 'GET', '/api/me?project=alpha', $a);
check('logout ends only that session', $st === 200, (string) $st);
[$st] = api($hub, 'POST', '/api/logout', [$aCookie, $x, 'Origin: https://evil.example']);
check('logout from an unlisted origin is refused', $st === 403 && api($hub, 'GET', '/api/me?project=alpha', $a)[0] === 200, (string) $st);
$a3 = login($hub, $tokA);
(new PDO('sqlite:' . $hub['db']))->exec("UPDATE sessions SET expires_at = '2000-01-01T00:00:00Z' WHERE id_hash = '"
    . hash('sha256', explode('=', $a3[2])[1]) . "'");
check('expired session is refused', api($hub, 'GET', '/api/me?project=alpha', $a3)[0] === 401);

$idA = (int) sql($hub, 'SELECT id FROM members ORDER BY id LIMIT 1');
[$st] = owner_post($hub, ['view' => 'members', 'action' => 'revoke', 'id' => $idA], false);
check('revoke without CSRF returns 403', $st === 403, (string) $st);
[$st] = owner_post($hub, ['view' => 'members', 'action' => 'revoke', 'id' => $idA]);
check('revoked member loses the session', $st === 303 && api($hub, 'GET', '/api/me?project=alpha', $a)[0] === 401
    && send($hub, $a, [note('note-after-0001')]) === 'http 401 unauthorized', (string) $st);
check('revoked link answers 403', reqc('GET', $hub['origin'] . "/k/$tokA")[0] === 403);
check('notes of a revoked member stay', isset(board($hub, $b)['note-text-0001']));
[, , $html] = owner_post($hub, ['view' => 'members', 'action' => 'link', 'id' => $idA]);
preg_match('#/k/([0-9a-f]{64})</code>#', $html, $m);
$tokNew = $m[1] ?? '';
check('new link works, old link does not', $tokNew !== '' && reqc('GET', $hub['origin'] . "/k/$tokA")[0] === 403
    && api($hub, 'GET', '/api/me?project=alpha', login($hub, $tokNew))[0] === 200);
check('old sessions stay dead after a new link', api($hub, 'GET', '/api/me?project=alpha', $a)[0] === 401);

// A session row of a revoked member is refused, also when the row still exists.
(new PDO('sqlite:' . $hub['db']))->exec("UPDATE members SET revoked_at = '2026-01-01T00:00:00Z' WHERE name = '=Bob'");
check('revoked member is refused even with a session row', api($hub, 'GET', '/api/me?project=alpha', $b)[0] === 401);

// --- Rate limit ---

$lim = start_server('limit', ['family' => ['notes_per_hour' => 2] + $family]);
$m = login($lim, add_member($lim, 'Lim'));
check('note limit per member per hour', send($lim, $m, [note('note-lim-0001'), note('note-lim-0002'), note('note-lim-0003')]) === 'created,created,rate_limited');
check('limit does not block unchanged or edits', send($lim, $m, [note('note-lim-0001'), note('note-lim-0002', ['note' => 'new', 'updated_at' => '2026-12-05T00:00:00Z'])]) === 'unchanged,updated');

// --- Parallel writes: separate server processes on one database ---

$cfg = ['family' => $family, 'db_path' => "$tmp/par.sqlite"];
$pool = [];
foreach (range(1, 6) as $i) $pool[] = start_server("par$i", $cfg);
// First requests of all servers at the same time, on a database that does not exist yet.
$codes = parallel(array_map(fn($p) => [$p, ['Origin: ' . SITE_A, 'X-Pinz: 1'], '{}'], $pool));
check('parallel first requests create the database once', count(array_filter($codes, fn($c) => str_contains($c, 'unauthorized'))) === 6
    && (int) sql($pool[0], 'PRAGMA user_version') === 4, implode(' ', $codes));
$m = login($pool[0], add_member($pool[0], 'Par'));
$ok = true;
$detail = '';
foreach (range(1, 20) as $round) {
    $body = json_encode(['project' => 'alpha', 'notes' => [note("note-par-$round")]]);
    $res = array_map(fn($r) => json_decode($r, true)['results'][0]['result'] ?? $r, parallel(array_map(fn($p) => [$p, $m, $body], $pool)));
    sort($res);
    if ($res !== ['created', 'unchanged', 'unchanged', 'unchanged', 'unchanged', 'unchanged']) { $ok = false; $detail = implode(',', $res); }
}
check('parallel upserts of one note: one created, the rest unchanged (20 rounds)', $ok
    && (int) sql($pool[0], 'SELECT COUNT(*) FROM notes') === 20, $detail);

// --- dev mode ---

$dev = start_server('dev', ['family' => $devFamily]);
$tok = add_member($dev, 'Dev');
[$st, $h, , $c] = reqc('GET', $dev['origin'] . "/k/$tok?to=" . rawurlencode(SITE_A . '/'));
$sc = $c['pinz_s'] ?? '';
$mc = $c['pinz_m'] ?? '';
check('dev cookies: no __Host-, no Secure, no Domain', $st === 303 && $sc !== '' && $mc !== '' && stripos($sc, 'HttpOnly') !== false
    && stripos($sc . $mc, 'secure') === false && stripos($sc . $mc, 'domain=') === false && !isset($c['__Host-pinz_s']), json_encode($c));
check('dev session works', api($dev, 'GET', '/api/me?project=alpha', login($dev, $tok, SITE_A, true))[0] === 200);
[$st, , , $c] = reqc('GET', $dev['origin'] . "/k/$tok", ['X-Forwarded-Proto: https']);
check('dev mode refuses a forwarded HTTPS request', $st === 503 && !$c, (string) $st);
$dev2 = start_server('dev2', ['family' => ['dev' => true] + $family]); // hub_origin is https
[$st, , , $c] = reqc('GET', $dev2['origin'] . '/k/' . str_repeat('0', 64));
check('dev mode refuses an https hub_origin', $st === 503 && !$c, (string) $st);

require __DIR__ . '/records.php';
require __DIR__ . '/votes.php';
