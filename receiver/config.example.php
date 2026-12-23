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

    // Anonymous messages on /pinz/api/submit.
    'anonymous' => true,

    // Members hub (brief B11). An example of a hub config; remove the comment marks to use it.
    // 'anonymous' => false,
    // 'family' => [
    //     'projects' => [ // project name => exact origins, without a trailing slash
    //         'evenimente' => ['https://evenimente.dordeduca.ro'],
    //     ],
    //     'cookie_domain' => 'dordeduca.ro',
    //     'hub_origin' => 'https://pinz.dordeduca.ro',
    //     'dev' => false,          // true only for local HTTP; the hub refuses it on HTTPS
    //     'notes_per_hour' => 300, // new notes for each member
    //     // Optional secrets of a project, 32 characters or more: php -r 'echo bin2hex(random_bytes(32));'
    //     'keys' => [
    //         'evenimente' => [
    //             'export' => '', // header X-Pinz-Key of /api/export and /api/notes/status
    //             'proof' => '',  // signs /api/proof; the PHP code of the project checks with it
    //         ],
    //     ],
    // ],
];
