<?php
/** Dynamic sitemap — served at /sitemap.xml via rewrite. */
require __DIR__ . '/api/_lib.php';
$c = read_json('content');
$base = rtrim((string) (config()['site_url'] ?? ''), '/');
if ($base === '') $base = (is_https() ? 'https' : 'http') . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost') . rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/');
$urls = ['/', '/about', '/why-choose-us', '/services', '/team', '/contact'];
foreach (['cases' => '/case-studies', 'network' => '/global-network', 'insights' => '/insights'] as $k => $u) {
    if (isset($c['pages'][$k]) && empty($c['pages'][$k]['draft'])) $urls[] = $u;
}
if (isset($c['pages']['insights']) && empty($c['pages']['insights']['draft'])) {
    foreach ($c['pages']['insights']['articles'] ?? [] as $a) $urls[] = '/insights/' . $a['slug'];
}
foreach ($c['services'] ?? [] as $s) $urls[] = '/services/' . $s['slug'];
foreach ($c['team'] ?? [] as $p) if (empty($p['draft'])) $urls[] = '/team/' . $p['slug'];
$mod = gmdate('Y-m-d', (int) (@filemtime(DATA_DIR . '/content.json') ?: @filemtime(DATA_DIR . '/content.default.json')));
header('Content-Type: application/xml; charset=utf-8');
echo '<?xml version="1.0" encoding="UTF-8"?>', "\n", '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', "\n";
// Every page exists in English (/...) and Chinese (/zh/...).
foreach ($urls as $u) {
    foreach (['', '/zh'] as $prefix) {
        $loc = $base . $prefix . ($prefix && $u === '/' ? '/' : $u);
        echo '  <url><loc>', htmlspecialchars($loc, ENT_XML1), '</loc><lastmod>', $mod, '</lastmod></url>', "\n";
    }
}
echo '</urlset>', "\n";
