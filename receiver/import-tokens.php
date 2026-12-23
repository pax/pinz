<?php
// Imports the members of a tokens.json file into the hub. Command line only.
// Usage: php import-tokens.php FILE --project=NAME [--project=NAME ...] [--dry-run]
// FILE: {"<SHA-256 hex of the token>": {"label": "...", "role": "tester|editor"}}; a plain string value is a label.
// The hub stores the same hash, so an old token works in <hub>/k/<token>. An editor gets the role in each --project.
declare(strict_types=1);
if (PHP_SAPI !== 'cli') exit(1);
require __DIR__ . '/lib/owner.php';

function stop(string $msg): never
{
    fwrite(STDERR, $msg . "\n");
    exit(1);
}

$file = '';
$projects = [];
$dry = false;
foreach (array_slice($argv, 1) as $a) {
    if ($a === '--dry-run') $dry = true;
    elseif (str_starts_with($a, '--project=')) $projects[] = substr($a, 10);
    elseif (!str_starts_with($a, '--') && $file === '') $file = $a;
    else stop("Unknown argument: $a");
}
if ($file === '' || !$projects) stop('Usage: php import-tokens.php FILE --project=NAME [--project=NAME ...] [--dry-run]');
$family = pinz_family() ?? stop('The config has no hub (family).');
foreach ($projects as $p) if (!isset($family['projects'][$p])) stop("Unknown project: $p");
$tokens = json_decode((string) @file_get_contents($file), true);
if (!is_array($tokens)) stop('The file is not readable or is not JSON.');

$db = pinz_db();
$find = $db->prepare('SELECT token_hash FROM members WHERE token_hash = ? OR name = ?');
$count = ['imported' => 0, 'skipped' => 0];
$db->exec('BEGIN IMMEDIATE');
foreach ($tokens as $hash => $entry) {
    $hash = (string) $hash;
    $name = trim((string) (is_array($entry) ? ($entry['label'] ?? '') : $entry));
    $role = is_array($entry) && ($entry['role'] ?? '') === 'editor' ? 'editor' : 'member';
    $find->execute([$hash, $name]);
    $known = $find->fetchAll(PDO::FETCH_COLUMN);
    // A known name is skipped, so a second run cannot bring back a link that the owner replaced.
    $skip = match (true) {
        !preg_match('/^[0-9a-f]{64}$/D', $hash) || $hash === hash('sha256', '') => 'the key is not a SHA-256 of a token',
        !pinz_member_name_ok($name) => 'the name is not valid',
        in_array($hash, $known, true) => 'this link is in the hub already',
        $known !== [] => 'a member has this name already; the old link does not work, use the link of the hub',
        default => '',
    };
    if ($skip === '') {
        $db->prepare('INSERT INTO members (name, token_hash, created_at) VALUES (?,?,?)')->execute([$name, $hash, pinz_now()]);
        $id = $db->lastInsertId();
        if ($role !== 'member') {
            foreach (array_unique($projects) as $p) {
                $db->prepare('INSERT INTO roles (member_id, project, role) VALUES (?,?,?)')->execute([$id, $p, $role]);
            }
        }
    }
    $count[$skip === '' ? 'imported' : 'skipped']++;
    echo $skip === '' ? "import  $name ($role)\n" : "skip    $name: $skip\n";
}
$db->exec($dry ? 'ROLLBACK' : 'COMMIT');
echo ($dry ? 'Dry run, nothing saved. ' : '') . "Imported: {$count['imported']}. Skipped: {$count['skipped']}.\n";
