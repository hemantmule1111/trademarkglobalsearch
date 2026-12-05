<?php
/*
 * TMSG server check: open /server-check.php in a browser after uploading.
 * Deliberately written in old PHP syntax so it runs even on PHP 5 and can tell you what to fix.
 * Delete this file once everything shows OK.
 */
header('Content-Type: text/html; charset=utf-8');
header('X-Robots-Tag: noindex');

function row($label, $ok, $detail, $fix) {
    echo '<tr><td>' . htmlspecialchars($label) . '</td><td class="' . ($ok ? 'ok' : 'bad') . '">' . ($ok ? 'OK' : 'FIX') . '</td><td>'
        . htmlspecialchars($detail) . ($ok ? '' : '<br><b>How to fix:</b> ' . htmlspecialchars($fix)) . '</td></tr>';
}

function can_write($dir) {
    if (!is_dir($dir)) @mkdir($dir, 0775, true);
    $f = rtrim($dir, '/\\') . DIRECTORY_SEPARATOR . '.write-test-' . mt_rand();
    $ok = @file_put_contents($f, 'x') !== false;
    if ($ok) @unlink($f);
    return $ok;
}

$root = dirname(__FILE__);
?><!doctype html>
<html><head><meta charset="utf-8"><title>Server check</title>
<style>
body{font:15px/1.5 system-ui,Segoe UI,Arial,sans-serif;max-width:900px;margin:30px auto;padding:0 16px;color:#142033}
table{border-collapse:collapse;width:100%}td{border:1px solid #ddd;padding:8px 10px;vertical-align:top}
.ok{color:#1f7a4d;font-weight:700}.bad{color:#b3261e;font-weight:700}code{background:#f3f1ec;padding:1px 5px;border-radius:4px}
</style></head><body>
<h1>Server check</h1>
<table>
<?php
row('PHP version', version_compare(PHP_VERSION, '7.4.0', '>='), 'This server runs PHP ' . PHP_VERSION . '. The site needs 7.4 or newer (8.x recommended).',
    'In your hosting control panel choose PHP 8.x for this site (on Windows/IIS hosts this is usually under "PHP Version" or "Web Server Settings").');
row('JSON extension', function_exists('json_encode'), 'Used for all content.', 'Enable the "json" PHP extension.');
row('Sessions', function_exists('session_start'), 'Used for the admin login.', 'Enable the "session" PHP extension.');
row('Image check (getimagesize)', function_exists('getimagesize'), 'Used to validate uploaded images.', 'Enable the standard PHP image functions (usually always on).');
row('mbstring (optional)', function_exists('mb_substr'), 'Better handling of Chinese text in form fields. The site still works without it.', 'Enable the "mbstring" extension if possible.');
row('Site files present', is_file($root . '/index.php') && is_file($root . '/app.html') && is_dir($root . '/assets'), 'index.php, app.html and assets/ must be in the same folder as this file.',
    'Upload the CONTENTS of the deploy folder here (not the folder itself, and extract the ZIP).');
row('data/ is writable', can_write($root . '/data'), 'PHP must be able to save content, inquiries and the admin login in data/.',
    'Give the website user write/modify permission on the data folder (Windows hosts: control panel > File Manager > Permissions, or "Write" permission for the site/app pool user).');
row('uploads/ is writable', can_write($root . '/uploads'), 'PHP must be able to save images uploaded in the admin.',
    'Give the website user write/modify permission on the uploads folder.');
row('config.php created', is_file($root . '/config.php'), 'Required before you can create the admin account.', 'Copy config.sample.php to config.php in this folder.');
$sw = isset($_SERVER['SERVER_SOFTWARE']) ? $_SERVER['SERVER_SOFTWARE'] : 'unknown';
$iis = stripos($sw, 'IIS') !== false;
row('Web server', true, $sw . ($iis ? ' (Windows IIS: web.config is used, .htaccess files are ignored)' : ' (Apache/nginx: .htaccess / nginx rules are used)'), '');
?>
</table>
<h2>Also test pretty URLs</h2>
<p>Open <a href="services">services</a> and <a href="zh/">zh/</a>. If they show the site, URL rewriting works.
If you get a 404 error page instead, the IIS <b>URL Rewrite</b> module is missing (Windows) or <code>mod_rewrite</code> is off (Apache). Ask your host to enable it.</p>
<p><b>Delete this file when everything is OK.</b></p>
</body></html>
