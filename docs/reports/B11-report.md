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

## S2: widget (2026-12-23)

### What works

- `data-members` (or `PinzConfig.members`): `https`, or `http` on `127.0.0.1` and `localhost`. The extension ignores it, and its package does not hold `pinz-members.js`.
- A browser with the marker cookie loads `pinz-members.js`. A visitor without the marker causes no request to the hub and no load of the file (tested).
- **Shared** tab: "You send as {name}", scope (this page or all pages), **Send my notes (n)**, board, **Withdraw**, **Forget me on this device**.
- Pins of shared element notes. The private note wins on the same element. The badge counts private notes only.
- **Feedback** of a member goes to the board. A failed send keeps the draft and shows **Send it another way**.
- Code: `src/members/index.js`, `src/members/data.js`, small hooks in `src/main.js`, `src/ui/feedback.js`, `src/config.js`.

### Sizes (`gzip -9`, bytes)

| File | Before | After |
| --- | --- | --- |
| `pinz.js` (limit 14,000) | 13,429 | 13,741 |
| `pinz-members.js` | - | 4,741 |
| `pinz-list.js`, `pinz-annotate.js`, `pinz-markers.js` | 5,141, 1,487, 917 | the same |
| chunks (`UROZG2RP`, `AECDNTKH`, `TGF3PQBN`, `YNAQHDVO`, `J3Q5BXX7`) | 16,043, 3,705, 783, 618, 180 | the same |

### Test results (macOS, PHP 8.5.12)

```
npm test                       # tests 50, pass 50, fail 0
npm run test:e2e               2 skipped, 121 passed (1.3m)
php receiver/tests/run.php     164/164 passed
npm run build:ext              no error
```

The 2 skipped tests are the extension test on WebKit and Firefox, as before.
No flaky test seen. `b11-members.spec.js` with `--repeat-each=8` on three browsers: 216 passed.

The e2e tests found one defect before the commit: a nested list in `h()` broke the email field of the Google Form channel. It is fixed.

### Choices that the brief did not fix

| Choice | Reason |
| --- | --- |
| The project name is `data-site`. | The widget has no other site key. |
| The **Shared** tab comes after **Feedback**. One scope switch sets both the board and the send. The default is **This page**. | A send never publishes more than the tab shows as its scope. |
| The withdrawn mark is `item.withdrawn` (the hub origin), not an entry in `sent`. | The "Sent {n} time(s)" line stays true. |
| A feedback send from a local note adds a `sent` entry. It has `rev` only when the hub got the note itself. | A changed message is a second note; the local note stays unsent. |
| When the form holds a local note as it is, the hub gets that note with its own id. | No second copy on the board at the next **Send my notes**. |
| For a member, **Send** on a private note selects **This page** in the form. | Without this, a page note went as general feedback, and then again with **Send my notes**. |
| **Send it another way** switches to the normal form. The visitor then clicks **Send** or **Open email**. | The form shows where the message goes before it goes there. |
| When the hub answers while the visitor types, Pinz does not draw the form again. | The channel of a form in use does not change. |
| Each hub request stops after 15 s. | A slow hub must not hold **Sending…** for a long time. |

## S3: docs (2026-12-23)

Updated: `docs/spec.md` (D1, D2, D14, new D15, new section 7a, budget 14,000 B), `README.md`, `receiver/README.md` (install, unverified on DreamHost), `CHANGELOG.md` (Unreleased).
Not updated: `docs/guide.md`, `docs/quick-guide.md`, `docs/verification.md`, `site/`.

## Open points after S2 and S3

1. S0 and S4 are not done. Cookies and CORS are tested on `127.0.0.1` only, not on HTTPS.
2. The highlight toolbar shows **Send feedback** only with `data-endpoint` or `data-email` (as before). A site with a hub only does not show it.
3. Defect from before B11: when the visitor changes the tab during a send, the **Feedback** form draws over the new tab (`src/ui/feedback.js`, `render`). The **Shared** tab does not have this defect.
4. Defect from before B11: **Send** on a private page note leaves **General feedback** selected for a visitor (`openFeedback` ignores `scope`). S2 changed this for members only.
5. `docs/quick-guide.md` does not tell members about the personal link. Add this before S4.
