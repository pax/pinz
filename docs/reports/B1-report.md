# B1 report — PHP receiver and owner inbox

## Built
- `receiver/router.php`, `receiver/lib/{core,submit,inbox}.php`, `receiver/public/api/submit.php`, `receiver/public/inbox/index.php`, `receiver/config.example.php`, `receiver/README.md` (DreamHost notes), `receiver/tests/run.php`, `scripts/make-password-hash.php`. `.gitignore` gained `/receiver/config.php` and `/receiver/data/`.
- Submit follows spec section 7 unchanged. Inbox follows section 8 and D10 (Basic auth, fail closed with 503 when no hash).

## Router command for B2 (`scripts/start.sh`)
```
PINZ_CONFIG=receiver/config.php php -S 127.0.0.1:8787 -t demo receiver/router.php
```
Run from the repository root. `PINZ_CONFIG` is optional (default `receiver/config.php`). `receiver/config.php` must exist: copy `config.example.php`, set `site_origin` to `http://127.0.0.1:8787`, `sites` to include the demo `data-site` value, and `admin_password_hash` (`php scripts/make-password-hash.php 'pw'`). If it is missing, every submit fails with 422 (unknown site). Router serves `/pinz/*.js|css|map` and `/pinz/licenses/*` from `dist/`.

## Test output (`php receiver/tests/run.php`, PHP 8.5.x)
38/38 passed. Covered: valid submit 201, identical retry 200 with same receipt and one row, conflict 409, oversize 413, bad Origin 403, foreign and user-info `page_url` 422, honeypot 422, bad scope 422, 415, inbox 401 (none, wrong password, export), inbox 200, once-only display after retry, HTML escaping, quote and element display, status toggle 403 (no or bad CSRF), 401 (no auth), 303 (valid), filters, CSV BOM, neutralization of `=`, `+`, `@`, Unicode and multiline CSV round trip, 503 without hash, 429 on the third request with limit 2, IP stored as salted hash.

## Measured
- Manual `curl` against `php -S`: submit gave 201, identical retry gave 200 with the same receipt, inbox showed the message once; inbox without auth gave 401; static file from the document root still served.
- No performance or size measurements (none requested).

## Assumed
- Submission `submission_id` format: 8–64 chars of `[A-Za-z0-9_-]` (UUIDs fit). Not in spec; tell B2 if the client uses another format.
- `site` must be in `sites` config (422 `unknown_site`).
- Honeypot filled gives 422, not a silent 201.
- Content hash covers trimmed fields, `\r\n` normalized to `\n`. Whitespace-only differences count as identical.
- Requests carry `REMOTE_ADDR` as the client IP.
- Missing `Origin` is accepted (spec: check "when present").

## Unverified
- All DreamHost items: `pdo_sqlite`, WAL, `SetEnv` for `PINZ_LIB`/`PINZ_CONFIG`, the `HTTP_AUTHORIZATION` rewrite, `.htaccess` rewrites for `/pinz/api/submit` and `export.csv`, real client IP. Listed in `receiver/README.md`.
- PHP 8.1 compatibility: code was run only on PHP 8.5. It avoids 8.2+ features, but no 8.1 run was done. `fputcsv` is called with the explicit `escape` argument to avoid the 8.4 deprecation.
- No browser test of the inbox page layout (plain HTML, no JS).
