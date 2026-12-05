<?php
/**
 * Front controller for the React single-page app.
 *  - 301-redirects legacy URLs (About.aspx?ClassID=4, ProDetail.aspx?ProID=129, ...) to the new routes
 *  - injects per-page <title>, description, canonical and Open Graph tags (SEO without Node/SSR)
 *  - embeds the site content as JSON so React renders instantly without an extra API call
 *  - puts crawlable text into #root (React replaces it on load)
 *  - serves the Chinese version under /zh/... (content fields ending in _zh)
 */
declare(strict_types=1);
require __DIR__ . '/api/_lib.php';

$raw = read_json('content');
// The folder the site is installed in: "" at a domain root, "/trademarkglobalsearch" in a subfolder.
define('BASE_PATH', base_path());
// IIS + URL Rewrite reports the visitor's original URL in HTTP_X_ORIGINAL_URL; Apache/nginx use REQUEST_URI.
// (Only trusted on IIS, where URL Rewrite sets it; elsewhere a client could send that header.)
$isIis = stripos($_SERVER['SERVER_SOFTWARE'] ?? '', 'IIS') !== false;
$requestUri = ($isIis && !empty($_SERVER['HTTP_X_ORIGINAL_URL'])) ? $_SERVER['HTTP_X_ORIGINAL_URL'] : ($_SERVER['REQUEST_URI'] ?? '/');
$path = rawurldecode(parse_url($requestUri, PHP_URL_PATH) ?: '/');
if (BASE_PATH !== '' && strpos($path, BASE_PATH) === 0) $path = substr($path, strlen(BASE_PATH));
$path = '/' . trim($path, '/');

/* ---------- language: /zh/... is Chinese ---------- */
$lang = 'en';
if (preg_match('#^/zh(/|$)#', $path)) {
    $lang = 'zh';
    $path = '/' . trim(substr($path, 3), '/');
}
$tr = fn(string $en, string $zh) => $lang === 'zh' ? $zh : $en;
$L = $lang === 'zh' ? 'zh/' : ''; // prefix for crawlable links (relative to <base>)
$content = $lang === 'zh' ? localize_zh($raw) : $raw;
// Draft (unapproved) profiles are never public; there is no preview bypass.
$content = public_content($content);
$settings = $content['settings'] ?? [];

/* ---------- legacy redirects ---------- */
if ($lang === 'en') legacy_redirect($path, $raw);
// 301 from a service's previous slug(s) ("oldSlugs" in content) to its current slug, in both languages.
if (strpos($path, '/services/') === 0) {
    $slug = substr($path, 10);
    foreach ($raw['services'] ?? [] as $s) {
        if (in_array($slug, $s['oldSlugs'] ?? [], true) && ($s['slug'] ?? '') !== $slug) {
            header('Location: ' . BASE_PATH . ($lang === 'zh' ? '/zh' : '') . '/services/' . $s['slug'], true, 301);
            exit;
        }
    }
}

/* ---------- route -> meta ---------- */
$site = $settings['siteName'] ?? 'Trademark Global Search, LLC';
$meta = [
    'title' => $site . ' — ' . ($settings['heroTitle'] ?? 'Global trademark services'),
    'description' => $settings['description'] ?? '',
    'image' => $settings['banners'][0] ?? '',
    'body' => '',
    'status' => 200,
    'noindex' => false,
];
$find = fn(array $list, string $slug) => current(array_filter($list, fn($x) => ($x['slug'] ?? '') === $slug)) ?: null;
$seg = explode('/', trim($path, '/'));

switch ($seg[0]) {
    case '':
        $meta['body'] = '<h1>' . h($settings['heroTitle'] ?? $site) . '</h1><p>' . h($settings['description'] ?? '') . '</p>'
            . '<ul>' . implode('', array_map(fn($s) => '<li><a href="' . $L . 'services/' . h($s['slug']) . '">' . h($s['title']) . '</a></li>', $content['services'] ?? [])) . '</ul>';
        break;
    case 'about':
    case 'why-choose-us':
    case 'contact':
    case 'case-studies':
    case 'global-network':
    case 'insights':
        $key = ['about' => 'about', 'why-choose-us' => 'why', 'contact' => 'contact', 'case-studies' => 'cases', 'global-network' => 'network', 'insights' => 'insights'][$seg[0]];
        if (!isset($content['pages'][$key])) { $meta['status'] = 404; break; }
        $page = $content['pages'][$key];
        if (!empty($page['draft'])) $meta['noindex'] = true; // staging-only until approved
        if ($seg[0] === 'insights' && !empty($seg[1])) {
            // Full article: /insights/<slug>; earlier anchor slugs redirect permanently.
            $arts = $page['articles'] ?? [];
            $art = $find($arts, $seg[1]);
            if (!$art) {
                foreach ($arts as $x) if (in_array($seg[1], $x['oldSlugs'] ?? [], true)) {
                    header('Location: ' . BASE_PATH . '/' . $L . 'insights/' . $x['slug'], true, 301);
                    exit;
                }
                $meta['status'] = 404;
                break;
            }
            $meta['title'] = $art['title'] . ' | ' . $site;
            $meta['description'] = $art['text'] ?? $meta['description'];
            $meta['body'] = '<article><h1>' . h($art['title']) . '</h1><p>' . h($art['author'] ?? '') . ' · <time datetime="' . h($art['date'] ?? '') . '">' . h($art['date'] ?? '') . '</time></p><p>' . h($art['text'] ?? '') . '</p>' . ($art['body'] ?? '')
                . '<p>' . h($art['disclaimer'] ?? '') . '</p>'
                . (!empty($art['service']) ? '<p><a href="' . $L . 'services/' . h($art['service']) . '">' . h($art['serviceLabel'] ?? '') . '</a></p>' : '')
                . '<ul>' . implode('', array_map(fn($u) => '<li><a href="' . h($u) . '" rel="noopener">' . h($u) . '</a></li>', $art['references'] ?? [])) . '</ul></article>';
            break;
        }
        $meta['title'] = $page['title'] . ' | ' . $site;
        $meta['description'] = ($page['summary'] ?? '') ?: (excerpt($page['body']) ?: $meta['description']);
        $meta['body'] = '<h1>' . h($page['title']) . '</h1>' . $page['body'] . page_extras_html($page, $L);
        break;
    case 'services':
        if (!empty($seg[1])) {
            $s = $find($content['services'] ?? [], $seg[1]);
            if (!$s) { $meta['status'] = 404; break; }
            $meta['title'] = $s['title'] . ' | ' . $site;
            $meta['description'] = $s['summary'] ?: excerpt($s['body']);
            $meta['image'] = $s['image'] ?? $meta['image'];
            $meta['body'] = '<h1>' . h($s['title']) . '</h1>' . $s['body'];
        } else {
            $n = count($content['services'] ?? []);
            $meta['title'] = $tr('Trademark Services', '商标服务') . ' | ' . $site;
            $meta['description'] = $tr("Search, registration, prosecution and enforcement of trademarks worldwide — $n specialised services.", "全球商标检索、注册、审查答辩与执法维权——{$n}项专业服务。");
            $meta['body'] = '<h1>' . $tr('Services', '服务项目') . '</h1><ul>' . implode('', array_map(fn($s) => '<li><a href="' . $L . 'services/' . h($s['slug']) . '">' . h($s['title']) . '</a> — ' . h($s['summary'] ?? '') . '</li>', $content['services'] ?? [])) . '</ul>';
        }
        break;
    case 'team':
        if (!empty($seg[1])) {
            $p = $find($content['team'] ?? [], $seg[1]);
            if (!$p) { $meta['status'] = 404; break; }
            $meta['title'] = $p['name'] . ' — ' . ($p['role'] ?? $tr('Professional', '专业人员')) . ' | ' . $site;
            $meta['description'] = excerpt($p['bio']);
            $meta['image'] = $p['image'] ?? $meta['image'];
            $meta['body'] = '<h1>' . h($p['name']) . '</h1><p>' . h(($p['role'] ?? '') . ' · ' . ($p['region'] ?? '')) . '</p>' . $p['bio'];
        } else {
            $n = count($content['team'] ?? []);
            $meta['title'] = $tr('Team', '团队') . ' | ' . $site;
            $meta['description'] = $tr("Experienced trademark practitioners across $n jurisdictions.", "覆盖{$n}个法域的资深商标从业团队。");
            $meta['body'] = '<h1>' . $tr('Team', '团队') . '</h1><ul>' . implode('', array_map(fn($p) => '<li><a href="' . $L . 'team/' . h($p['slug']) . '">' . h($p['name']) . '</a> — ' . h($p['region'] ?? '') . '</li>', $content['team'] ?? [])) . '</ul>';
        }
        break;
    case 'admin':
        $meta['title'] = $tr('Admin', '管理后台') . ' | ' . $site;
        $meta['noindex'] = true;
        break;
    default:
        $meta['status'] = 404;
}
if ($meta['status'] === 404) {
    $meta['title'] = $tr('Page not found', '页面未找到') . ' | ' . $site;
    $meta['noindex'] = true;
}
// Staging: keep the whole site out of search engines until "Allow search engines" is ticked in Admin → Site settings.
if (empty($raw['settings']['searchIndexing'])) {
    $meta['noindex'] = true;
    header('X-Robots-Tag: noindex');
}

/* ---------- render ---------- */
$tpl = @file_get_contents(__DIR__ . '/app.html');
if ($tpl === false) {
    http_response_code(500);
    exit('app.html is missing — upload the contents of the "deploy" folder.');
}

// Public URL of the site: from config.php, or detected from the request (works in any folder).
$base = rtrim((string) (config()['site_url'] ?? ''), '/');
if ($base === '') $base = (is_https() ? 'https' : 'http') . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost') . BASE_PATH;
$abs = fn(string $u) => $u === '' ? '' : (preg_match('#^https?://#', $u) ? $u : $base . '/' . ltrim($u, '/'));
// Absolute URL of the current page in a given language.
$urlIn = fn(string $l) => $base . ($l === 'zh' ? '/zh' : '') . ($path === '/' ? '/' : $path);
$head = implode("\n    ", array_filter([
    '<title>' . h($meta['title']) . '</title>',
    '<meta name="description" content="' . h($meta['description']) . '">',
    $meta['noindex'] ? '<meta name="robots" content="noindex">' : '<link rel="canonical" href="' . h($urlIn($lang)) . '">',
    $meta['noindex'] ? '' : '<link rel="alternate" hreflang="en" href="' . h($urlIn('en')) . '">',
    $meta['noindex'] ? '' : '<link rel="alternate" hreflang="zh-CN" href="' . h($urlIn('zh')) . '">',
    $meta['noindex'] ? '' : '<link rel="alternate" hreflang="x-default" href="' . h($urlIn('en')) . '">',
    '<meta property="og:locale" content="' . $tr('en_US', 'zh_CN') . '">',
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="' . h($site) . '">',
    '<meta property="og:title" content="' . h($meta['title']) . '">',
    '<meta property="og:description" content="' . h($meta['description']) . '">',
    $meta['image'] ? '<meta property="og:image" content="' . h($abs($meta['image'])) . '">' : '',
    '<meta name="twitter:card" content="summary_large_image">',
    '<script type="application/ld+json">' . json_encode([
        '@context' => 'https://schema.org',
        '@type' => 'ProfessionalService',
        'foundingDate' => '2016-03-06',
        'name' => $site,
        'url' => $base . '/',
        'telephone' => $settings['phone'] ?? '',
        'email' => $settings['email'] ?? '',
        'address' => $settings['address'] ?? '',
        'logo' => $abs($settings['logo'] ?? ''),
    ], JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) . '</script>',
    '<script>window.__TMSG__=' . json_encode(public_content($raw),JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP) . ';</script>',
]));

$html = preg_replace('#<title>.*?</title>#s', '', $tpl, 1);
$html = preg_replace('#<html lang="[^"]*"#', '<html lang="' . $tr('en', 'zh-CN') . '"', $html, 1);
// Relative URLs (assets, images, API) resolve against <base>, so the site works in any subfolder.
$baseTag = '<base href="' . h(BASE_PATH . '/') . '"><script>window.__BASE__=' . json_encode(BASE_PATH . '/', JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) . ';</script>';
$html = preg_replace('#<base href="[^"]*"\s*/?>#', $baseTag, $html, 1);
$html = str_replace('</head>', "    $head\n  </head>", $html);
$html = str_replace('<div id="root"></div>', '<div id="root"><div class="ssr">' . $meta['body'] . '</div></div>', $html);

http_response_code($meta['status']);
header('Content-Type: text/html; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('X-Frame-Options: SAMEORIGIN');
echo $html;

/* ---------- helpers ---------- */

/** URL folder of this install: "" at a domain root, "/trademarkglobalsearch" in a subfolder. */
function base_path(): string
{
    $dir = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/index.php'));
    return rtrim($dir, '/');
}

/** Copy of $v where every non-empty "x_zh" field replaces "x" (recursively). Mirrors localize() in i18n.js. */
function localize_zh($v)
{
    if (!is_array($v)) return $v;
    $out = [];
    foreach ($v as $k => $item) {
        if (is_string($k) && substr($k, -3) === '_zh') continue;
        $zh = is_string($k) ? ($v[$k . '_zh'] ?? null) : null;
        $out[$k] = (is_string($zh) && trim($zh) !== '') ? $zh : localize_zh($item);
    }
    return $out;
}

function h($s): string
{
    return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function excerpt(string $html, int $len = 160): string
{
    $t = trim(preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags($html), ENT_QUOTES, 'UTF-8')) ?? '');
    // Character-based (not byte-based) so Chinese text is never cut mid-character.
    preg_match_all('/./us', $t, $m);
    $chars = $m[0];
    if (count($chars) <= $len) return $t;
    $cut = implode('', array_slice($chars, 0, $len));
    $sp = strrpos($cut, ' ');
    // Latin text: end on a word boundary. Chinese text has no spaces: cut at the length.
    if ($sp !== false && $sp > strlen($cut) * 0.6) $cut = substr($cut, 0, $sp);
    return $cut . '…';
}

function legacy_redirect(string $path, array $content): void
{
    $to = null;
    $base = strtolower(basename($path));
    $q = array_change_key_case($_GET, CASE_LOWER);

    if ($path === '/m' || strpos($path, '/m/') === 0) {
        $to = '/';
    } elseif (preg_match('/^(about|product|prodetail|piclist|picdetail|newsdetail|default|default-2|index)[0-9a-f]{0,4}\.(aspx|html?)$/', $base, $m)) {
        switch ($m[1]) {
            case 'about':
                $to = ['4' => '/about', '13' => '/why-choose-us', '18' => '/contact'][$q['classid'] ?? ''] ?? '/about';
                break;
            case 'product':
                $to = '/services';
                break;
            case 'prodetail':
                $id = (int) ($q['proid'] ?? 0);
                $to = '/services';
                foreach ($content['services'] ?? [] as $s) if ((int) $s['id'] === $id) $to = '/services/' . $s['slug'];
                break;
            case 'piclist':
                $to = '/team';
                break;
            case 'picdetail':
            case 'newsdetail':
                $id = (int) ($q['id'] ?? 0);
                $to = '/team';
                foreach ($content['team'] ?? [] as $p) {
                    if ((int) $p['id'] === $id || in_array($id, array_map('intval', $p['legacyIds'] ?? []), true)) $to = '/team/' . $p['slug'];
                }
                break;
            default:
                $to = '/';
        }
    }
    if ($to !== null && $to !== $path) {
        header('Location: ' . BASE_PATH . $to, true, 301);
        exit;
    }
}
