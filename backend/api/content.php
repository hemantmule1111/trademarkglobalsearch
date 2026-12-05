<?php
/** GET /api/content.php — all public site content (settings, pages, services, team). */
require __DIR__ . '/_lib.php';
require_method('GET');

// Unpublished (draft) profiles never leave the server; the admin loads the full copy via admin.php?action=content.
$content = public_content(read_json('content'));
$etag = '"' . md5(json_encode($content)) . '"';
header('ETag: ' . $etag);
if (($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag) {
    http_response_code(304);
    exit;
}
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-cache');
echo json_encode($content, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
