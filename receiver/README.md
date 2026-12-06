# Pinz receiver and inbox

PHP 8.1+ with PDO SQLite. No Composer. Same origin as the site.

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

## Behavior notes

- The receipt always shows `"status": "open"` (the initial status), also on a retry after the owner resolved the item. This keeps the retry receipt identical.
- The rate limit counts stored submissions per salted IP hash: 10 per 10 minutes, 100 per day (config keys `rate_per_10min`, `rate_per_day`). An identical retry does not count.
- Set `ip_salt` to a long random string. Without it, the IP hash is easier to reverse.
