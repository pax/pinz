# B1 — PHP receiver and owner inbox

Read first: `docs/implementation-handoff.md` (section "Public receiver and owner inbox"), `docs/spec.md` (D1, D10, D12, sections 2, 7, 8). The spec is the contract. Work only in `receiver/`, plus your entries in `docs/backlog.md` and `docs/activity-log.md`.

## Goal
A minimal, same-origin PHP 8.1+ receiver with SQLite, and an authenticated owner inbox, that runs with `php -S` locally and on DreamHost shared hosting.

## Tasks
1. `receiver/router.php`: router for `php -S`. Serve `/pinz/api/submit`, `/pinz/inbox/…` from `receiver/public/`. Serve `/pinz/*.js|css` and `/pinz/licenses/*` from `dist/`. Serve all other paths from the document root (the demo site). B2 will start the server with `php -S 127.0.0.1:8787 -t demo receiver/router.php`.
2. `receiver/lib/`: config loading (`receiver/config.php`, gitignored; `config.example.php` committed), DB open + schema migration, validation, rate limit, CSV writer, auth.
   - Config keys: `db_path` (outside web root; default `receiver/data/pinz.sqlite`), `site_origin` (for page-link validation and the `Origin` check), `sites` (allowed site keys), `admin_user`, `admin_password_hash`, rate limits.
   - Env var `PINZ_CONFIG` can point to another config file (for tests).
3. `POST /pinz/api/submit` per spec section 7: JSON only, body max 16 KB, field limits, `scope` enum, `page_url` must be on `site_origin`, honeypot, `Origin` header must equal `site_origin` when present. Idempotent by `submission_id` (store a hash of the normalized content; identical retry → same receipt with 200; different → 409). Rate limit per client IP hash (salted SHA-256, not the raw IP): default 10 per 10 minutes and 100 per day. Store `received_at` in UTC ISO 8601.
4. Inbox per spec section 8 and D10: list newest first, filters, status toggle (CSRF token bound to the auth user), CSV export with formula neutralization and UTF-8 BOM. Plain-text rendering (`htmlspecialchars`, `white-space: pre-wrap` for multiline). Show quote and element context. Keep the page simple and readable; no JS needed.
5. DreamHost notes in `receiver/README.md`: file layout (what goes in the web root, what goes outside), `.htaccess` that denies `lib/` and `data/` if they must sit under the web root, and the `RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]` line for Basic auth under FastCGI. Mark everything that you could not verify on DreamHost as **unverified**.
6. `receiver/tests/run.php`: start-free tests that call the handlers directly or through a `php -S` child process. Cover: valid submit, identical retry (one row, same receipt), conflicting retry (409), oversize body (413), bad origin, bad `page_url`, honeypot, rate limit (429), inbox without auth (401), inbox with auth, status toggle with and without CSRF, CSV formula neutralization, Unicode and multiline round trip through CSV.
7. `scripts/make-password-hash.php` or a documented one-liner to create `admin_password_hash`.

## Constraints
- No Composer dependencies. Use PDO SQLite with prepared statements. WAL mode.
- Do not touch `src/`, `demo/`, `package.json` or `scripts/build.mjs` (another agent, B2, works there in parallel). `scripts/start.sh` belongs to B2; tell B2's owner (in your report) the exact command your router needs.
- Stop and ask (report back instead of guessing) if a step would change the submission contract in `docs/spec.md` section 7.
- No git commits.

## Done when
- `php receiver/tests/run.php` passes, and you paste its output in your report.
- A `curl` submit to a running `php -S` returns a receipt, and the inbox shows it once after a retry.
- Backlog and activity-log entries are written (rules in `~/.claude/CLAUDE.md`, "Process notes"). Write a report in `docs/reports/B1-report.md`: what you built, what you measured, what you assumed, what is unverified.
