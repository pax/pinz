<?php
// Receiver tests. Usage: php receiver/tests/run.php
// Starts php -S child processes with a temporary config and database. No Composer, no PHPUnit.
declare(strict_types=1);

$root = dirname(__DIR__);
$tmp = sys_get_temp_dir() . '/pinz-test-' . bin2hex(random_bytes(4));
mkdir($tmp);
$procs = [];
$fails = 0;
$count = 0;

// $code: the receiver folder that the server runs (default: this checkout).
function start_server(string $name, array $override = [], ?string $code = null): array
{
    global $root, $tmp, $procs;
    $sock = stream_socket_server('tcp://127.0.0.1:0'); // the system picks a free port
    $port = (int) substr(strrchr(stream_socket_get_name($sock, false), ':'), 1);
    fclose($sock);
    $origin = "http://127.0.0.1:$port";
    $cfg = array_merge([
        'db_path' => "$tmp/$name.sqlite", 'site_origin' => $origin, 'sites' => ['demo'],
        'admin_user' => 'owner', 'admin_password_hash' => password_hash('s3cret', PASSWORD_DEFAULT),
        'ip_salt' => 'test-salt', 'rate_per_10min' => 100, 'rate_per_day' => 1000,
    ], $override);
    file_put_contents("$tmp/$name.php", '<?php return ' . var_export($cfg, true) . ';');
    mkdir("$tmp/docroot-$name");
    $cmd = [PHP_BINARY, '-S', "127.0.0.1:$port", '-t', "$tmp/docroot-$name", ($code ?? $root) . '/router.php']; // no shell: terminate reaches php
    $p = proc_open($cmd, [['pipe', 'r'], ['file', "$tmp/$name.log", 'w'], ['file', "$tmp/$name.log", 'w']], $pipes,
        null, array_merge(getenv(), ['PINZ_CONFIG' => "$tmp/$name.php"]));
    $procs[] = $p;
    for ($i = 0; $i < 50; $i++) {
        if (@fsockopen('127.0.0.1', $port)) break;
        usleep(100000);
    }
    return ['origin' => $origin, 'db' => $cfg['db_path']];
}

// Returns [status, headers (lower-case keys), body].
function req(string $method, string $url, array $headers = [], ?string $body = null): array
{
    $ctx = stream_context_create(['http' => [
        'method' => $method, 'header' => implode("\r\n", $headers), 'content' => $body ?? '',
        'ignore_errors' => true, 'follow_location' => 0,
    ]]);
    $res = @file_get_contents($url, false, $ctx);
    $h = [];
    $status = 0;
    foreach ($http_response_header ?? [] as $line) {
        if (preg_match('#^HTTP/\S+ (\d+)#', $line, $m)) $status = (int) $m[1];
        elseif (str_contains($line, ':')) { [$k, $v] = explode(':', $line, 2); $h[strtolower($k)] = trim($v); }
    }
    return [$status, $h, (string) $res];
}

function check(string $name, bool $ok, string $detail = ''): void
{
    global $fails, $count;
    $count++;
    if (!$ok) $fails++;
    echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok ? '' : "  -- $detail") . "\n";
}

function post_json(array $s, array $data, array $extra = []): array
{
    return req('POST', $s['origin'] . '/pinz/api/submit', array_merge(['Content-Type: application/json'], $extra), json_encode($data));
}

$auth = ['Authorization: Basic ' . base64_encode('owner:s3cret')];
$valid = ['submission_id' => 'sub-0001-aaaa', 'site' => 'demo', 'scope' => 'site', 'message' => 'Hello'];

$s = start_server('main');
$base = $s['origin'];

// Submit
[$st, , $b] = post_json($s, $valid);
$r1 = json_decode($b, true);
check('valid submit returns 201 and receipt', $st === 201 && ($r1['status'] ?? '') === 'open' && isset($r1['id'], $r1['received_at']) && preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/', $r1['received_at']) === 1, "$st $b");
[$st, , $b] = post_json($s, $valid);
check('identical retry returns 200 and same receipt', $st === 200 && json_decode($b, true) === $r1, "$st $b");
$n = (int) (new PDO('sqlite:' . $s['db']))->query('SELECT COUNT(*) FROM submissions')->fetchColumn();
check('retry stored one row', $n === 1, (string) $n);
[$st] = post_json($s, ['message' => 'Different'] + $valid);
check('conflicting retry returns 409', $st === 409, (string) $st);
[$st] = post_json($s, ['message' => str_repeat('a', 17000)] + ['submission_id' => 'sub-big-0001'] + $valid);
check('oversize body returns 413', $st === 413, (string) $st);
[$st] = post_json($s, ['submission_id' => 'sub-orig-0001'] + $valid, ['Origin: http://evil.example']);
check('bad Origin returns 403', $st === 403, (string) $st);
[$st] = post_json($s, ['submission_id' => 'sub-orig-0002', 'message' => 'Origin ok'] + $valid, ['Origin: ' . $base]);
check('matching Origin accepted', $st === 201, (string) $st);
[$st, , $b] = post_json($s, ['submission_id' => 'sub-url-0001', 'page_url' => 'https://evil.example/x'] + $valid);
check('foreign page_url returns 422', $st === 422 && str_contains($b, 'page_url'), "$st $b");
[$st] = post_json($s, ['submission_id' => 'sub-url-0002', 'page_url' => $base . '@evil.example/x'] + $valid);
check('page_url with user-info trick returns 422', $st === 422, (string) $st);
[$st] = post_json($s, ['submission_id' => 'sub-hp-0001', 'website' => 'http://spam'] + $valid);
check('honeypot returns 422', $st === 422, (string) $st);
[$st] = post_json($s, ['submission_id' => 'sub-sc-0001', 'scope' => 'other'] + $valid);
check('bad scope returns 422', $st === 422, (string) $st);
[$st] = req('POST', "$base/pinz/api/submit", ['Content-Type: text/plain'], '{}');
check('non-JSON content type returns 415', $st === 415, (string) $st);

// Unicode, multiline, formulas
$uni = "Rată șomaj – ăîâșț 日本語 😀\nline two\n\"quoted\", comma";
post_json($s, ['submission_id' => 'sub-uni-0001', 'message' => $uni, 'scope' => 'page',
    'page_url' => "$base/page.html?dataset=POP105A", 'page_title' => 'Titlu <b>x</b>',
    'context' => ['quote' => '=HYPERLINK("http://x")', 'element' => ['label' => '+cmd', 'selector' => '#a > b', 'tag' => 'a']]]
    + $valid);
post_json($s, ['submission_id' => 'sub-frm-0001', 'message' => '@SUM(A1)', 'reply_email' => 'a@b.example'] + $valid);

// Inbox
[$st, $h] = req('GET', "$base/pinz/inbox/");
check('inbox without auth returns 401', $st === 401 && isset($h['www-authenticate']), (string) $st);
[$st] = req('GET', "$base/pinz/inbox/", ['Authorization: Basic ' . base64_encode('owner:wrong')]);
check('inbox with wrong password returns 401', $st === 401, (string) $st);
[$st] = req('GET', "$base/pinz/inbox/export.csv");
check('export without auth returns 401', $st === 401, (string) $st);
[$st, , $html] = req('GET', "$base/pinz/inbox/?status=all", $auth);
check('inbox with auth returns 200 and lists items', $st === 200 && str_contains($html, 'Hello'), (string) $st);
check('inbox shows message once after retry', substr_count($html, '>Hello<') === 1, (string) substr_count($html, '>Hello<'));
check('inbox escapes HTML', str_contains($html, 'Titlu &lt;b&gt;x&lt;/b&gt;') && !str_contains($html, '<b>x</b>'));
check('inbox shows quote and element', str_contains($html, '&lt;a&gt; +cmd') && str_contains($html, 'HYPERLINK'));
check('inbox keeps UTF-8 and newlines', str_contains($html, "Rată șomaj – ăîâșț 日本語 😀\nline two"));
preg_match('/name="csrf" value="([0-9a-f]+)"/', $html, $m);
$csrf = $m[1] ?? '';
$id = $r1['id'];
$form = ['Content-Type: application/x-www-form-urlencoded'];
[$st] = req('POST', "$base/pinz/inbox/", array_merge($auth, $form), http_build_query(['id' => $id, 'status' => 'resolved']));
check('status toggle without CSRF returns 403', $st === 403, (string) $st);
[$st] = req('POST', "$base/pinz/inbox/", array_merge($auth, $form), http_build_query(['id' => $id, 'status' => 'resolved', 'csrf' => 'bad']));
check('status toggle with bad CSRF returns 403', $st === 403, (string) $st);
[$st] = req('POST', "$base/pinz/inbox/", $form, http_build_query(['id' => $id, 'status' => 'resolved', 'csrf' => $csrf]));
check('status toggle without auth returns 401', $st === 401, (string) $st);
[$st, $h] = req('POST', "$base/pinz/inbox/", array_merge($auth, $form), http_build_query(['id' => $id, 'status' => 'resolved', 'csrf' => $csrf, 'status_filter' => 'open']));
check('status toggle with CSRF returns 303', $st === 303, (string) $st);
[, , $html] = req('GET', "$base/pinz/inbox/", $auth);
check('resolved item leaves the open filter', !str_contains($html, '>Hello<'));
[, , $html] = req('GET', "$base/pinz/inbox/?status=resolved", $auth);
check('resolved item shows in the resolved filter', str_contains($html, '>Hello<'));
[, , $html] = req('GET', "$base/pinz/inbox/?status=all&q=dataset%3DPOP105A", $auth);
check('page filter matches by URL text', str_contains($html, 'Rată') && !str_contains($html, '@SUM'));

// CSV
[$st, $h, $csv] = req('GET', "$base/pinz/inbox/export.csv?status=all", $auth);
check('CSV export returns 200 with BOM', $st === 200 && str_starts_with($csv, "\xEF\xBB\xBF") && str_contains($h['content-type'] ?? '', 'text/csv'), (string) $st);
$fh = fopen('php://memory', 'w+'); fwrite($fh, substr($csv, 3)); rewind($fh);
$rows = [];
while (($row = fgetcsv($fh, 0, ',', '"', '')) !== false) $rows[] = $row;
$head = array_shift($rows);
$by = array_column(array_map(fn($r) => array_combine($head, $r), $rows), null, 'submission_id');
check('CSV has all rows', count($rows) === 4, (string) count($rows));
check('CSV round-trips Unicode and multiline', ($by['sub-uni-0001']['message'] ?? '') === $uni);
check('CSV neutralizes = in quote', ($by['sub-uni-0001']['quote'] ?? '') === "'=HYPERLINK(\"http://x\")");
check('CSV neutralizes + in element label', ($by['sub-uni-0001']['element_label'] ?? '') === "'+cmd");
check('CSV neutralizes @ in message', ($by['sub-frm-0001']['message'] ?? '') === "'@SUM(A1)");
[, , $csv2] = req('GET', "$base/pinz/inbox/export.csv?status=resolved", $auth);
check('CSV honors status filter', substr_count($csv2, "\n") === 2, (string) substr_count($csv2, "\n"));

// Fail closed without a hash
$s2 = start_server('nohash', ['admin_password_hash' => '']);
[$st] = req('GET', $s2['origin'] . '/pinz/inbox/', ['Authorization: Basic ' . base64_encode('owner:')]);
check('inbox refuses all requests without a configured hash', $st === 503, (string) $st);

// Rate limit
$s3 = start_server('rate', ['rate_per_10min' => 2]);
$codes = [];
foreach (['rate-0001-a', 'rate-0002-a', 'rate-0003-a'] as $sid) {
    [$codes[]] = post_json($s3, ['submission_id' => $sid] + $valid);
}
check('third submit in the window returns 429', $codes === [201, 201, 429], implode(',', $codes));
[$st] = post_json($s3, ['submission_id' => 'rate-0001-a'] + $valid);
check('identical retry still works when rate-limited', $st === 200, (string) $st);
$ip = (new PDO('sqlite:' . $s3['db']))->query('SELECT ip_hash FROM submissions LIMIT 1')->fetchColumn();
check('IP is stored as a salted hash', preg_match('/^[0-9a-f]{64}$/', (string) $ip) === 1 && $ip !== hash('sha256', '127.0.0.1'));

require __DIR__ . '/hub.php';

foreach ($procs as $p) { proc_terminate($p); proc_close($p); }
exec('rm -rf ' . escapeshellarg($tmp));
echo "\n" . ($count - $fails) . "/$count passed\n";
exit($fails ? 1 : 0);
