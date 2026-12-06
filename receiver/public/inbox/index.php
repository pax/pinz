<?php
require (($_SERVER['PINZ_LIB'] ?? getenv('PINZ_LIB')) ?: __DIR__ . '/../../lib') . '/inbox.php';
pinz_handle_inbox();
