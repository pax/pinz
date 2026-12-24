<?php
// Tests of brief B12 (1.3.0): records off the board, the filter by `app`, the role at the time of the send.
// hub.php includes this file after records.php and uses its helpers.
declare(strict_types=1);

$votes = start_server('votes', ['family' => $family + ['keys' => $keys]]);
$tokV = add_member($votes, 'Vera');
$tokW = add_member($votes, 'Walt');
$v = login($votes, $tokV);
$w = login($votes, $tokW);
$idV = (int) sql($votes, "SELECT id FROM members WHERE name = 'Vera'");
$vote = fn(string $id, array $over = []): array => note($id, $over + ['app' => 'fomo.vote', 'visibility' => 'app',
    'data' => ['target' => 'pair:1-2', 'vote' => 'same']]);
$exported = fn(array $s): array => array_column($export($s)[1]['records'] ?? [], null, 'id');
$sentRole = fn(array $s, string $id): mixed => sql($s, "SELECT sent_role FROM notes WHERE id = '$id'");

// --- visibility (V1) ---

[, $d] = api($votes, 'POST', '/api/notes', $w, ['project' => 'alpha', 'notes' => [note('note-noapp-01', ['visibility' => 'app'])]]);
check('visibility "app" without an app is refused', $d['results'][0] === ['id' => 'note-noapp-01', 'result' => 'invalid', 'field' => 'visibility'], json_encode($d));
foreach (['other word' => 'public', 'number' => 5, 'empty' => ''] as $label => $bad) {
    check("bad visibility ($label) is refused", send($votes, $w, [$vote('note-badvis-1', ['visibility' => $bad])]) === 'invalid');
}
check('board note and vote records are created', send($votes, $w, [note('note-board-01'),
    note('note-cmt-0001', ['app' => 'fomo.comment', 'visibility' => 'members', 'page_key' => '/q.html'])]) === 'created,created'
    && send($votes, $v, [$vote('note-vote-001')]) === 'created');
check('an app record is not on the default board', !isset(board($votes, $w)['note-vote-001'])
    && !isset(board($votes, $w, 'project=alpha&page_key=%2Fp.html')['note-vote-001']) && isset(board($votes, $w)['note-board-01']));

// --- GET ?app= ---

$got = board($votes, $w, 'project=alpha&app=fomo.vote');
check('?app= gives the records of that type, with author and visibility', array_keys($got) === ['note-vote-001']
    && $got['note-vote-001']['visibility'] === 'app' && $got['note-vote-001']['author'] === 'Vera' && $got['note-vote-001']['mine'] === false
    && !isset($got['note-vote-001']['sent_role'], $got['note-vote-001']['member_id']), json_encode($got));
$got = board($votes, $w, 'project=alpha&app=fomo.vote,fomo.comment');
check('two types give both visibility values', array_column($got, 'visibility', 'id') === ['note-vote-001' => 'app', 'note-cmt-0001' => 'members'], json_encode($got));
check('page_key works together with app', array_keys(board($votes, $w, 'project=alpha&app=fomo.vote,fomo.comment&page_key=%2Fq.html')) === ['note-cmt-0001']);
check('the default board has the visibility field', board($votes, $w)['note-board-01']['visibility'] === 'members');
$ten = implode(',', array_map(fn($i) => "t$i", range(1, 9))) . ',fomo.vote';
check('10 names are accepted', array_keys(board($votes, $w, "project=alpha&app=$ten")) === ['note-vote-001']);
foreach (['empty' => 'app=', '11 names' => "app=$ten,t11", 'empty name' => 'app=fomo.vote,', 'space' => 'app=a%20b', 'newline' => 'app=a%0A',
    'long name' => 'app=' . str_repeat('a', 65), 'array' => 'app[]=fomo.vote'] as $label => $q) {
    [$st, $d] = api($votes, 'GET', "/api/notes?project=alpha&$q", $w);
    check("app filter ($label) answers 422", $st === 422 && $d === ['error' => 'invalid', 'field' => 'app'], "$st " . json_encode($d));
}

// --- Other project and visitor ---

$beta = ['Origin: ' . SITE_B, $w[1], $w[2]];
check('another project gets no record', api($votes, 'GET', '/api/notes?project=beta&app=fomo.vote', $beta)[1] === ['notes' => []]);
[$st, $d] = api($votes, 'GET', '/api/notes?project=alpha&app=fomo.vote', $beta);
check('the origin of another project is refused', $st === 403 && !isset($d['notes']), (string) $st);
[$st, $d] = api($votes, 'GET', '/api/notes?project=alpha&app=fomo.vote', [$w[0], $w[1]]);
check('a visitor gets no record', $st === 401 && !isset($d['notes']), (string) $st);

// --- sent_role (V4) ---

check('a send stores the role of that moment', $sentRole($votes, 'note-vote-001') === 'member');
$setRole($votes, $idV, 'alpha', 'editor');
send($votes, $v, [$vote('note-vote-002')]);
check('an editor vote has sent_role "editor"', $sentRole($votes, 'note-vote-002') === 'editor');
check('an unchanged send keeps sent_role', send($votes, $v, [$vote('note-vote-001')]) === 'unchanged' && $sentRole($votes, 'note-vote-001') === 'member');
check('an update by the author stores the role of that moment', send($votes, $v, [$vote('note-vote-001',
    ['data' => ['target' => 'pair:1-2', 'vote' => 'different'], 'updated_at' => '2026-12-02T10:00:00Z'])]) === 'updated'
    && $sentRole($votes, 'note-vote-001') === 'editor');
$setRole($votes, $idV, 'alpha', 'member');
$x = $exported($votes);
check('sent_role stays after a role change; role is the role now', $x['note-vote-002']['sent_role'] === 'editor'
    && $x['note-vote-002']['role'] === 'member' && $x['note-vote-002']['visibility'] === 'app' && $x['note-board-01']['visibility'] === 'members'
    && $x['note-board-01']['sent_role'] === 'member', json_encode($x['note-vote-002'] ?? null));
check('a client cannot set sent_role', send($votes, $w, [$vote('note-forge-01', ['sent_role' => 'editor'])]) === 'created'
    && $sentRole($votes, 'note-forge-01') === 'member');

// --- A change of visibility, and withdraw ---

check('an update can move a record on and off the board', send($votes, $v, [$vote('note-vote-002',
    ['visibility' => 'members', 'updated_at' => '2026-12-03T10:00:00Z'])]) === 'updated' && isset(board($votes, $w)['note-vote-002'])
    && send($votes, $v, [$vote('note-vote-002', ['updated_at' => '2026-12-04T10:00:00Z'])]) === 'updated' && !isset(board($votes, $w)['note-vote-002']));
$setRole($votes, $idV, 'alpha', 'editor');
send($votes, $v, [$vote('note-vote-003')]);
check('another member cannot withdraw a vote', api($votes, 'POST', '/api/notes/withdraw', $w, ['project' => 'alpha', 'id' => 'note-vote-003'])[0] === 403);
api($votes, 'POST', '/api/notes/withdraw', $v, ['project' => 'alpha', 'id' => 'note-vote-003']);
$x = $exported($votes)['note-vote-003'];
check('a withdrawn record is gone for pages; the export keeps visibility and sent_role', !isset(board($votes, $w, 'project=alpha&app=fomo.vote')['note-vote-003'])
    && $x['withdrawn_at'] !== null && $x['visibility'] === 'app' && $x['sent_role'] === 'editor' && $x['app'] === '' && $x['data'] === null, json_encode($x));

// --- Owner page ---

$inbox = $votes['origin'] . '/pinz/inbox/';
[, , $html] = req('GET', "$inbox?view=notes", $auth);
check('owner page shows board notes by default', str_contains($html, 'value="note-board-01"') && !str_contains($html, 'value="note-vote-001"'));
[, , $html] = req('GET', "$inbox?view=notes&visibility=app", $auth);
check('filter "app records" shows the others', str_contains($html, 'value="note-vote-001"') && !str_contains($html, 'value="note-board-01"')
    && str_contains($html, '<option value="app" selected>app records</option>'));
[, , $csv] = req('GET', "{$inbox}export.csv?view=notes&status=all", $auth);
[, , $csvApp] = req('GET', "{$inbox}export.csv?view=notes&status=all&visibility=app", $auth);
check('CSV follows the filter', str_contains($csv, 'note-board-01') && !str_contains($csv, 'note-vote-001')
    && str_contains($csvApp, 'note-vote-001') && !str_contains($csvApp, 'note-board-01'));
[, $h] = owner_post($votes, ['view' => 'notes', 'id' => 'note-vote-001', 'status' => 'resolved', 'visibility' => 'app']);
check('a button keeps the filter', str_contains($h['location'] ?? '', 'visibility=app'), $h['location'] ?? '');
$noteCount = fn(string $name): int => preg_match('#<strong>' . $name . '</strong> <span class="meta">[^<]*· notes: (\d+)#',
    req('GET', "$inbox?view=members", $auth)[2], $m) ? (int) $m[1] : -1;
// Vera has app records only. Walt has two board notes and one app record.
check('the number of notes of a member counts board notes only', $noteCount('Vera') === 0 && $noteCount('Walt') === 2, $noteCount('Vera') . ' ' . $noteCount('Walt'));

// --- Many votes do not push a board note out ---

(new PDO('sqlite:' . $votes['db']))->exec("WITH RECURSIVE c(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM c WHERE i < 501)
    INSERT INTO notes (id, member_id, project, kind, app, visibility, created_at, updated_at, received_at)
    SELECT 'note-many-' || i, $idV, 'alpha', 'page', 'fomo.vote', 'app', 'x', 'x', '2099-01-01T00:00:00Z' FROM c");
$all = board($votes, $w);
check('501 vote records do not push a board note out', array_keys($all) === ['note-cmt-0001', 'note-board-01'], (string) count($all));
check('a query by app has a maximum of 500', count(board($votes, $w, 'project=alpha&app=fomo.vote')) === 500);

// --- Upgrade of a version 3 database (written by the 1.2.0 code) ---

$oldDb = new PDO("sqlite:$tmp/v120.sqlite");
$oldDb->exec(file_get_contents(__DIR__ . '/hub-1.2.0.sql'));
$oldDb = null;
$up3 = start_server('v120', ['family' => $family + ['keys' => $keys]]);
$oe = login($up3, 'old-editor');
$om = login($up3, 'old-token');
$before = board($up3, $om);
check('version 3 database upgrades to version 4', (int) sql($up3, 'PRAGMA user_version') === 4 && sql($up3, 'PRAGMA integrity_check') === 'ok');
check('notes, status, app and data stay; all are on the board', array_keys($before) === ['note-v3-000f', 'note-v3-000d', 'note-v3-000c', 'note-v3-000a']
    && $before['note-v3-000c']['status'] === 'accepted' && $before['note-v3-000c']['data'] === ['event_id' => 7]
    && array_unique(array_column($before, 'visibility')) === ['members'], json_encode($before));
$x = $exported($up3);
check('old rows get the current role of the member in the project', array_column($x, 'sent_role', 'id') == ['note-v3-000a' => 'editor',
    'note-v3-000c' => 'member', 'note-v3-000d' => 'editor', 'note-v3-000f' => 'member', 'note-v3-000e' => 'editor']
    && $sentRole($up3, 'note-v3-000b') === 'member', json_encode(array_column($x, 'sent_role', 'id')));
check('the upgrade does not move the export cursor', $export($up3, '&since=8')[1]['records'] === []);
check('an identical send of an old record is unchanged', send($up3, $oe, [note('note-v3-000a',
    ['title' => 'Old', 'note' => 'Old note-v3-000a', 'document_id' => '', 'version' => ''])]) === 'unchanged');

// --- Rollback: the code of 1.2.0 (tag v1.2.0) on a version 4 database ---

mkdir("$tmp/code-1.2.0");
exec('git -C ' . escapeshellarg(dirname($root)) . ' archive v1.2.0 receiver | tar -x -C ' . escapeshellarg("$tmp/code-1.2.0"), $out, $rc);
check('the code of tag v1.2.0 is available (needs git and the tag)', $rc === 0 && is_file("$tmp/code-1.2.0/receiver/router.php"));
$back = start_server('back', ['family' => $family + ['keys' => $keys], 'db_path' => $votes['db']], "$tmp/code-1.2.0/receiver");
$bw = login($back, $tokW);
$all = board($back, $bw);
check('1.2.0 code: the board shows no app record', isset($all['note-board-01']) && !isset($all['note-vote-001']) && !isset($all['note-many-1'])
    && !isset(array_values($all)[0]['visibility']), (string) count($all));
check('1.2.0 code ignores ?app= and stays on the board', array_keys(board($back, $bw, 'project=alpha&app=fomo.vote')) === array_keys($all));
check('1.2.0 code refuses a vote', send($back, $bw, [$vote('note-back-vot')]) === 'invalid');
check('1.2.0 code creates, updates and withdraws', send($back, $bw, [note('note-back-001')]) === 'created'
    && send($back, $bw, [note('note-back-001', ['note' => 'new', 'updated_at' => '2026-12-05T00:00:00Z'])]) === 'updated'
    && api($back, 'POST', '/api/notes/withdraw', $bw, ['project' => 'alpha', 'id' => 'note-back-001'])[0] === 200
    && send($back, $bw, [note('note-back-002')]) === 'created');
[$st, $d] = $export($back);
check('1.2.0 code: export, status and owner page work', $st === 200 && $d['records'] !== []
    && $setStatus($back, ['project' => 'alpha', 'id' => 'note-back-002', 'status' => 'accepted'])[1] === ['result' => 'updated']
    && req('GET', $back['origin'] . '/pinz/inbox/', $auth)[0] === 200
    && req('GET', $back['origin'] . '/pinz/inbox/?view=members', $auth)[0] === 200, (string) $st);
$last = array_column($export($votes, '&since=' . ((int) sql($votes, 'SELECT MAX(rev) FROM notes') - 1))[1]['records'], null, 'id');
check('new code again: a record of the old code is on the board, with no sent_role', board($votes, $w)['note-back-002']['visibility'] === 'members'
    && ($last['note-back-002']['sent_role'] ?? null) === '' && sql($votes, "SELECT visibility FROM notes WHERE id = 'note-vote-002'") === 'app');
