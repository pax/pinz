<?php
// Router for `php -S 127.0.0.1:8787 -t demo receiver/router.php` (run from the repository root).
// /pinz/api/submit and /pinz/inbox/* -> receiver/public; /pinz/*.js|css and /pinz/licenses/* -> dist/;
// /api/{me,notes,notes/withdraw,logout} and /k/<token> -> the members hub;
// everything else -> the document root (return false).
$path = rawurldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/');
$root = __DIR__;

if (preg_match('#^/(?:api/(?:me|notes|notes/withdraw|logout)|k/[^/]*)$#', $path)) {
    require $root . '/public/hub.php';
    return true;
}
if ($path === '/pinz/api/submit') {
    require $root . '/public/api/submit.php';
    return true;
}
if ($path === '/pinz/inbox' || $path === '/pinz/inbox/' || $path === '/pinz/inbox/export.csv') {
    require $root . '/public/inbox/index.php';
    return true;
}
if (preg_match('#^/pinz/(?:[A-Za-z0-9._-]+\.(?:js|css|map)|licenses/[A-Za-z0-9._-]+)$#', $path)) {
    $file = dirname($root) . '/dist/' . substr($path, 6);
    if (is_file($file)) {
        $ext = pathinfo($file, PATHINFO_EXTENSION);
        header('Content-Type: ' . ['js' => 'text/javascript', 'css' => 'text/css', 'map' => 'application/json'][$ext] ?? 'text/plain; charset=utf-8');
        header('Cache-Control: no-cache');
        readfile($file);
    } else {
        http_response_code(404);
        echo "Not found\n";
    }
    return true;
}
return false;
