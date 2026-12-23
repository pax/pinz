# B11 — Members hub: personal links, Send my notes, shared board

Owner decisions, 2026-12-23. Opus brief for a Sonnet build.
Design source: the hub draft in `fomo-gobbler/docs/briefs/2026-12-23-pinz-hub.md` (H1 to H9). This brief wins where they differ. It replaces B10.
Read first: `docs/spec.md`, `receiver/README.md`, `receiver/lib/*.php`, `receiver/tests/run.php`, `src/main.js`, `src/ui/feedback.js`, `src/markers.js`, `src/target.js`.

## Owner decisions

1. Sent notes are open to all members, like a bulletin board. The members are a community of reviewers who motivate each other. Keep it simple now. Roles, and notes that show only after a confirmation, can come later.
2. One hub for all `*.dordeduca.ro` sites.
3. A member is valid on all projects of the family and reads the shared notes of all of them.
4. The size budget of `pinz.js` goes from 12 kB to **14 kB gzip** (13,430 B on 2026-12-23).

## Decisions (Opus)

| # | Decision | Reason; cost |
| --- | --- | --- |
| M1 | Every sent note is visible to all members. The table has a `visibility` column with one value now: `members`. The hub refuses other values. | Owner decision 1. The column lets a later version add `owner` or `pending` without a migration of old notes. |
| M2 | Other members see the **display name** that the owner typed for the member. It can be a nickname. The hub stores no email address. This changes H5 (codes such as `pi-2`). | People motivate each other by name. Cost: names on the hub; the owner chooses them. |
| M3 | A new tab, **Shared** (ro: **Comune**), shows the board. Only members get the tab. **All notes** stays private and local. | Private and shared notes never mix in one list. Cost: one more tab. |
| M4 | The message of **Send feedback** goes to the board too, as a note of kind `page` or `site`. | One table, one API, one inbox. |
| M5 | Highlights of other members show in **Shared** with their quote. Pinz does not paint them on the page yet. The hub stores the Penciled record. | Painting needs a second Penciled layer. Element notes do get pins. |
| M6 | An author can edit (send again) and withdraw a sent note. Only the owner resolves a note, in the inbox. | Members must control what they published. |
| M7 | `receiver/` keeps the anonymous `submit` code unchanged. The hub config turns it off (`anonymous => false`). | `data-endpoint` keeps its meaning. |

## Hub contract

Config: `family` settings with `projects => ['evenimente' => ['https://evenimente.dordeduca.ro'], …]`, `cookie_domain`, `hub_origin`, and `dev => true` for local HTTP.

- `GET /k/<token>?to=<url>`: valid token → new session, two cookies, 303 to `to`. `to` must parse as a URL without credentials, and its exact origin must be in `projects`. A missing or bad `to` → a plain page that says the link works, with the list of project links. An unknown token → 403 page. Headers: `Referrer-Policy: no-referrer`, `Cache-Control: no-store`.
- Session cookie: `__Host-pinz_s`, random, `HttpOnly; Secure; SameSite=Lax; Path=/`, 180 days, no `Domain`. The hub stores only its SHA-256.
- Marker cookie: `pinz_m=1`, `Domain=<cookie_domain>`, `Secure; SameSite=Lax`, 180 days, readable by scripts. A 401 clears it.
- In `dev` mode the names have no `__Host-` prefix, no `Secure` and no `Domain`. `dev` must refuse to run on an HTTPS host.
- CORS: `Access-Control-Allow-Origin` with the exact origin, `Allow-Credentials: true`, `Vary: Origin`. `OPTIONS` answers without a session. Every API call needs the header `X-Pinz: 1` and an allowed `Origin`. The project in the request must own that origin.

| Call | Result |
| --- | --- |
| `GET /api/me?project=` | `{ name }` or 401 |
| `GET /api/notes?project=&page_key=` | Shared notes, newest first, maximum 500. `page_key` is optional. Fields: the note record, `author`, `mine`, `status`, `received_at`. Never a member id, a token or an IP value |
| `POST /api/notes` | `{ project, notes: [...] }`, maximum 50 notes and 256 KB. Answer: one result for each note: `created`, `updated`, `unchanged` or an error code. One bad note does not stop the others |
| `POST /api/notes/withdraw` | `{ project, id }`; only the author; removes the content of the row |
| `POST /api/logout` | Ends this session, clears both cookies |

Note record: `id` (client UUID), `kind` (`page`, `site`, `element`, `text`), `page_key`, `document_id`, `clean_url`, `title`, `version`, `note`, `quote`, `target` (all fields of `build()` in `src/target.js`), `highlight` (Penciled record), `created_at`, `updated_at`.
Rules: the same id from another member → `conflict`. An older `updated_at` than the stored one → `unchanged`. `clean_url` must have an origin of the project. Check the type and the length of every field; note maximum 5,000 characters, quote 2,000, each `target` string 2,000, `highlight` 16 KB. Limit: 300 notes per member per hour (config).

Owner pages (existing Basic auth and CSRF): **Members** (add, new link, revoke; the link shows once; revoke ends the sessions and keeps the notes) and the inbox over `notes`, with a project filter, status toggle, delete and CSV.

## Widget

- New attribute `data-members="https://pinz.dordeduca.ro"` (or `PinzConfig.members`). HTTPS only, except `127.0.0.1` and `localhost`. The extension ignores it.
- `pinz.js` gets only: the config key, the marker check and the import of the lazy file `pinz-members.js`. No marker → no request and no import.
- After `GET /api/me` succeeds: the **Shared** tab, "You send as {name}", a **Send my notes (n)** button (scope: this page or all pages), and pins for shared element notes. n counts the notes not sent yet, or changed after the last send.
- The text beside each send button: "All members will see this, with your name." Private notes never leave without a click.
- A note in **Shared**: author, date, page link, element or quote, text, status. All text goes in with `textContent`. Own notes have **Withdraw**.
- Channel order (D14): members hub with a valid session, `data-endpoint`, `data-gform`, email. After a failed hub send, keep the draft, show the error and offer the next channel. Never send there automatically.
- 401 → visitor mode, tab removed, draft kept. Hub not reachable → the page works as for a visitor.
- **Forget me on this device** in the tab calls logout.
- Load the board when the tab opens, on navigation and after a send. No polling.
- Strings in en and ro.

## Steps

1. **S0, host and cookie test. Waits for owner** (host name, upload). `pinz.dordeduca.ro` does not exist in DNS (checked 2026-12-23). A temporary probe reports the PHP version, `pdo_sqlite`, WAL in a private folder, `SetEnv` and the password header. Then, from an open page of `evenimente.dordeduca.ro`, a `fetch` with credentials must send the `__Host-` cookie on Chromium, WebKit and Firefox. Remove the probe after the test. If `pdo_sqlite` is missing, stop.
2. **S1, hub server, local.** Database version 2, API, `/k/`, Members page, inbox. PHP tests for each rule above, mostly the refusals: wrong origin, origin of another project, no header, revoked member, other author, bad `to`. The 38 existing checks must stay green.
3. **S2, widget.** Lazy file, tab, send, pins, texts. e2e on three browsers with the site and the hub on two ports of `127.0.0.1` (cross-origin, same site). Test that a visitor causes no request to the hub. Run the existing suites. Report the sizes.
4. **S3, docs.** Spec (new decision D15, D1 and D14 updated, budget), README (config row, privacy model), `receiver/README.md` (hub install), CHANGELOG.
5. **S4, install on one site. Waits for owner** (upload, release).

## Risks

- Any script on an allowed origin can read the board and send as the member.
- The token is in the link path, so the access log of the hub records it. Revoke and renew is the answer to a leaked link.
- A person who gets the link of another person can send with that name.
- The board shows names and texts to all members. The owner decides how long to keep them.

## Out of scope

Roles, confirmation before publishing, replies, reactions, notifications, painted highlights of others, the handoff to `fomo-auth.php`, a second hub for `gov2.ro`.

## Rules for the builder

- Work on the branch of your worktree. Small commits, only your own paths. No push, no upload, no release. Do not write `dist/`. Do not touch `site/`.
- No new dependency. Reuse the helpers in `receiver/lib/core.php`.
- Stop and ask when a step needs a change of this brief or of the spec outside S3.
- Report in `docs/reports/B11-report.md`: what works, test results, sizes, assumptions, open points.
