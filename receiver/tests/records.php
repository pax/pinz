<?php
// Tests of the hub additions of 1.2.0: app and data, roles, proof, export, status, token import.
// hub.php includes this file and provides its helpers.
declare(strict_types=1);
require_once __DIR__ . '/../lib/proof.php';

const EXPORT_KEY = 'export-secret-of-alpha-0123456789abcdef';
const PROOF_KEY = 'proof-secret-of-alpha-0123456789abcdefg';
const PINZ_TEST_DATA = 8192;

$keys = ['alpha' => ['export' => EXPORT_KEY, 'proof' => PROOF_KEY], 'beta' => ['export' => 'too-short', 'proof' => 'too-short']];
$rec = start_server('rec', ['family' => $family + ['keys' => $keys]]);
$betaHeaders = fn(array $who): array => ['Origin: ' . SITE_B, $who[1], $who[2]];
$export = fn(array $s, string $query = '', string $key = EXPORT_KEY): array => api($s, 'GET', "/api/export?project=alpha$query", ["X-Pinz-Key: $key"]);
$setStatus = fn(array $s, mixed $body, string $key = EXPORT_KEY): array => api($s, 'POST', '/api/notes/status', ["X-Pinz-Key: $key"], $body);
$setRole = fn(array $s, int $id, string $project, string $role, bool $csrf = true): int =>
    owner_post($s, ['view' => 'members', 'action' => 'role', 'id' => $id, 'project' => $project, 'role' => $role], $csrf)[0];

// --- Upgrade of a database that the 1.1.0 code wrote ---

$oldDb = new PDO("sqlite:$tmp/v110.sqlite");
$oldDb->exec(file_get_contents(__DIR__ . '/hub-1.1.0.sql'));
$oldDb = null;
$v110 = start_server('v110', ['family' => $family + ['keys' => $keys]]);
$oldMember = login($v110, 'old-token');
$oldBoard = board($v110, $oldMember);
check('1.1.0 database upgrades to version 4', (int) sql($v110, 'PRAGMA user_version') === 4
    && sql($v110, 'PRAGMA integrity_check') === 'ok');
check('1.1.0 link, notes and status stay; new fields have defaults', count($oldBoard) === 2
    && $oldBoard['note-old-000a']['note'] === 'Old note a' && $oldBoard['note-old-000b']['status'] === 'resolved'
    && $oldBoard['note-old-000a']['app'] === '' && $oldBoard['note-old-000a']['data'] === null, json_encode($oldBoard));
check('a 1.1.0 member has the role "member"', api($v110, 'GET', '/api/me?project=alpha', $oldMember)[1]['role'] === 'member');
[, $d] = $export($v110);
check('export has the 1.1.0 notes', array_column($d['records'], 'id') === ['note-old-000a', 'note-old-000b'] && $d['next'] === 2, json_encode($d));
check('a 1.1.0 record (no app, no data) sent again is unchanged', send($v110, $oldMember, [note('note-old-000a',
    ['title' => 'Old', 'note' => 'Old note a', 'document_id' => '', 'version' => ''])]) === 'unchanged');
// The code of 1.1.0 writes to the new database after a rollback: the triggers still count.
(new PDO('sqlite:' . $v110['db']))->exec("INSERT INTO notes (id, member_id, project, kind, created_at, updated_at, received_at)
    VALUES ('note-old-000c', 1, 'alpha', 'page', 'x', 'x', 'x')");
check('a write of the old code gets a rev', array_column($export($v110, '&since=2')[1]['records'], 'id') === ['note-old-000c']);

// --- app and data (A1) ---

$tokE = add_member($rec, 'Edi');
$tokT = add_member($rec, 'Tea');
$e = login($rec, $tokE);
$t = login($rec, $tokT);
$json = '{"event_id":42,"type":"wrong_date","value":"<b>12 mai</b>","empty":{},"list":[1,2.5,null]}';
$body = str_replace('"DATA"', $json, json_encode(['project' => 'alpha', 'notes' => [note('note-data-0001', ['app' => 'fomo.problem', 'data' => 'DATA'])]]));
[, $d] = api($rec, 'POST', '/api/notes', $t, $body);
check('note with app and data is created', $d['results'][0]['result'] === 'created', json_encode($d));
[, , , , $raw] = api($rec, 'GET', '/api/notes?project=alpha', $e);
check('board returns app and data as they came', str_contains($raw, '"app":"fomo.problem"') && str_contains($raw, '"data":' . $json), $raw);
check('changed data updates the note', send($rec, $t, [note('note-data-0001', ['app' => 'fomo.problem', 'data' => ['event_id' => 43],
    'updated_at' => '2026-12-02T10:00:00Z'])]) === 'updated' && board($rec, $e)['note-data-0001']['data'] === ['event_id' => 43]);
foreach (['app type' => ['app' => 5], 'app with a space' => ['app' => 'a b'], 'app with markup' => ['app' => '<b>'], 'app with newline' => ['app' => "a\n"],
    'app too long' => ['app' => str_repeat('a', 65)], 'data list' => ['data' => [1]], 'data text' => ['data' => 'x'],
    'data too long' => ['data' => ['x' => str_repeat('a', PINZ_TEST_DATA)]]] as $label => $over) {
    $res = send($rec, $t, [note('note-bad-00001', $over)]);
    check("bad $label is refused", in_array($res, ['invalid', 'invalid_type', 'too_long'], true), $res);
}
check('data of exactly 8 KB is accepted', send($rec, $t, [note('note-data-max1', ['data' => ['x' => str_repeat('a', PINZ_TEST_DATA - 8)]])]) === 'created');
[, , $html] = req('GET', $rec['origin'] . '/pinz/inbox/', $auth);
check('owner page shows app and data', str_contains($html, 'fomo.problem') && str_contains($html, '{&quot;event_id&quot;:43}'));
send($rec, $t, [note('note-data-html', ['app' => 'x', 'data' => ['v' => '<script>x</script>']])]);
[, , $html] = req('GET', $rec['origin'] . '/pinz/inbox/', $auth);
check('owner page escapes data', str_contains($html, '&lt;script&gt;x') && !str_contains($html, '<script>'));

// --- Roles (A3) ---

$idE = (int) sql($rec, "SELECT id FROM members WHERE name = 'Edi'");
$idT = (int) sql($rec, "SELECT id FROM members WHERE name = 'Tea'");
check('role change without CSRF returns 403', $setRole($rec, $idE, 'alpha', 'editor', false) === 403);
check('unknown role, project or member returns 400', $setRole($rec, $idE, 'alpha', 'admin') === 400
    && $setRole($rec, $idE, 'gamma', 'editor') === 400 && $setRole($rec, 999, 'alpha', 'editor') === 400);
$roleOf = fn(array $who, string $project = 'alpha') => api($rec, 'GET', "/api/me?project=$project", $who)[1]['role'] ?? null;
check('owner sets a role; it works at once in the open session', $setRole($rec, $idE, 'alpha', 'editor') === 303 && $roleOf($e) === 'editor');
check('a role is for one project and one member', $roleOf($betaHeaders($e), 'beta') === 'member' && $roleOf($t) === 'member');

// --- Proof (A4) ---

[$st, $d, $h] = api($rec, 'GET', '/api/proof?project=alpha', $e);
$proof = $d['proof'] ?? '';
$claims = pinz_proof_check($proof, PROOF_KEY, 'alpha');
check('proof names member, role, project and expiry', $st === 200 && $claims !== null && $claims['id'] === $idE && $claims['name'] === 'Edi'
    && $claims['role'] === 'editor' && $claims['project'] === 'alpha' && abs($claims['exp'] - time() - 300) <= 2
    && ($h['cache-control'] ?? '') === 'no-store', json_encode($d));
$plain = (string) base64_decode(strtr(explode('.', $proof)[0], '-_', '+/'));
check('proof has only the five claims, no token and no session', array_keys(json_decode($plain, true)) === ['id', 'name', 'role', 'project', 'exp']
    && !str_contains($plain, $tokE) && !str_contains($plain, explode('=', $e[2])[1]));
[$p1, $p2] = explode('.', $proof);
$forged = rtrim(strtr(base64_encode(str_replace('Edi', 'Eva', $plain)), '+/', '-_'), '=') . ".$p2";
$swap = $p1 . '.' . ($p2[0] === 'A' ? 'B' : 'A') . substr($p2, 1);
$bad = 0;
foreach ([$forged, $swap, $p1, "$p1.", ".$p2", '', "$proof\n", "$proof.x"] as $x) if (pinz_proof_check($x, PROOF_KEY, 'alpha') !== null) $bad++;
check('changed or cut proof is refused', $bad === 0, (string) $bad);
check('proof is refused for another project, another secret and an empty secret', pinz_proof_check($proof, PROOF_KEY, 'beta') === null
    && pinz_proof_check($proof, EXPORT_KEY, 'alpha') === null
    && pinz_proof_check(pinz_proof_make($claims, ''), '', 'alpha') === null);
check('expired proof is refused', pinz_proof_check(pinz_proof_make(['exp' => time()] + $claims, PROOF_KEY), PROOF_KEY, 'alpha') === null);
check('proof needs a session, the header and an own origin', api($rec, 'GET', '/api/proof?project=alpha', [$e[0], $e[1]])[0] === 401
    && api($rec, 'GET', '/api/proof?project=alpha', [$e[0], $e[2]])[0] === 403
    && api($rec, 'GET', '/api/proof?project=alpha', $betaHeaders($e))[0] === 403);
[$st, $d] = api($rec, 'GET', '/api/proof?project=beta', $betaHeaders($e));
check('proof without a good secret in the config answers 503', $st === 503 && $d['error'] === 'not_configured', (string) $st);

// --- Export (A5) ---

foreach (['wrong' => ['X-Pinz-Key: ' . strrev(EXPORT_KEY)], 'empty' => ['X-Pinz-Key: '], 'missing' => [], 'proof secret' => ['X-Pinz-Key: ' . PROOF_KEY],
    'session instead' => $e] as $label => $headers) {
    [$st, $d] = api($rec, 'GET', '/api/export?project=alpha', $headers);
    check("export with key \"$label\" is refused", $st === 403 && $d === ['error' => 'bad_key'], "$st");
}
foreach (['beta', 'gamma', ''] as $p) {
    [$st] = api($rec, 'GET', "/api/export?project=$p", ['X-Pinz-Key: ' . EXPORT_KEY]);
    check("key of alpha does not open project \"$p\"", $st === 403, (string) $st);
}
check('a secret that is too short in the config never works', api($rec, 'GET', '/api/export?project=beta', ['X-Pinz-Key: too-short'])[0] === 403);
check('project as an array is refused', api($rec, 'GET', '/api/export?project[]=alpha', ['X-Pinz-Key: ' . EXPORT_KEY])[0] === 403);
[$st, $d, $h] = $export($rec);
$byId = array_column($d['records'], null, 'id');
$fields = array_keys($byId['note-data-0001']);
sort($fields);
check('export returns exactly the documented fields', $st === 200 && $fields === ['app', 'author', 'clean_url', 'created_at', 'data', 'document_id',
    'highlight', 'id', 'kind', 'member_id', 'note', 'page_key', 'quote', 'reason', 'received_at', 'role', 'sent_role', 'status', 'target', 'title',
    'updated_at', 'version', 'visibility', 'withdrawn_at'], implode(',', $fields));
check('export has the member id, name, role, app and data; no CORS headers', $byId['note-data-0001']['member_id'] === $idT
    && $byId['note-data-0001']['author'] === 'Tea' && $byId['note-data-0001']['role'] === 'member'
    && $byId['note-data-0001']['data'] === ['event_id' => 43] && !isset($h['access-control-allow-origin']) && $d['more'] === false);
$cursor = $d['next'];
check('nothing new after the cursor', $export($rec, "&since=$cursor")[1] === ['project' => 'alpha', 'records' => [], 'next' => $cursor, 'more' => false]);
send($rec, $e, [note('note-edi-00001')]);
send($rec, $t, [note('note-data-0001', ['note' => 'edited', 'updated_at' => '2026-12-03T10:00:00Z'])]);
[, $d] = $export($rec, "&since=$cursor");
check('since gives new and edited records, in the order of the change', array_column($d['records'], 'id') === ['note-edi-00001', 'note-data-0001']
    && $d['records'][0]['role'] === 'editor', json_encode(array_column($d['records'], 'id')));
$cursor = $d['next'];
api($rec, 'POST', '/api/notes/withdraw', $t, ['project' => 'alpha', 'id' => 'note-data-html']);
[, $d] = $export($rec, "&since=$cursor");
check('a withdrawn record comes without content', count($d['records']) === 1 && $d['records'][0]['withdrawn_at'] !== null
    && $d['records'][0]['app'] === '' && $d['records'][0]['data'] === null && $d['records'][0]['note'] === '', json_encode($d));
foreach (['x', '-1', '1.5', '2026-12-01', "1%0A"] as $bad) {
    [$st] = $export($rec, "&since=$bad");
    check("since=$bad is refused", $st === 422, (string) $st);
}
[$st] = api($rec, 'POST', '/api/export?project=alpha', ['X-Pinz-Key: ' . EXPORT_KEY], ['project' => 'alpha']);
check('export with POST returns 405', $st === 405, (string) $st);
$pdo = new PDO('sqlite:' . $rec['db']);
$pdo->exec("WITH RECURSIVE c(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM c WHERE i < 1200)
    INSERT INTO notes (id, member_id, project, kind, created_at, updated_at, received_at)
    SELECT 'note-bulk-' || i, $idT, 'beta', 'page', 'x', 'x', 'x' FROM c;
    UPDATE notes SET project = 'alpha', status = 'open', updated_at = 'y' WHERE id LIKE 'note-bulk-%'");
$seen = [];
$pages = 0;
$since = 0;
do {
    [, $d] = $export($rec, "&since=$since");
    $seen = array_merge($seen, array_column($d['records'], 'id'));
    $since = $d['next'];
    $pages++;
} while ($d['more'] && $pages < 10);
check('pages of the export give each record one time', $pages === 3 && count($seen) === count(array_unique($seen))
    && count($seen) === (int) sql($rec, "SELECT COUNT(*) FROM notes WHERE project = 'alpha'"), "$pages pages, " . count($seen));
$pdo->exec("DELETE FROM notes WHERE id LIKE 'note-bulk-%' AND rev < (SELECT MAX(rev) FROM notes)");

// --- Status from the project (A6) ---

$st0 = ['project' => 'alpha', 'id' => 'note-data-0001', 'status' => 'accepted', 'reason' => 'Fixed <b>today</b>'];
foreach (['wrong key' => [$st0, strrev(EXPORT_KEY)], 'no key' => [$st0, ''], 'other project' => [['project' => 'beta'] + $st0, EXPORT_KEY]] as $label => [$b2, $k]) {
    check("status with $label is refused", $setStatus($rec, $b2, $k)[0] === 403 && board($rec, $e)['note-data-0001']['status'] === 'open');
}
check('a member session cannot set a status', api($rec, 'POST', '/api/notes/status', $e, $st0)[0] === 403);
$cursor = $export($rec, "&since=$since")[1]['next'];
[$st, $d] = $setStatus($rec, $st0);
$n = board($rec, $t)['note-data-0001'];
check('project sets the status and the reason; members see both', $st === 200 && $d === ['result' => 'updated']
    && $n['status'] === 'accepted' && $n['reason'] === 'Fixed <b>today</b>', json_encode($d));
$next = $export($rec, "&since=$cursor")[1]['next'];
check('the same status again changes nothing', $setStatus($rec, $st0)[1] === ['result' => 'unchanged'] && $next > $cursor
    && $export($rec, "&since=$next")[1]['records'] === []);
[, , $html] = req('GET', $rec['origin'] . '/pinz/inbox/?view=notes&status=accepted', $auth);
check('owner page filters accepted notes and escapes the reason', str_contains($html, 'Fixed &lt;b&gt;today') && !str_contains($html, 'note-edi-00001'));
foreach (['status' => 'done', 'id' => 5, 'reason' => str_repeat('a', 501)] as $k => $v) {
    [$st, $d] = $setStatus($rec, [$k => $v] + $st0);
    check("status call with a bad $k returns 422", $st === 422 && $d['field'] === $k, (string) $st);
}
check('status of an unknown record returns 404', $setStatus($rec, ['id' => 'note-none-0001'] + $st0)[0] === 404);
check('status of a withdrawn record returns 410', $setStatus($rec, ['id' => 'note-data-html'] + $st0)[0] === 410);
owner_post($rec, ['view' => 'notes', 'id' => 'note-data-0001', 'status' => 'open']);
$n = board($rec, $t)['note-data-0001'];
check('owner can reopen; the reason goes away', $n['status'] === 'open' && $n['reason'] === '');
check('project can reject and open again', $setStatus($rec, ['status' => 'rejected'] + $st0)[0] === 200
    && $setStatus($rec, ['status' => 'open', 'reason' => ''] + $st0)[1] === ['result' => 'updated']);

owner_post($rec, ['view' => 'members', 'action' => 'revoke', 'id' => $idE]);
check('a revoked editor counts as member in the export', array_column($export($rec)[1]['records'], null, 'id')['note-edi-00001']['role'] === 'member');
check('a revoked member gets no proof', api($rec, 'GET', '/api/proof?project=alpha', $e)[0] === 401);

// --- Import of fomo tokens (A7) ---

$fomoToken = 'Ab-_' . str_repeat('x', 28); // base64url, 32 characters, as the fomo admin page makes it
file_put_contents("$tmp/tokens.json", json_encode([
    hash('sha256', $fomoToken) => ['label' => 'Maria', 'role' => 'editor', 'id' => 1],
    hash('sha256', 'second-token') => ['label' => 'Ion', 'role' => 'tester', 'id' => 2],
    hash('sha256', 'plain-token') => 'Radu',
    hash('sha256', 'dup-token') => ['label' => 'Tea', 'role' => 'editor'],
    hash('sha256', '') => ['label' => 'Nobody'],
    'not-a-hash' => ['label' => 'Bad'],
    hash('sha256', 'bad-name') => ['label' => " \n"],
]));
$import = function (string $args) use ($root, $tmp): array {
    exec('PINZ_CONFIG=' . escapeshellarg("$tmp/rec.php") . ' ' . escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg("$root/import-tokens.php")
        . " $args 2>&1", $out, $code);
    return [$code, implode("\n", $out)];
};
$file = escapeshellarg("$tmp/tokens.json");
$count0 = (int) sql($rec, 'SELECT COUNT(*) FROM members');
check('import refuses an unknown project and a missing project', $import("$file --project=gamma")[0] === 1 && $import($file)[0] === 1);
[$code, $out] = $import("$file --project=alpha --dry-run");
check('dry run saves nothing', $code === 0 && str_contains($out, 'Imported: 3. Skipped: 4.') && (int) sql($rec, 'SELECT COUNT(*) FROM members') === $count0, $out);
[$code, $out] = $import("$file --project=alpha --project=beta");
check('import adds the valid members', $code === 0 && str_contains($out, 'Imported: 3. Skipped: 4.')
    && (int) sql($rec, 'SELECT COUNT(*) FROM members') === $count0 + 3, $out);
[$st, $h] = reqc('GET', $rec['origin'] . "/k/$fomoToken?to=" . rawurlencode(SITE_A . '/'));
check('the old fomo token works as a hub link', $st === 303 && ($h['location'] ?? '') === SITE_A . '/', (string) $st);
$maria = login($rec, $fomoToken);
check('imported roles', $roleOf($maria) === 'editor' && $roleOf($betaHeaders($maria), 'beta') === 'editor'
    && $roleOf(login($rec, 'second-token')) === 'member' && $roleOf(login($rec, 'plain-token')) === 'member');
check('an entry with a known name or the hash of nothing gets no link', reqc('GET', $rec['origin'] . '/k/dup-token')[0] === 403
    && reqc('GET', $rec['origin'] . '/k/')[0] === 403);
owner_post($rec, ['view' => 'members', 'action' => 'link', 'id' => (int) sql($rec, "SELECT id FROM members WHERE name = 'Maria'")]);
[, $out] = $import("$file --project=alpha");
check('a second import does not bring back a replaced link', str_contains($out, 'Imported: 0.') && reqc('GET', $rec['origin'] . "/k/$fomoToken")[0] === 403, $out);
