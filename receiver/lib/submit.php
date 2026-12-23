<?php
// POST /pinz/api/submit (spec section 7).
declare(strict_types=1);
require_once __DIR__ . '/core.php';

const PINZ_MAX_BODY = 16384;

function pinz_fail(int $code, string $error, string $field = ''): never
{
    pinz_json($code, ['error' => $error, 'field' => $field]);
}

// Returns a trimmed string, or '' when absent. Fails with 422 on a wrong type or length.
function pinz_str(array $in, string $key, int $max, bool $required = false): string
{
    $v = $in[$key] ?? '';
    if ($v === null) $v = '';
    if (!is_string($v)) pinz_fail(422, 'invalid_type', $key);
    $v = trim(str_replace("\r\n", "\n", $v));
    if ($required && $v === '') pinz_fail(422, 'required', $key);
    if (mb_strlen($v) > $max) pinz_fail(422, 'too_long', $key);
    return $v;
}

function pinz_handle_submit(): never
{
    $cfg = pinz_config();
    if (!$cfg['anonymous']) pinz_fail(404, 'not_found');
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        pinz_json(405, ['error' => 'method_not_allowed', 'field' => ''], ['Allow: POST']);
    }
    $siteOrigin = rtrim($cfg['site_origin'], '/');
    $origin = $_SERVER['HTTP_ORIGIN'] ?? null;
    if ($origin !== null && rtrim($origin, '/') !== $siteOrigin) pinz_fail(403, 'bad_origin');

    $ctype = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
    if ($ctype !== 'application/json') pinz_fail(415, 'unsupported_media_type');
    if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > PINZ_MAX_BODY) pinz_fail(413, 'too_large');
    $raw = (string) file_get_contents('php://input', false, null, 0, PINZ_MAX_BODY + 1);
    if (strlen($raw) > PINZ_MAX_BODY) pinz_fail(413, 'too_large');
    $in = json_decode($raw, true);
    if (!is_array($in) || array_is_list($in)) pinz_fail(400, 'invalid_json');

    if (pinz_str($in, 'website', 100) !== '') pinz_fail(422, 'honeypot', 'website');
    $sid = pinz_str($in, 'submission_id', 64, true);
    if (!preg_match('/^[A-Za-z0-9_-]{8,64}$/', $sid)) pinz_fail(422, 'invalid', 'submission_id');
    $site = pinz_str($in, 'site', 100, true);
    if (!in_array($site, $cfg['sites'], true)) pinz_fail(422, 'unknown_site', 'site');
    $scope = pinz_str($in, 'scope', 10, true);
    if (!in_array($scope, ['site', 'page'], true)) pinz_fail(422, 'invalid', 'scope');
    $message = pinz_str($in, 'message', 5000, true);
    $pageUrl = pinz_str($in, 'page_url', 2000);
    if ($pageUrl !== '') {
        $p = parse_url($pageUrl);
        $o = $p && isset($p['scheme'], $p['host'])
            ? $p['scheme'] . '://' . $p['host'] . (isset($p['port']) ? ':' . $p['port'] : '') : '';
        if (isset($p['user']) || isset($p['pass']) || strcasecmp($o, $siteOrigin) !== 0) {
            pinz_fail(422, 'invalid', 'page_url');
        }
    }
    $title = pinz_str($in, 'page_title', 300);
    $version = pinz_str($in, 'version', 100);
    $ctx = $in['context'] ?? [];
    if ($ctx === null) $ctx = [];
    if (!is_array($ctx) || ($ctx && array_is_list($ctx))) pinz_fail(422, 'invalid_type', 'context');
    $quote = pinz_str($ctx, 'quote', 2000);
    $el = $ctx['element'] ?? [];
    if ($el === null) $el = [];
    if (!is_array($el) || ($el && array_is_list($el))) pinz_fail(422, 'invalid_type', 'context.element');
    $elLabel = pinz_str($el, 'label', 200);
    $elSel = pinz_str($el, 'selector', 500);
    $elTag = pinz_str($el, 'tag', 20);
    $email = pinz_str($in, 'reply_email', 254);
    if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) pinz_fail(422, 'invalid', 'reply_email');

    $row = [$site, $scope, $message, $pageUrl, $title, $version, $quote, $elLabel, $elSel, $elTag, $email];
    $hash = hash('sha256', json_encode($row, JSON_UNESCAPED_UNICODE));

    $db = pinz_db();
    $db->exec('BEGIN IMMEDIATE');
    try {
        $q = $db->prepare('SELECT id, content_hash, received_at FROM submissions WHERE submission_id = ?');
        $q->execute([$sid]);
        $old = $q->fetch();
        if ($old) {
            $db->exec('COMMIT');
            if (!hash_equals($old['content_hash'], $hash)) pinz_fail(409, 'conflict', 'submission_id');
            pinz_json(200, pinz_receipt((int) $old['id'], $sid, $old['received_at']));
        }
        $ip = pinz_ip_hash();
        if (pinz_rate_limited($db, $ip)) {
            $db->exec('COMMIT');
            pinz_json(429, ['error' => 'rate_limited', 'field' => ''], ['Retry-After: 600']);
        }
        $now = pinz_now();
        $db->prepare('INSERT INTO submissions (submission_id, content_hash, site, scope, message, page_url,
            page_title, version, quote, element_label, element_selector, element_tag, reply_email, received_at, ip_hash)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
            ->execute([$sid, $hash, ...$row, $now, $ip]);
        $id = (int) $db->lastInsertId();
        $db->exec('COMMIT');
    } catch (Throwable $e) {
        if ($db->inTransaction()) $db->exec('ROLLBACK');
        pinz_log('submit error: ' . $e->getMessage());
        pinz_fail(500, 'server_error');
    }
    pinz_json(201, pinz_receipt($id, $sid, $now));
}

function pinz_receipt(int $id, string $sid, string $at): array
{
    return ['id' => $id, 'submission_id' => $sid, 'received_at' => $at, 'status' => 'open'];
}
