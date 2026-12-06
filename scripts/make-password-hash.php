<?php
// Usage: php scripts/make-password-hash.php 'my password'   (prints the value for admin_password_hash)
$pw = $argv[1] ?? '';
if ($pw === '') { fwrite(STDERR, "Usage: php scripts/make-password-hash.php 'password'\n"); exit(1); }
echo password_hash($pw, PASSWORD_DEFAULT), "\n";
