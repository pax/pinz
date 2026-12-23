<?php
// Signed role proof of the members hub (spec section 7a). This file has no dependency:
// a project copies it and calls pinz_proof_check() in its own PHP code. PHP 8.1+.
declare(strict_types=1);

const PINZ_PROOF_SECS = 300;
const PINZ_PROOF_PREFIX = 'pinz-proof-v1.';

// base64url(JSON) . "." . base64url(HMAC-SHA-256). $claims: id, name, role, project, exp (Unix time).
function pinz_proof_make(array $claims, string $secret): string
{
    $b64 = fn(string $s): string => rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
    $body = $b64(json_encode($claims, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));
    return $body . '.' . $b64(hash_hmac('sha256', PINZ_PROOF_PREFIX . $body, $secret, true));
}

// Returns ['id' => int, 'name' => string, 'role' => string, 'project' => string, 'exp' => int],
// or null when the proof is false, too old, or of another project.
function pinz_proof_check(string $proof, string $secret, string $project): ?array
{
    if (strlen($secret) < 32 || strlen($proof) > 4096) return null;
    if (!preg_match('/^([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]{43})$/D', $proof, $m)) return null;
    $want = rtrim(strtr(base64_encode(hash_hmac('sha256', PINZ_PROOF_PREFIX . $m[1], $secret, true)), '+/', '-_'), '=');
    if (!hash_equals($want, $m[2])) return null;
    $c = json_decode((string) base64_decode(strtr($m[1], '-_', '+/')), true);
    if (!is_array($c) || !is_int($c['id'] ?? null) || !is_string($c['name'] ?? null) || !is_string($c['role'] ?? null)
        || ($c['project'] ?? null) !== $project || !is_int($c['exp'] ?? null) || $c['exp'] <= time()) return null;
    return $c;
}
