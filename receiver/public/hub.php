<?php
require (($_SERVER['PINZ_LIB'] ?? getenv('PINZ_LIB')) ?: __DIR__ . '/../lib') . '/hub.php';
pinz_handle_hub();
