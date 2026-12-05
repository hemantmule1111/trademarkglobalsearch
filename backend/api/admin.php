<?php
/**
 * Admin API — /api/admin.php?action=...
 *
 *  GET  status            -> { needsSetup, authed, user, csrf }
 *  POST setup             { password }              (only when no admin password exists yet)
 *  POST login             { username, password }
 *  POST logout
 *  POST password          { current, next }
 *  GET  inquiries
 *  POST inquiry           { id, status?, notes? }
 *  POST inquiry-delete    { id }
 *  POST save              { section, value }        section = settings|pages|services|team|categories
 *  POST upload            multipart "file"          -> { url }
 *  GET  backup            downloads content.json
 */
require __DIR__ . '/_lib.php';

$action = $_GET['action'] ?? 'status';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
start_session();

$creds = read_private('admin', null);
$needsSetup = !is_array($creds) || empty($creds['hash']);

switch ($action) {
    case 'status':
        json_out([
            'ok' => true,
            'needsSetup' => $needsSetup,
            'configMissing' => !is_file(APP_ROOT . '/config.php'),
            'configFile' => 'config.php',
            'configSample' => 'config.sample.php',
            'authed' => is_admin(),
            'user' => is_admin() ? ($creds['user'] ?? 'admin') : null,
            'csrf' => csrf_token(),
        ]);

    case 'setup':
        require_method('POST');
        if (!$needsSetup) json_error('Admin account already exists.', 403);
        // Only the server owner can create config.php, so this stops strangers claiming a fresh install.
        if (!is_file(APP_ROOT . '/config.php')) json_error('Create config.php on the server first (copy config.sample.php).', 403);
        if (!hash_equals(csrf_token(), $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '')) json_error('Security token expired. Reload the page.', 419);
        $in = input_json();
        $pw = (string) ($in['password'] ?? '');
        if (strlen($pw) < 10) json_error('Use at least 10 characters.', 422);
        $user = str_field($in['username'] ?? (config()['admin_user'] ?? 'admin'), 60) ?: 'admin';
        write_private('admin', ['user' => $user, 'hash' => password_hash($pw, PASSWORD_DEFAULT)]);
        login_session($user);

    case 'login':
        require_method('POST');
        if ($needsSetup) json_error('Create the admin password first.', 409);
        if (!hash_equals(csrf_token(), $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '')) json_error('Security token expired. Reload the page.', 419);
        if (!rate_limit('login', 8, 900)) json_error('Too many attempts. Wait 15 minutes and try again.', 429);
        $in = input_json();
        $user = (string) ($in['username'] ?? '');
        $pw = (string) ($in['password'] ?? '');
        $userOk = hash_equals((string) $creds['user'], $user);
        $passOk = password_verify($pw, (string) $creds['hash']); // always run, constant-ish timing
        if (!$userOk || !$passOk) {
            usleep(400000);
            json_error('Incorrect username or password.', 401);
        }
        if (password_needs_rehash($creds['hash'], PASSWORD_DEFAULT)) {
            write_private('admin', ['user' => $creds['user'], 'hash' => password_hash($pw, PASSWORD_DEFAULT)]);
        }
        login_session($user);

    case 'logout':
        require_method('POST');
        $_SESSION = [];
        session_destroy();
        json_out(['ok' => true]);
}

/* ----- everything below requires an authenticated admin ----- */
require_admin();

switch ($action) {
    case 'password':
        require_method('POST');
        $in = input_json();
        if (!password_verify((string) ($in['current'] ?? ''), (string) $creds['hash'])) json_error('Current password is incorrect.', 422);
        $next = (string) ($in['next'] ?? '');
        if (strlen($next) < 10) json_error('Use at least 10 characters.', 422);
        write_private('admin', ['user' => $creds['user'], 'hash' => password_hash($next, PASSWORD_DEFAULT)]);
        json_out(['ok' => true]);

    case 'content':
        require_method('GET');
        header('Cache-Control: no-store');
        json_out(['ok' => true, 'content' => read_json('content')]);

    case 'inquiries':
        require_method('GET');
        json_out(['ok' => true, 'items' => read_private('inquiries')]);

    case 'inquiry':
        require_method('POST');
        $in = input_json();
        $id = (string) ($in['id'] ?? '');
        $list = update_private('inquiries', function (array $list) use ($id, $in) {
            foreach ($list as &$q) {
                if ($q['id'] === $id) {
                    if (isset($in['status']) && in_array($in['status'], ['new', 'in-progress', 'done', 'spam'], true)) $q['status'] = $in['status'];
                    if (isset($in['notes'])) $q['notes'] = str_field($in['notes'], 5000);
                }
            }
            return $list;
        });
        json_out(['ok' => true, 'items' => $list]);

    case 'inquiry-delete':
        require_method('POST');
        $id = (string) (input_json()['id'] ?? '');
        $list = update_private('inquiries', fn(array $list) => array_values(array_filter($list, fn($q) => $q['id'] !== $id)));
        json_out(['ok' => true, 'items' => $list]);

    case 'save':
        require_method('POST');
        $in = input_json();
        $section = (string) ($in['section'] ?? '');
        $value = $in['value'] ?? null;
        if (!in_array($section, ['settings', 'pages', 'services', 'team', 'categories'], true) || !is_array($value)) {
            json_error('Unknown section.', 422);
        }
        $value = normalize_section($section, $value);
        $content = read_json('content');
        // keep one rolling backup of the previous version
        if (is_file(DATA_DIR . '/content.json')) @copy(DATA_DIR . '/content.json', DATA_DIR . '/content.backup.json');
        $content[$section] = $value;
        write_json('content', $content);
        json_out(['ok' => true, 'content' => $content]);

    case 'upload':
        require_method('POST');
        $f = $_FILES['file'] ?? null;
        if (!$f || ($f['error'] ?? 1) !== UPLOAD_ERR_OK) json_error('Upload failed.', 422);
        if ($f['size'] > (config()['max_upload'] ?? 5242880)) json_error('Image is too large.', 422);
        $info = @getimagesize($f['tmp_name']);
        $types = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_GIF => 'gif', IMAGETYPE_WEBP => 'webp'];
        if (!$info || !isset($types[$info[2]])) json_error('Only JPG, PNG, GIF or WEBP images are allowed.', 422);
        $dir = UPLOAD_DIR . '/' . date('Y');
        if (!is_dir($dir) && !mkdir($dir, 0755, true)) json_error('Cannot create uploads folder.', 500);
        $name = date('Ymd-His') . '-' . bin2hex(random_bytes(3)) . '.' . $types[$info[2]];
        if (!move_uploaded_file($f['tmp_name'], "$dir/$name")) json_error('Could not save image.', 500);
        @chmod("$dir/$name", 0644);
        json_out(['ok' => true, 'url' => 'uploads/' . date('Y') . '/' . $name]);

    case 'backup':
        require_method('GET');
        header('Content-Type: application/json');
        header('Content-Disposition: attachment; filename="tmsg-content-' . date('Y-m-d') . '.json"');
        echo json_encode(read_json('content'), JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        exit;
}

json_error('Unknown action.', 404);

/* ---------- helpers ---------- */

function login_session(string $user): void
{
    session_regenerate_id(true);
    $_SESSION['admin'] = $user;
    $_SESSION['admin_until'] = time() + 8 * 3600;
    unset($_SESSION['csrf']);
    json_out(['ok' => true, 'authed' => true, 'user' => $user, 'csrf' => csrf_token()]);
}

function normalize_section(string $section, array $value): array
{
    switch ($section) {
        case 'services':
        case 'team':
            $seenSlugs = [];
            $maxId = 0;
            foreach ($value as $row) $maxId = max($maxId, (int) ($row['id'] ?? 0));
            $out = [];
            foreach (array_values($value) as $i => $row) {
                if (!is_array($row)) continue;
                $titleKey = $section === 'services' ? 'title' : 'name';
                $row[$titleKey] = str_field($row[$titleKey] ?? '', 200);
                if ($row[$titleKey] === '') continue;
                $row['id'] = (int) ($row['id'] ?? 0) ?: ++$maxId;
                $slug = slugify((string) ($row['slug'] ?? '') ?: $row[$titleKey]);
                while (isset($seenSlugs[$slug])) $slug .= '-' . $row['id'];
                $seenSlugs[$slug] = true;
                $row['slug'] = $slug;
                $row['sort'] = $i;
                $row['featured'] = !empty($row['featured']);
                $out[] = $row;
            }
            return $out;
        case 'categories':
            return array_values(array_filter(array_map(fn($c) => [
                'key' => slugify((string) ($c['key'] ?? $c['label'] ?? '')),
                'label' => str_field($c['label'] ?? '', 80),
                'label_zh' => str_field($c['label_zh'] ?? '', 80),
            ], $value), fn($c) => $c['label'] !== ''));
        default:
            return $value;
    }
}
