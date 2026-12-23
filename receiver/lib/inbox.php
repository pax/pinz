<?php
// Owner inbox (spec section 8, D10): list, filters, status toggle, CSV export.
// With a members hub, the same URL also serves the notes and the members (owner.php).
declare(strict_types=1);
require_once __DIR__ . '/core.php';
require_once __DIR__ . '/owner.php';

// Start of an owner page, up to <body>.
function pinz_head(string $title): void
{
    header('Content-Type: text/html; charset=utf-8');
    ?><!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title><?= pinz_h($title) ?></title>
<style>
body{font:16px/1.5 system-ui,sans-serif;max-width:60rem;margin:0 auto;padding:1rem;color:#1b1b1b}
form.f{display:flex;gap:.5rem;flex-wrap:wrap;margin-bottom:1rem}
.item{border:1px solid #bbb;border-radius:6px;padding:.75rem 1rem;margin:0 0 .75rem}
.item.resolved{background:#f2f2f2}
.meta{color:#555;font-size:.875rem}
.msg{white-space:pre-wrap;margin:.5rem 0;overflow-wrap:anywhere}
blockquote{margin:.5rem 0;padding-left:.75rem;border-left:3px solid #999;white-space:pre-wrap;overflow-wrap:anywhere}
button,input,select{font:inherit;padding:.25rem .5rem}
form.b{display:inline-block;margin:0 .5rem 0 0;vertical-align:top}
code{overflow-wrap:anywhere}
</style></head><body>
<?php
}

function pinz_inbox_filters(): array
{
    $src = $_SERVER['REQUEST_METHOD'] === 'POST' ? $_POST : $_GET;
    $status = is_string($src['status_filter'] ?? $src['status'] ?? null) ? ($src['status_filter'] ?? $src['status']) : 'open';
    if (!in_array($status, ['open', 'resolved', 'all'], true)) $status = 'open';
    $q = is_string($src['q'] ?? null) ? trim($src['q']) : '';
    return ['status' => $status, 'q' => $q];
}

function pinz_inbox_query(array $f, int $limit): PDOStatement
{
    $sql = 'SELECT * FROM submissions WHERE 1=1';
    $args = [];
    if ($f['status'] !== 'all') { $sql .= ' AND status = ?'; $args[] = $f['status']; }
    if ($f['q'] !== '') {
        $like = '%' . addcslashes($f['q'], '%_\\') . '%';
        $sql .= " AND (page_url = ? OR page_url LIKE ? ESCAPE '\\' OR page_title LIKE ? ESCAPE '\\')";
        array_push($args, $f['q'], $like, $like);
    }
    $sql .= ' ORDER BY id DESC' . ($limit > 0 ? ' LIMIT ' . $limit : '');
    $st = pinz_db()->prepare($sql);
    $st->execute($args);
    return $st;
}

function pinz_handle_inbox(): never
{
    $user = pinz_require_auth();
    $cfg = pinz_config();
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');

    if ($method === 'POST') {
        $token = is_string($_POST['csrf'] ?? null) ? $_POST['csrf'] : '';
        if (!hash_equals(pinz_csrf_token($user), $token)) {
            http_response_code(403);
            exit("Invalid CSRF token.\n");
        }
    }
    $hub = pinz_family() !== null;
    $view = ($method === 'POST' ? $_POST : $_GET)['view'] ?? null;
    if ($hub && $view !== 'submissions') pinz_handle_owner($user, $view === 'members' ? 'members' : 'notes', $path);

    if ($method === 'POST') {
        $f = pinz_inbox_filters();
        $status = $_POST['status'] ?? '';
        $id = filter_var($_POST['id'] ?? '', FILTER_VALIDATE_INT);
        if (!in_array($status, ['open', 'resolved'], true) || $id === false) {
            http_response_code(400);
            exit("Bad request.\n");
        }
        pinz_db()->prepare('UPDATE submissions SET status = ? WHERE id = ?')->execute([$status, $id]);
        header('Location: ' . $cfg['inbox_url'] . '?' . http_build_query($f + ($hub ? ['view' => 'submissions'] : [])), true, 303);
        exit;
    }
    if ($method !== 'GET' && $method !== 'HEAD') {
        http_response_code(405);
        header('Allow: GET, POST');
        exit;
    }

    $f = pinz_inbox_filters();
    if (str_ends_with($path, '/export.csv')) {
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="pinz-feedback.csv"');
        $head = ['id', 'submission_id', 'received_at', 'status', 'site', 'scope', 'page_url', 'page_title',
            'version', 'message', 'quote', 'element_label', 'element_selector', 'element_tag', 'reply_email'];
        $rows = (function () use ($f, $head) {
            foreach (pinz_inbox_query($f, 0) as $r) {
                yield array_map(fn($k) => $r[$k], $head);
            }
        })();
        pinz_csv_write(fopen('php://output', 'w'), $head, $rows);
        exit;
    }

    $csrf = pinz_csrf_token($user);
    $rows = pinz_inbox_query($f, 500)->fetchAll();
    $qs = pinz_h(http_build_query($f + ($hub ? ['view' => 'submissions'] : [])));
    pinz_head('Pinz inbox');
    if ($hub) pinz_owner_nav();
    ?>
<h1>Pinz inbox</h1>
<form class="f" method="get" action="<?= pinz_h($cfg['inbox_url']) ?>">
<?php if ($hub): ?><input type="hidden" name="view" value="submissions"><?php endif ?>
<select name="status" aria-label="Status"><?php foreach (['open', 'resolved', 'all'] as $s): ?>
<option value="<?= $s ?>"<?= $f['status'] === $s ? ' selected' : '' ?>><?= $s ?></option><?php endforeach ?></select>
<input type="search" name="q" value="<?= pinz_h($f['q']) ?>" placeholder="Page URL or title">
<button>Filter</button>
<a href="<?= pinz_h($cfg['inbox_url']) ?>export.csv?<?= $qs ?>">Export CSV</a>
</form>
<p class="meta"><?= count($rows) ?> shown, newest first (maximum 500).</p>
<?php foreach ($rows as $r): ?>
<article class="item <?= pinz_h($r['status']) ?>">
<div class="meta">#<?= (int) $r['id'] ?> · <?= pinz_h($r['received_at']) ?> · <?= pinz_h($r['scope']) ?> · <?= pinz_h($r['site']) ?> · <strong><?= pinz_h($r['status']) ?></strong>
<?php if ($r['reply_email'] !== ''): ?> · reply: <?= pinz_h($r['reply_email']) ?><?php endif ?></div>
<?php if ($r['page_url'] !== ''): ?><div class="meta">Page: <a href="<?= pinz_h($r['page_url']) ?>" rel="noopener noreferrer"><?= pinz_h($r['page_title'] !== '' ? $r['page_title'] : $r['page_url']) ?></a>
<?= pinz_h($r['page_url']) ?><?= $r['version'] !== '' ? ' · version ' . pinz_h($r['version']) : '' ?></div><?php endif ?>
<div class="msg"><?= pinz_h($r['message']) ?></div>
<?php if ($r['quote'] !== ''): ?><blockquote><?= pinz_h($r['quote']) ?></blockquote><?php endif ?>
<?php if ($r['element_label'] . $r['element_selector'] . $r['element_tag'] !== ''): ?>
<div class="meta">Element: &lt;<?= pinz_h($r['element_tag']) ?>&gt; <?= pinz_h($r['element_label']) ?> · <code><?= pinz_h($r['element_selector']) ?></code></div><?php endif ?>
<form method="post" action="<?= pinz_h($cfg['inbox_url']) ?>">
<input type="hidden" name="csrf" value="<?= pinz_h($csrf) ?>">
<input type="hidden" name="id" value="<?= (int) $r['id'] ?>">
<input type="hidden" name="status" value="<?= $r['status'] === 'open' ? 'resolved' : 'open' ?>">
<input type="hidden" name="status_filter" value="<?= pinz_h($f['status']) ?>">
<input type="hidden" name="q" value="<?= pinz_h($f['q']) ?>">
<?php if ($hub): ?><input type="hidden" name="view" value="submissions"><?php endif ?>
<button><?= $r['status'] === 'open' ? 'Mark resolved' : 'Reopen' ?></button>
</form>
</article>
<?php endforeach ?>
</body></html>
<?php
    exit;
}
