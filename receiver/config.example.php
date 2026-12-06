<?php
// Copy to receiver/config.php (gitignored) or point PINZ_CONFIG to another file.
return [
    'db_path' => __DIR__ . '/data/pinz.sqlite', // put it outside the web root on a real host
    'site_origin' => 'http://127.0.0.1:8787',   // no trailing slash; used for the Origin check and page_url
    'sites' => ['demo'],                        // allowed values of "site"
    'admin_user' => 'admin',
    'admin_password_hash' => '',                // php scripts/make-password-hash.php
    'ip_salt' => 'change-me-long-random-string',
    'rate_per_10min' => 10,
    'rate_per_day' => 100,
    'inbox_url' => '/pinz/inbox/',
    'debug' => false,
];
