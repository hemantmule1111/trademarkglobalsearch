<?php
/**
 * GET /api/award.php?f=<file> — award images from data/awards/ (that folder is never served directly).
 * Served only while "Name the awards" is ticked in Admin (public use of named awards and images cleared).
 */
require __DIR__ . '/_lib.php';
require_method('GET');

$f = (string) ($_GET['f'] ?? '');
$c = read_json('content');
$file = DATA_DIR . '/awards/' . $f;
if (empty($c['settings']['showNamedAwards']) || !preg_match('/^[a-z0-9-]+\.(jpe?g|png|webp)$/', $f) || !is_file($file)) {
    http_response_code(404);
    header('Cache-Control: no-store');
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Not found';
    exit;
}
$ext = strtolower(pathinfo($f, PATHINFO_EXTENSION));
header('Content-Type: ' . ($ext === 'png' ? 'image/png' : ($ext === 'webp' ? 'image/webp' : 'image/jpeg')));
header('Cache-Control: public, max-age=3600');
header('X-Content-Type-Options: nosniff');
header('Content-Length: ' . filesize($file));
readfile($file);
