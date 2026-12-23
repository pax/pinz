# Pinz receiver, inbox and members hub

PHP 8.1+ with PDO SQLite. No Composer. This folder has two parts:

- The receiver for anonymous messages (parked). It runs on the same origin as the site.
- The members hub (see "Members hub"). It runs on its own host name and serves several sites of one domain.

## Local start

```
cp receiver/config.example.php receiver/config.php
php scripts/make-password-hash.php 'my password'   # paste into admin_password_hash
npm start                                           # or: php -S 127.0.0.1:8787 -t demo receiver/router.php
php receiver/tests/run.php                          # tests
```

Set `site_origin` to the exact origin of the site (here `http://127.0.0.1:8787`). `PINZ_CONFIG=/path/config.php` selects another config file.

## URLs

| URL | What |
| --- | --- |
| `POST /pinz/api/submit` | Public write endpoint (spec section 7). |
| `GET /pinz/inbox/` | Owner inbox. Filters `status` (`open`, `resolved`, `all`) and `q`. HTTP Basic. |
| `GET /pinz/inbox/export.csv` | CSV with the same filters. |

The inbox answers 503 when `admin_password_hash` is empty. It never opens without a password.

## DreamHost layout (all unverified)

Everything below is **unverified** on DreamHost. Check each item on the real account.

```
~/pinz-private/            # outside the web root
  lib/                     # copy of receiver/lib
  config.php               # copy of config.example.php, edited
  data/                    # SQLite file (db_path); mode 700
~/example.org/             # web root
  pinz/
    .htaccess              # see below
    pinz.js, pinz-list.js, pinz-annotate.js, chunk-*.js, penciled.css, licenses/   # all of dist/ (one folder)
    api/submit.php         # from receiver/public/api/
    api/.htaccess
    inbox/index.php        # from receiver/public/inbox/
    inbox/.htaccess
```

`/pinz/.htaccess`, to find `lib/` and the config outside the web root:

```
SetEnv PINZ_LIB /home/USER/pinz-private/lib
SetEnv PINZ_CONFIG /home/USER/pinz-private/config.php
```

`/pinz/api/.htaccess`, so that `/pinz/api/submit` reaches the script:

```
RewriteEngine On
RewriteRule ^submit$ submit.php [L]
```

`/pinz/inbox/.htaccess`, for the export URL and for Basic auth under FastCGI:

```
RewriteEngine On
RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]
RewriteRule ^export\.csv$ index.php [L]
DirectoryIndex index.php
```

If you must keep `lib/` or `data/` under the web root, add this `.htaccess` in each:

```
Require all denied
```

Unverified points:
- `SetEnv` reaches `$_SERVER` under the DreamHost PHP handler. If not, edit the `require` path in the two `public/*.php` files.
- The `HTTP_AUTHORIZATION` rewrite rule makes Basic auth work under FastCGI.
- `pdo_sqlite` is present, and WAL mode works on the DreamHost file system. If WAL fails, set `journal_mode=DELETE` in `lib/core.php`.
- `REMOTE_ADDR` is the real client address (no proxy in front). Behind a proxy, all clients share one rate limit.
- Use HTTPS only. Basic auth sends the password in clear text on HTTP.

## Members hub

The contract is in `docs/spec.md`, section 7a.

### Local start

Make `receiver/config.php` with a hub config. Example for the demo (`npm start` serves the demo on port 8787):

```php
<?php return [
    'admin_user' => 'admin', 'admin_password_hash' => '…', // php scripts/make-password-hash.php
    'anonymous' => false,
    'family' => [
        'projects' => ['demo' => ['http://127.0.0.1:8787']],
        'hub_origin' => 'http://127.0.0.1:8788',
        'dev' => true,
    ],
];
```

```
php -S 127.0.0.1:8788 -t demo receiver/router.php   # the hub
npm start                                     # the demo site
```

Then add `data-members="http://127.0.0.1:8788"` to the script tag of a demo page. Do not commit that change.

### Owner pages

`<hub>/pinz/inbox/` with HTTP Basic:

| Page | What |
| --- | --- |
| `?view=members` | Add a member, make a new link, revoke. The page shows a link one time only. |
| `?view=notes` | All shared notes: filters for status and project, resolve, delete, CSV export. This is the default page of a hub. |
| `?view=submissions` | Anonymous messages of the receiver. |

- **New link** stops the old link and ends the sessions of the member. It also lets a revoked member in again.
- **Revoke** stops the link and ends the sessions. The notes stay on the board.
- **Delete** removes the content of a note. The note does not come back when the author sends it again.
- Send each link to one person only. A person who has the link sends with that name.

### Install on a host

Installed on DreamHost (PHP 8.4) on 2026-12-23 with this layout. Checked there: `SetEnv`, SQLite with WAL, Basic auth, the CSV export, the headers and the cookies in three browser engines.

```
~/pinz-private/              # outside the web root
  lib/                       # copy of receiver/lib
  config.php                 # hub config, see config.example.php
  data/                      # SQLite file (db_path); mode 700
~/pinz.example.org/          # web root of the hub
  .htaccess                  # see below
  hub.php                    # from receiver/public/
  pinz/inbox/index.php       # from receiver/public/inbox/
  pinz/inbox/.htaccess       # as in "DreamHost layout"
```

`.htaccess` of the hub web root:

```
SetEnv PINZ_LIB /home/USER/pinz-private/lib
SetEnv PINZ_CONFIG /home/USER/pinz-private/config.php
RewriteEngine On
RewriteRule ^(api/(me|notes|notes/withdraw|logout)|k/[^/]*)$ hub.php [L]
<IfModule mod_expires.c>
ExpiresActive Off
</IfModule>
Options -Indexes
```

DreamHost adds its own `Cache-Control: max-age` header to PHP answers. The last block stops it, so that only the `no-store` of the hub remains.

Then:

1. Set `family` in the config: each project with its exact origins, `cookie_domain` (the common domain) and `hub_origin`. Leave `dev` unset.
2. Set `db_path`, `admin_password_hash` and `anonymous => false`.
3. Serve the hub on HTTPS only. The cookies have `Secure`.
4. Open `<hub>/pinz/inbox/?view=members` and add a member.
5. On each site, set `data-members` to `hub_origin` and `data-site` to the project name.

Check on the real host:
- `SetEnv` reaches PHP, `pdo_sqlite` is present, and WAL works in the private folder.
- Basic auth works (the `HTTP_AUTHORIZATION` rule).
- From a page of a site, the browser sends the `__Host-pinz_s` cookie to the hub. Check Chrome, Safari and Firefox.
- PHP 8.1: not tested. The tests ran on PHP 8.5, the live hub runs on PHP 8.4.

Notes for the owner:
- The token is part of the link path, so the access log of the hub records it. If a link leaks, use **Revoke** and then **New link**.
- Back up the SQLite file. It holds the members, the sessions and the notes. `receiver/backup.sh` makes a daily copy and keeps 14: copy it to `~/pinz-private/` and add the cron line `17 3 * * * $HOME/pinz-private/backup.sh`.
- The hub keeps the notes until you delete them.

## Behavior notes

- The receipt always shows `"status": "open"` (the initial status), also on a retry after the owner resolved the item. This keeps the retry receipt identical.
- The rate limit counts stored submissions per salted IP hash: 10 per 10 minutes, 100 per day (config keys `rate_per_10min`, `rate_per_day`). An identical retry does not count.
- Set `ip_salt` to a long random string. Without it, the IP hash is easier to reverse.
