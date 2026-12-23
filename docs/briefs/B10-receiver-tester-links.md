# B10 — Receiver with personal tester links (proposal)

Status: **replaced by `B11-members-hub.md`** (2026-12-23). Before that: captured as a suggestion for later (owner, 2026-12-22). Nothing is built. The owner uses the token system of fomo-gobbler on evenimente.dordeduca.ro and on sibling `*.dordeduca.ro` projects, not Pinz.
Source: an idea of the owner, relayed by the session `fomo-local-2212`. That session proposed the feedback back end of fomo-gobbler as the server part of Pinz.

## Recommendation

1. Do not adopt the fomo code. Pinz already has a receiver, parked in `receiver/`, and it fits the widget better.
2. Take one idea from fomo: **personal links for known testers**. The parked receiver does not have it.
3. Build it only when a pilot (civtech.gov2.ro or ins.gov2.ro) needs confirmed delivery to an inbox. Until then, email and Google Form are enough.

## Why the receiver was parked

On 2026-12-06 the owner decided that v1 is JavaScript only (`docs/spec.md` D1, `docs/briefs/B5-js-only-and-email.md`). The documents do not give a reason. Two facts from that time are relevant, but the link is an inference:
- Nobody had checked the receiver on DreamHost.
- A public endpoint accepts anonymous messages, so somebody must handle spam.

What the fomo experience changes:
- It shows that a small PHP endpoint with a private directory works on the owner's shared host. It does not prove `pdo_sqlite`, which our receiver needs. The fomo endpoint writes a text file.
- Personal links remove most of the spam problem: an unknown visitor cannot write to the endpoint.

## Comparison

| | Pinz `receiver/` (parked) | fomo-gobbler |
| --- | --- | --- |
| Data | Free message, page, quote, element | Event id and a fixed list of problem types |
| Retry after a lost answer | Same `submission_id`, one row | A second line |
| Storage | SQLite | `feedback.jsonl` with a lock |
| Spam protection | Origin check, honeypot, limit per IP address | Token |
| Known testers | **No** | Personal link, renew, revoke, count for each person |
| Owner page | Inbox: open and resolved, search, CSV | Accept or reject, specific to events |
| Tests | 38 checks (`receiver/tests/run.php`) | Not checked for this proposal |
| Live use | None | Yes, on the shared host |

## Proposed behavior

- The owner creates a link for each tester on a new page beside the inbox. The page shows the link once. The server stores only the SHA-256 of the token.
- The tester opens the link once in each browser. Pinz stores the token and removes it from the address bar.
- With a token, **Send feedback** goes to `data-endpoint`, and the inbox shows the name of the tester.
- **Send my notes**: with a token, one button in **All notes** sends the notes of the current scope and search, each with its page and element. Today a tester exports a CSV or writes an email. The button shows the number of notes first. Pinz never sends a note without this click.
- The panel shows one line with the identity, for example "You send as Ana". Visitors without a token see no change and no code field.
- Without a token, the visitor gets the Google Form or the email, as today.
- The endpoint refuses a message without a valid token. Anonymous sending to the endpoint is out of scope.
- After a revoked token, the form keeps the message, explains the problem and offers the other channel.
- The form states: "Your message goes to the site owner with your name: {name}. Your private notes stay in this browser."

## Changes

**Receiver**
- A `testers` table: name, token hash, created, revoked. A `tester_id` column on `submissions`. This needs database version 2.
- A token check in `submit.php`, from an `X-Pinz-Token` header. A `GET` check that returns the name of the tester to that tester only.
- A **Testers** page with add, renew and revoke. It uses the password and the CSRF token of the inbox.

**Widget**
- Read the token from the link. Store it as `pinz.token.{site}`.
- Use `#pinz-key=…`, not `#k=…`. A short name can collide with the routes of the host site.
- Read and remove the token before Pinz computes the page identity. Sites that set `PinzConfig.routeKey` can use the hash.
- Change the channel order. Today `data-endpoint` always wins (D14). It must win only when a token exists.
- Texts in English and Romanian.

**Open points**
- **Send my notes** needs a batch request, or one request for each note. The current limit of 10 messages in 10 minutes blocks a normal review, so testers need a higher limit.
- Sibling sites (the `*.dordeduca.ro` case): the browser stores a token for one origin. fomo gives one link for each site, with the same token. In Pinz, one receiver for several sites also needs a list of allowed origins and CORS. The first version has one site.

**Not included:** a list where testers see the messages of other testers, roles, accept or reject, structured problem types, CORS, email notifications.

## Risks

- **Token exposure.** Every script on the same origin can read `localStorage`. Analytics can record the link before Pinz removes the token. A token must therefore give only the right to send, never the right to read messages.
- **Personal data.** The server would hold names, messages and, optionally, email addresses. The owner must decide how long to keep them.
- **Size.** The last recorded size of `pinz.js` is 12,075 B gzip, and the budget is 12 kB. The token code must go in a lazy chunk, or the budget must change.
- **Same site only.** The receiver accepts one origin. The browser extension and other sites cannot use it.

## Steps, if the owner says yes

1. Check the shared host: PHP 8.1+, `pdo_sqlite`, WAL, the password header, `SetEnv` (list in `receiver/README.md`). If `pdo_sqlite` is missing, stop and choose the storage again.
2. Resume the receiver without changes: local PHP server script, parked e2e tests green.
3. Add the testers to the receiver, with tests.
4. Add the token to the widget, with e2e tests on the three browsers. Update D1 and D14 in the spec.
5. Install on one pilot. This step needs a separate yes from the owner.

## Shared code with fomo-gobbler and tabela-cfr

No shared library now. The part in common is small (create, hash, check and revoke a token), and the messages differ in each project. The projects can share the pattern. Review this when a second project wants free-text messages with a page and an element: that project can use Pinz itself.

## Options

- **A (current state, 2026-12-22):** keep it parked until a pilot needs an inbox. Then build this proposal.
- **B:** build it now, before the pilots. Cost: a server part to maintain, with no confirmed user.
- **C:** drop the receiver. Email and Google Form stay the only channels.
