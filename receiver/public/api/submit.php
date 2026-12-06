<?php
require (($_SERVER['PINZ_LIB'] ?? getenv('PINZ_LIB')) ?: __DIR__ . '/../../lib') . '/submit.php';
pinz_handle_submit();
