<?php
/**
 * Shared helpers for the TMSG PHP API.
 * No framework, no database: content lives in JSON files under /data.
 * Private data (inquiries, admin credentials, rate limits) is stored in .php
 * files that start with an exit() guard, so they can never be downloaded even
 * if the web server ignores .htaccess (e.g. nginx).
 */

declare(strict_types=1);

define('APP_ROOT', dirname(__DIR__));
define('DATA_DIR', APP_ROOT . '/data');
define('UPLOAD_DIR', APP_ROOT . '/uploads');
define('PRIVATE_GUARD', "<?php exit; ?>\n");

function config(): array
{
    static $cfg = null;
    if ($cfg === null) {
        $file = is_file(APP_ROOT . '/config.php') ? APP_ROOT . '/config.php' : APP_ROOT . '/config.sample.php';
        $cfg = require $file;
    }
    return $cfg;
}

/* ---------- storage ---------- */

function atomic_write(string $path, string $contents): void
{
    $tmp = $path . '.' . bin2hex(random_bytes(4)) . '.tmp';
    if (file_put_contents($tmp, $contents, LOCK_EX) === false) {
        json_error('Could not write to the data folder. Check that /data is writable by PHP.', 500);
    }
    if (!@rename($tmp, $path)) {
        @unlink($tmp);
        json_error('Could not save data file.', 500);
    }
}

function read_json(string $name, $default = [])
{
    $path = DATA_DIR . "/$name.json";
    // Fresh install: fall back to the shipped defaults. The first admin save creates $name.json,
    // which deployments never include — so redeploying never overwrites edited content.
    if (!is_file($path)) $path = DATA_DIR . "/$name.default.json";
    if (!is_file($path)) return $default;
    $data = json_decode((string) file_get_contents($path), true);
    return is_array($data) ? $data : $default;
}

/** Site content without unpublished (draft) team profiles — what visitors may see. */
function public_content(array $c): array
{
    $c['team'] = array_values(array_filter($c['team'] ?? [], fn($p) => empty($p['draft'])));
    // Named awards stay private until "Name the awards" is ticked (public attribution cleared).
    if (empty($c['settings']['showNamedAwards']) && isset($c['pages']['about']['awards'])) {
        unset($c['pages']['about']['awards']['intro'], $c['pages']['about']['awards']['intro_zh'], $c['pages']['about']['awards']['items'], $c['pages']['about']['awards']['groups']);
    }
    return $c;
}

/** Crawlable text for structured pages (case studies, network regions, insights articles). */
function page_extras_html(array $page, string $L): string
{
    $o = '';
    foreach ($page['items'] ?? [] as $it) $o .= '<h2>' . h($it['title'] ?? '') . '</h2><p>' . h($it['text'] ?? '') . '</p>';
    if (!empty($page['regions'])) $o .= '<ul>' . implode('', array_map(fn($r) => '<li>' . h($r['label'] ?? '') . '</li>', $page['regions'])) . '</ul>';
    foreach ($page['articles'] ?? [] as $a) {
        $o .= '<h2><a href="' . $L . 'insights/' . h($a['slug'] ?? '') . '">' . h($a['title'] ?? '') . '</a></h2><p>' . h($a['text'] ?? '') . '</p>';
        if (!empty($a['service'])) $o .= '<p><a href="' . $L . 'services/' . h($a['service']) . '">' . h($a['serviceLabel'] ?? '') . '</a></p>';
    }
    if (!empty($page['note'])) $o .= '<p>' . h($page['note']) . '</p>';
    return $o;
}

function write_json(string $name, $data): void
{
    atomic_write(DATA_DIR . "/$name.json", json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
}

function read_private(string $name, $default = [])
{
    $path = DATA_DIR . "/$name.php";
    if (!is_file($path)) return $default;
    $raw = (string) file_get_contents($path);
    if (strpos($raw, PRIVATE_GUARD) === 0) $raw = substr($raw, strlen(PRIVATE_GUARD));
    $data = json_decode($raw, true);
    return is_array($data) ? $data : $default;
}

function write_private(string $name, $data): void
{
    atomic_write(DATA_DIR . "/$name.php", PRIVATE_GUARD . json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
}

/** Run $fn(current) => new value while holding an exclusive lock on the named private store. */
function update_private(string $name, callable $fn, $default = [])
{
    $lock = fopen(DATA_DIR . "/.$name.lock", 'c');
    flock($lock, LOCK_EX);
    try {
        $next = $fn(read_private($name, $default));
        write_private($name, $next);
        return $next;
    } finally {
        flock($lock, LOCK_UN);
        fclose($lock);
    }
}

/* ---------- http ---------- */

function json_out($data, int $code = 200): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function json_error(string $message, int $code = 400, array $extra = []): void
{
    json_out(['ok' => false, 'error' => $message] + $extra, $code);
}

function input_json(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === '' || $raw === false) return $_POST;
    $data = json_decode($raw, true);
    if (!is_array($data)) json_error('Invalid JSON body.');
    return $data;
}

function require_method(string ...$methods): void
{
    if (!in_array($_SERVER['REQUEST_METHOD'] ?? 'GET', $methods, true)) {
        header('Allow: ' . implode(', ', $methods));
        json_error('Method not allowed.', 405);
    }
}

function client_ip(): string
{
    return $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
}

function is_https(): bool
{
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https')
        || (($_SERVER['SERVER_PORT'] ?? '') == 443);
}

/**
 * Sliding-window limiter keyed by bucket + IP. Returns false when over the limit.
 */
function rate_limit(string $bucket, int $max, int $windowSeconds): bool
{
    $key = $bucket . ':' . hash('sha256', client_ip());
    $now = time();
    $allowed = true;
    update_private('ratelimit', function (array $all) use ($key, $now, $max, $windowSeconds, &$allowed) {
        foreach ($all as $k => $hits) { // prune
            $all[$k] = array_values(array_filter($hits, fn($t) => $t > $now - 86400));
            if (!$all[$k]) unset($all[$k]);
        }
        $hits = array_filter($all[$key] ?? [], fn($t) => $t > $now - $windowSeconds);
        if (count($hits) >= $max) {
            $allowed = false;
        } else {
            $hits[] = $now;
        }
        $all[$key] = array_values($hits);
        return $all;
    });
    return $allowed;
}

/* ---------- session / auth ---------- */

function start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) return;
    session_name('tmsg_admin');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => is_https(),
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    session_start();
}

function csrf_token(): string
{
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));
    return $_SESSION['csrf'];
}

function is_admin(): bool
{
    return !empty($_SESSION['admin']) && ($_SESSION['admin_until'] ?? 0) > time();
}

function require_admin(): void
{
    start_session();
    if (!is_admin()) json_error('Please sign in.', 401);
    $_SESSION['admin_until'] = time() + 8 * 3600; // sliding 8h session
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
        $sent = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        if (!hash_equals(csrf_token(), $sent)) json_error('Security token expired. Reload the page.', 419);
    }
}

/* ---------- misc ---------- */

function str_field($v, int $max = 500): string
{
    $v = is_scalar($v) ? trim((string) $v) : '';
    $v = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $v) ?? '';
    return function_exists('mb_substr') ? mb_substr($v, 0, $max) : substr($v, 0, $max);
}

function slugify(string $s): string
{
    $s = strtolower(trim(preg_replace('/[^A-Za-z0-9]+/', '-', $s) ?? '', '-'));
    return $s !== '' ? $s : 'item';
}
