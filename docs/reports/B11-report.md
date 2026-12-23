# B11 report: members hub

## S1: hub server, local (2026-12-23)

### What works

- Database version 2: tables `members`, `sessions` and `notes`. A version 1 database upgrades and keeps its rows.
- `/k/<token>`, `/api/me`, `/api/notes` (GET and POST), `/api/notes/withdraw`, `/api/logout`, CORS and preflight.
- Owner pages at the inbox URL: `?view=notes` (default on a hub), `?view=members`, `?view=submissions`.
- Config: `family` turns the hub on. `anonymous` defaults to `true`, so an existing install does not change.
- Code: `receiver/lib/hub.php`, `receiver/lib/owner.php`, `receiver/public/hub.php`.

### Test results

`php receiver/tests/run.php` on PHP 8.5.12, macOS:

```
ok   parallel upserts of one note: one created, the rest unchanged (20 rounds)
ok   dev cookies: no __Host-, no Secure, no Domain
ok   dev session works
ok   dev mode refuses a forwarded HTTPS request
ok   dev mode refuses an https hub_origin

164/164 passed
```

164 checks: the 38 checks of the receiver and 126 hub checks. The builder ran the suite 15 times in a row: 15 passes.
The server logs of one run had no PHP warning, notice or fatal error.

Not tested: PHP 8.1, the DreamHost host, a real HTTPS request, and a browser (S0 and S2 do this).

### Two defects that the parallel tests found (fixed)

- An open read cursor made a parallel write fail at once with `database is locked`. The busy timeout did not apply. The hub now closes each cursor before a write.
- On a new database, parallel first requests failed on the change to WAL. `pinz_db()` now retries the change.

### Choices that the brief did not fix

| Choice | Reason |
| --- | --- |
| A withdrawn note stays withdrawn. Each later send of the same id gives `withdrawn`, also with a newer `updated_at`. | Fail closed. A client clock cannot bring a note back. |
| The owner delete removes the content and keeps the row, as withdraw does. | An old copy cannot bring a deleted note back. |
| "New link" ends the sessions of the member. It also lets a revoked member in again. | The owner uses it for a lost or leaked link. |
| `/api/logout` needs `Origin` and `X-Pinz`, but no session and no project. It clears the cookies in all cases. | "Forget me" must always work. |
| The board shows one project for each call: the project of the page. | The project in the request must own the origin. |
| The hourly limit counts new notes. Edits and repeats do not count. The result is `rate_limited`. | Edits do not add rows. |
| `clean_url` is required for each kind, also `page` and `site`. | The brief says that it must have an origin of the project. |
| `to` and `clean_url` must start with the exact configured origin. An uppercase host or `:443` fails. | No difference between URL parsers. |
| `dev` also refuses an `https` `hub_origin`, port 443 and `X-Forwarded-Proto: https`. | A proxy can hide HTTPS from PHP. |
| `updated_at` and `created_at` must be UTC (`Z`). The hub stores milliseconds. | String order is time order. |
| An edit keeps `status`, `received_at` and `created_at`. A resolved note stays resolved. | The owner resolves a note (M6). |

### For S2

- A POST answers `{"results":[{"id","result","field"?}]}`. `result` is `created`, `updated`, `unchanged`, `conflict`, `withdrawn`, `rate_limited`, `invalid`, `invalid_type`, `too_long` or `server_error`.
- A GET answers `{"notes":[...]}`.
- Request errors: `bad_origin`, `bad_header`, `wrong_project` (403), `unauthorized` (401), `too_many`, `too_large` (413).
- A request body has a limit of 256 KB. Send large sets in batches.
- The hub accepts `target` with only the keys of `build()`, and `highlight` as an object or `null`.

### For S3 and S4 (hub install, unverified on DreamHost)

The hub web root needs `hub.php` (from `receiver/public/`), the `inbox/` folder and this `.htaccess`:

```
SetEnv PINZ_LIB /home/USER/pinz-private/lib
SetEnv PINZ_CONFIG /home/USER/pinz-private/config.php
RewriteEngine On
RewriteRule ^(api/(me|notes|notes/withdraw|logout)|k/[^/]*)$ hub.php [L]
```

Set `inbox_url` to the path of the inbox on the hub.

### Open points

1. Must a newer edit bring a withdrawn note back? S1 says no. S2 must show the `withdrawn` result to the author.
2. Decision 3 says that a member "reads the shared notes of all of them". S1 reads one project for each call. A board with all projects needs a change of the brief.
3. The Send feedback tab lets a visitor remove the page URL. A hub send without `clean_url` fails. S2 must keep the URL, or the brief must change.
4. The design source `fomo-gobbler/docs/briefs/2026-12-23-pinz-hub.md` is not on this machine at that path. The builder used only B11.
