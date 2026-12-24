<?php
// Owner pages of the members hub (brief B11): shared notes and members.
// inbox.php calls pinz_handle_owner() after the Basic auth and the CSRF check.
declare(strict_types=1);
require_once __DIR__ . '/hub.php';

function pinz_owner_nav(): void
{
    $url = pinz_h(pinz_config()['inbox_url']);
    echo "<p><a href=\"{$url}?view=notes\">Notes</a> · <a href=\"{$url}?view=members\">Members</a>"
        . " · <a href=\"{$url}?view=submissions\">Anonymous messages</a></p>\n";
}

function pinz_handle_owner(string $user, string $view, string $path): never
{
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if (!in_array($method, ['GET', 'HEAD', 'POST'], true)) {
        http_response_code(405);
        header('Allow: GET, POST');
        exit;
    }
    if ($view === 'members') pinz_owner_members($user, $method);
    pinz_owner_notes($user, $method, $path);
}

function pinz_owner_bad(): never
{
    http_response_code(400);
    exit("Bad request.\n");
}

// One POST button. $fields are hidden inputs.
function pinz_owner_button(string $label, array $fields): void
{
    echo '<form class="b" method="post" action="' . pinz_h(pinz_config()['inbox_url']) . '">';
    foreach ($fields as $k => $v) echo '<input type="hidden" name="' . pinz_h($k) . '" value="' . pinz_h((string) $v) . '">';
    echo '<button>' . pinz_h($label) . '</button></form>';
}

function pinz_owner_notes(string $user, string $method, string $path): never
{
    $cfg = pinz_config();
    $projects = array_map('strval', array_keys(pinz_family()['projects']));
    $src = $method === 'POST' ? $_POST : $_GET;
    $status = $src[$method === 'POST' ? 'status_filter' : 'status'] ?? 'open';
    $statuses = ['open', 'resolved', 'accepted', 'rejected', 'all'];
    if (!in_array($status, $statuses, true)) $status = 'open';
    $project = $src['project'] ?? '';
    if (!in_array($project, $projects, true)) $project = '';
    $visibility = $src['visibility'] ?? '';
    if (!in_array($visibility, PINZ_VISIBILITY, true)) $visibility = 'members';
    $filters = ['view' => 'notes', 'status' => $status, 'project' => $project, 'visibility' => $visibility];
    $db = pinz_db();

    if ($method === 'POST') {
        $id = $_POST['id'] ?? null;
        $new = $_POST['status'] ?? null;
        if (!is_string($id)) pinz_owner_bad();
        if (($_POST['action'] ?? '') === 'delete') {
            $db->prepare(pinz_note_erase_sql() . ' AND id = ?')->execute([pinz_now(), $id]);
        } elseif (in_array($new, ['open', 'resolved'], true)) {
            $db->prepare("UPDATE notes SET status = ?, reason = '' WHERE id = ?")->execute([$new, $id]);
        } else {
            pinz_owner_bad();
        }
        header('Location: ' . $cfg['inbox_url'] . '?' . http_build_query($filters), true, 303);
        exit;
    }

    $sql = 'SELECT n.*, m.name AS author FROM notes n JOIN members m ON m.id = n.member_id WHERE n.withdrawn_at IS NULL AND n.visibility = ?';
    $args = [$visibility];
    if ($status !== 'all') { $sql .= ' AND n.status = ?'; $args[] = $status; }
    if ($project !== '') { $sql .= ' AND n.project = ?'; $args[] = $project; }
    $csv = str_ends_with($path, '/export.csv');
    $q = $db->prepare($sql . ' ORDER BY n.seq DESC' . ($csv ? '' : ' LIMIT 500'));
    $q->execute($args);

    if ($csv) {
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="pinz-notes.csv"');
        $head = ['id', 'received_at', 'created_at', 'updated_at', 'status', 'visibility', 'project', 'author', 'kind',
            'page_key', 'clean_url', 'title', 'version', 'note', 'quote', 'target', 'highlight', 'app', 'data', 'reason'];
        $rows = (function () use ($q, $head) {
            foreach ($q as $r) yield array_map(fn($k) => $r[$k], $head);
        })();
        pinz_csv_write(fopen('php://output', 'w'), $head, $rows);
        exit;
    }

    $csrf = pinz_csrf_token($user);
    $rows = $q->fetchAll();
    pinz_head('Pinz notes');
    pinz_owner_nav();
    ?>
<h1>Shared notes</h1>
<form class="f" method="get" action="<?= pinz_h($cfg['inbox_url']) ?>">
<input type="hidden" name="view" value="notes">
<select name="status" aria-label="Status"><?php foreach ($statuses as $s): ?>
<option value="<?= $s ?>"<?= $status === $s ? ' selected' : '' ?>><?= $s ?></option><?php endforeach ?></select>
<select name="project" aria-label="Project"><option value="">all projects</option><?php foreach ($projects as $p): ?>
<option value="<?= pinz_h($p) ?>"<?= $project === $p ? ' selected' : '' ?>><?= pinz_h($p) ?></option><?php endforeach ?></select>
<select name="visibility" aria-label="Records"><option value="members">board notes</option><option value="app"<?= $visibility === 'app' ? ' selected' : '' ?>>app records</option></select>
<button>Filter</button>
<a href="<?= pinz_h($cfg['inbox_url']) ?>export.csv?<?= pinz_h(http_build_query($filters)) ?>">Export CSV</a>
</form>
<p class="meta"><?= count($rows) ?> shown, newest first (maximum 500).</p>
<?php foreach ($rows as $r):
    $t = json_decode($r['target'], true);
    $post = ['csrf' => $csrf, 'view' => 'notes', 'id' => $r['id'], 'status_filter' => $status, 'project' => $project, 'visibility' => $visibility]; ?>
<article class="item <?= pinz_h($r['status']) ?>">
<div class="meta"><strong><?= pinz_h($r['author']) ?></strong> · <?= pinz_h($r['received_at']) ?> · <?= pinz_h($r['kind']) ?> · <?= pinz_h($r['project']) ?> · <strong><?= pinz_h($r['status']) ?></strong><?= $r['reason'] !== '' ? ': ' . pinz_h($r['reason']) : '' ?></div>
<div class="meta">Page: <a href="<?= pinz_h($r['clean_url']) ?>" rel="noopener noreferrer"><?= pinz_h($r['title'] !== '' ? $r['title'] : $r['clean_url']) ?></a>
<?= pinz_h($r['clean_url']) ?><?= $r['version'] !== '' ? ' · version ' . pinz_h($r['version']) : '' ?></div>
<div class="msg"><?= pinz_h($r['note']) ?></div>
<?php if ($r['quote'] !== ''): ?><blockquote><?= pinz_h($r['quote']) ?></blockquote><?php endif ?>
<?php if ($t): ?><div class="meta">Element: &lt;<?= pinz_h($t['tag'] ?? '') ?>&gt; <?= pinz_h($t['label'] ?? '') ?> · <code><?= pinz_h($t['selector'] ?? '') ?></code></div><?php endif ?>
<?php if ($r['app'] !== '' || $r['data'] !== 'null'): ?><div class="meta">Data: <?= pinz_h($r['app']) ?> <code><?= pinz_h($r['data']) ?></code></div><?php endif ?>
<?php pinz_owner_button($r['status'] === 'open' ? 'Mark resolved' : 'Reopen', $post + ['status' => $r['status'] === 'open' ? 'resolved' : 'open']) ?>
<details style="display:inline-block"><summary>Delete</summary><?php pinz_owner_button('Delete this note', $post + ['action' => 'delete']) ?></details>
</article>
<?php endforeach ?>
</body></html>
<?php
    exit;
}

function pinz_member_name_ok(string $name): bool
{
    return mb_check_encoding($name, 'UTF-8') && $name !== '' && mb_strlen($name) <= 60 && !preg_match('/[\x00-\x1f\x7f]/', $name);
}

function pinz_owner_members(string $user, string $method): never
{
    $cfg = pinz_config();
    $f = pinz_family();
    $db = pinz_db();
    $link = null; // [name, url]; the hub stores only the hash, so this response is the one place that shows it

    if ($method === 'POST') {
        $action = $_POST['action'] ?? '';
        $id = filter_var($_POST['id'] ?? '', FILTER_VALIDATE_INT);
        $token = bin2hex(random_bytes(32));
        $url = $f['hub_origin'] . '/k/' . $token;
        if ($action === 'add') {
            $name = is_string($_POST['name'] ?? null) ? trim($_POST['name']) : '';
            if (!pinz_member_name_ok($name)) pinz_owner_bad();
            $db->prepare('INSERT INTO members (name, token_hash, created_at) VALUES (?,?,?)')
                ->execute([$name, hash('sha256', $token), pinz_now()]);
            $link = [$name, $url];
        } elseif ($action === 'role' && $id !== false) {
            $project = $_POST['project'] ?? null;
            $role = $_POST['role'] ?? null;
            $q = $db->prepare('SELECT 1 FROM members WHERE id = ?');
            $q->execute([$id]);
            $known = $q->fetchColumn();
            $q->closeCursor();
            if (!$known || !is_string($project) || !isset($f['projects'][$project]) || !in_array($role, PINZ_ROLES, true)) pinz_owner_bad();
            $db->prepare('INSERT INTO roles (member_id, project, role) VALUES (?,?,?)
                ON CONFLICT (member_id, project) DO UPDATE SET role = excluded.role')->execute([$id, $project, $role]);
            header('Location: ' . $cfg['inbox_url'] . '?view=members', true, 303);
            exit;
        } elseif (($action === 'link' || $action === 'revoke') && $id !== false) {
            $q = $db->prepare('SELECT name FROM members WHERE id = ?');
            $q->execute([$id]);
            $name = $q->fetchColumn();
            $q->closeCursor();
            if ($name === false) pinz_owner_bad();
            $db->exec('BEGIN IMMEDIATE');
            if ($action === 'link') { // replaces the old link and also lets a revoked member in again
                $db->prepare('UPDATE members SET token_hash = ?, revoked_at = NULL WHERE id = ?')->execute([hash('sha256', $token), $id]);
                $link = [$name, $url];
            } else {
                $db->prepare('UPDATE members SET revoked_at = ? WHERE id = ?')->execute([pinz_now(), $id]);
            }
            $db->prepare('DELETE FROM sessions WHERE member_id = ?')->execute([$id]);
            $db->exec('COMMIT');
            if ($action === 'revoke') {
                header('Location: ' . $cfg['inbox_url'] . '?view=members', true, 303);
                exit;
            }
        } else {
            pinz_owner_bad();
        }
    }

    $csrf = pinz_csrf_token($user);
    $members = $db->query('SELECT id, name, created_at, revoked_at,
        (SELECT COUNT(*) FROM notes n WHERE n.member_id = members.id AND n.withdrawn_at IS NULL AND n.visibility = \'members\') AS notes
        FROM members ORDER BY id')->fetchAll();
    pinz_head('Pinz members');
    pinz_owner_nav();
    ?>
<h1>Members</h1>
<?php if ($link): ?>
<section class="item">
<p>Link for <strong><?= pinz_h($link[0]) ?></strong>. Copy it now. The hub does not show it again.</p>
<p><code><?= pinz_h($link[1]) ?></code></p>
<?php foreach ($f['projects'] as $p => $origins): ?>
<p class="meta">Opens <?= pinz_h((string) $p) ?>:<br><code><?= pinz_h($link[1] . '?to=' . rawurlencode($origins[0] . '/')) ?></code></p>
<?php endforeach ?>
</section>
<?php endif ?>
<form class="f" method="post" action="<?= pinz_h($cfg['inbox_url']) ?>">
<input type="hidden" name="csrf" value="<?= pinz_h($csrf) ?>">
<input type="hidden" name="view" value="members">
<input type="hidden" name="action" value="add">
<input name="name" maxlength="60" required placeholder="Display name" aria-label="Display name">
<button>Add member</button>
</form>
<p class="meta">All members see the display name. "New link" stops the old link and ends the sessions. "Revoke" also ends the sessions. Both keep the notes and the roles. An editor has more rights in the project that uses roles; Pinz itself treats all members the same.</p>
<?php foreach ($members as $m):
    $post = ['csrf' => $csrf, 'view' => 'members', 'id' => $m['id']]; ?>
<article class="item <?= $m['revoked_at'] === null ? '' : 'resolved' ?>">
<div><strong><?= pinz_h($m['name']) ?></strong> <span class="meta">· added <?= pinz_h($m['created_at']) ?> · notes: <?= (int) $m['notes'] ?><?= $m['revoked_at'] === null ? '' : ' · revoked ' . pinz_h($m['revoked_at']) ?></span></div>
<?php pinz_owner_button('New link', $post + ['action' => 'link']) ?>
<?php if ($m['revoked_at'] === null) pinz_owner_button('Revoke', $post + ['action' => 'revoke']) ?>
<?php foreach (array_map('strval', array_keys($f['projects'])) as $p):
    $role = pinz_role($db, (int) $m['id'], $p);
    $next = $role === 'editor' ? 'member' : 'editor'; ?>
<div class="meta"><?= pinz_h($p) ?>: <strong><?= pinz_h($role) ?></strong>
<?php pinz_owner_button("Make $next", $post + ['action' => 'role', 'project' => $p, 'role' => $next]) ?></div>
<?php endforeach ?>
</article>
<?php endforeach ?>
</body></html>
<?php
    exit;
}
