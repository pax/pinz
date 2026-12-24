# B12 — Votes and comments of editors: hub records off the board

Owner, 2026-12-24: plan it now. Opus brief for a Sonnet build. Target release: 1.3.0.
Read first: `docs/spec.md` 7a, `receiver/lib/hub.php`, `core.php`, `owner.php`, `receiver/tests/records.php`, `src/members/index.js`, `tests/e2e/b11-members.spec.js`.
Source of the need: sections B7 and B8 of `fomo-gobbler/docs/briefs/2026-12-23-one-feedback-system.md`.

## Goal

An editor of a project votes and comments on a possible duplicate or on a suggestion that waits. All editors see the votes and the comments. The owner decides. A vote changes no data.
The hub stays general: it stores a record that a page reads by its type. It knows nothing about votes.

## Decisions (Opus)

| # | Decision | Reason; cost |
| --- | --- | --- |
| V1 | A second value of `visibility`: `app`. Such a record is not on the board. A page gets it only when it asks for its `app`. The hub filters, not the widget. | The column exists for this (B11, M1). Widgets of 1.1 and 1.2 also stay clean, because the board query already asks for `members`. A 1.2.0 hub refuses the value, so a vote cannot reach an old board. |
| V2 | "Off the board" is not "secret". Each member of the project can read these records through the API. | Owner rule: full transparency. The fomo page shows them to editors only. |
| V3 | The hub does not enforce one vote for each editor and target. The page sends a changed vote with the id of the old one. A reader counts the newest vote of each member and target. | No vote logic in the hub. Two devices at the same moment can make two records; the reader rule covers it. |
| V4 | The hub stores the role at the time of the send, in a new export field `sent_role`. `role` keeps its meaning (the role now). | A reader must know if an editor cast the vote. Votes from before this field would never have it, so it goes in now. The later role `owner` (fomo B8) needs it too. |
| V5 | No role `owner`, no automatic decision after N votes, no votes in the Pinz widget. | Nobody asked for them now. |

## Hub (database version 4)

1. `notes.sent_role TEXT NOT NULL DEFAULT ''`. The upgrade fills old rows with the current role of the member in the project (`member` without a row). An insert and an update by the author store the role of that moment. An `unchanged` send does not change it. Add an index for the query of point 3 only if `EXPLAIN QUERY PLAN` shows a need.
2. `POST /api/notes`: `visibility` is `members` (default) or `app`. `app` needs a non-empty `app` field, else `invalid`, field `visibility`. An update stores the value like the other fields.
3. `GET /api/notes?project=&app=a,b`: the records with one of these types (1 to 10 names, the pattern of the `app` field, else `422`), with both visibility values. Without `app`: only `members`, as today. `page_key` works together with it. Maximum 500, as today. The answer has the new field `visibility`.
4. `GET /api/export`: all records, as today, plus `visibility` and `sent_role`. A withdrawn record keeps both.
5. Owner page, **Shared notes**: shows `members` records by default. A filter "app records" shows the others. The CSV follows the filter. The number of notes of a member counts `members` records only.
6. A 1.2.0 hub code on a version 4 database must still work (rollback). Test it as `hub-1.1.0.sql` does for 1.1.0: a version 3 fixture, then the upgrade.

## Widget (`pinz-members.js` only; no new code in `pinz.js`)

- `member.send({ …, board: false })` sends `visibility: 'app'`. The default is `true`.
- `member.notes(pageKey?, { app }?)`: `app` is a string or an array.
- `member.withdraw(id)`: the author removes a record. It rejects with `{ code }`, as the other calls.
- The **Shared** tab and the pins do not change.

## Contract for the fomo page (built in the fomo repo, after 1.3.0 is installed)

| | Vote | Comment |
| --- | --- | --- |
| `app` | `fomo.vote` | `fomo.comment` |
| `data` | `{ target, vote }` | `{ target }` |
| `note` | readable text, for example "Vot: același eveniment" | the comment |
| `board` | `false` | `false` |

- `target`: `pair:<smaller id>-<larger id>` for a possible duplicate, `record:<hub record id>` for a suggestion.
- `vote`: `same` or `different` for a pair; `accept` or `reject` for a suggestion.
- To change a vote: send with the id of the own record (`mine`). To remove it: `withdraw(id)`; the next vote gets a new id.
- A server reader counts the newest vote of each `member_id` and `target`, only with `sent_role` = `editor`.
- `editor.php` needs a new file name for the pairs of `review.json`, for role `editor`. It must return `pairs` only: the part `feedback` holds the private labels of people.
- Send only when `Pinz.member.withdraw` exists. Pinz 1.2.0 ignores `board: false` and would put the vote on the board.
- `ingest_feedback` must skip `fomo.vote` and `fomo.comment` without a warning.
- `decizii.php` shows the count and the comments beside each item. It keeps the decision buttons.
- A suggestion from before the hub has no record id. Editors cannot vote on it.

## Limits and checks

- `pinz.js` keeps its size. `pinz-members.js` was 5,026 B gzip: report the new size.
- Tests, PHP: each rule above; an `app` record is not in the default board; 501 vote records do not push a board note out; other project and visitor get nothing; `sent_role` stays after a role change; upgrade from version 3 with data; code 1.2.0 on version 4.
- Tests, e2e: send with `board: false`, read with `{ app }`, change, withdraw; the **Shared** tab does not show the record.
- Update `docs/spec.md` 7a, `receiver/README.md`, `CHANGELOG.md` (1.3.0, unreleased), the guide where it lists `Pinz.member`, backlog and activity log.
- No push, no release, no install, no change of `dist/` for a release.

## Order

1. Pinz: this brief, review by Opus.
2. Owner's yes: release 1.3.0, backup and upgrade of the hub.
3. fomo: the page `#decizii`, `editor.php`, `ingest_feedback`, `decizii.php`; the portal loads the exact `@v1.3.0`. Owner's yes for the deploy.
4. Later, fomo B8: the owner decides on the same page.
