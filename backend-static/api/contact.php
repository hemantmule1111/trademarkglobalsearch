<?php
/**
 * Simple enquiry handler for static hosting with PHP: POST /api/contact.php (JSON from the website's contact form).
 * E-mails each enquiry (English or Chinese) to the addresses in $RECIPIENTS with PHP mail(), and keeps a private
 * backup copy in api/enquiries/ (files start with an exit guard, so they can never be read through the web).
 *
 * If PHP mail() fails, it answers 503 and the website sends the enquiry through Web3Forms instead.
 * If the server has no PHP at all, nginx answers 405 and the website does the same.
 */
declare(strict_types=1);

$RECIPIENTS = ['support@trademarkglobalsearch.com', 'mule.hemant@gmail.com'];
$FROM = 'TMSG Website <no-reply@trademarkglobalsearch.com>';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function out(int $code, array $data): void
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function field($v, int $max): string
{
    $v = is_scalar($v) ? trim((string) $v) : '';
    $v = (string) preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $v);
    return function_exists('mb_substr') ? mb_substr($v, 0, $max, 'UTF-8') : substr($v, 0, $max);
}
function len(string $s): int
{
    return function_exists('mb_strlen') ? mb_strlen($s, 'UTF-8') : strlen($s);
}

// Any crash (e.g. mail() disabled by the host) answers 503, so the website falls back to Web3Forms instead of failing.
set_exception_handler(function (Throwable $e) {
    error_log('TMSG contact.php: ' . $e->getMessage());
    if (!headers_sent()) { http_response_code(503); header('Content-Type: application/json; charset=utf-8'); }
    echo json_encode(['ok' => false, 'error' => 'Mail service unavailable.']);
});

// GET ?check=1: what this server allows (no e-mail is sent). Used to diagnose delivery problems.
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'GET' && isset($_GET['check'])) {
    $disabled = array_map('trim', explode(',', (string) ini_get('disable_functions')));
    out(200, [
        'php' => PHP_VERSION,
        'mail_function' => function_exists('mail') && !in_array('mail', $disabled, true),
        'sendmail_path' => (string) ini_get('sendmail_path'),
        'smtp' => (string) ini_get('SMTP'),
        'temp_writable' => is_writable(sys_get_temp_dir()),
        'api_writable' => is_writable(__DIR__),
        'open_basedir' => ini_get('open_basedir') !== '' && ini_get('open_basedir') !== false,
        'mbstring' => function_exists('mb_strlen'),
    ]);
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    header('Allow: POST');
    out(405, ['ok' => false, 'error' => 'Method not allowed.', 'php' => true]);
}

$raw = (string) file_get_contents('php://input');
$in = json_decode($raw, true);
if (!is_array($in)) $in = $_POST;
if (!empty($in['website'])) out(200, ['ok' => true]); // honeypot: bots fill the hidden field

$d = [
    'Name' => field($in['name'] ?? '', 120),
    'Email' => field($in['email'] ?? '', 160),
    'Phone' => field($in['phone'] ?? '', 60),
    'Company' => field($in['company'] ?? '', 160),
    'Country' => field($in['country'] ?? '', 80),
    'Service' => field($in['service'] ?? '', 160),
    'Mark' => field($in['mark'] ?? '', 160),
    'Jurisdictions' => field($in['jurisdictions'] ?? '', 300),
    'Message' => field($in['message'] ?? '', 5000),
];
$zh = ($in['lang'] ?? '') === 'zh';
$msg = fn(string $en, string $cn) => $zh ? $cn : $en;

$errors = [];
if (len($d['Name']) < 2) $errors['name'] = $msg('Please enter your name.', '请输入您的姓名。');
if (!filter_var($d['Email'], FILTER_VALIDATE_EMAIL)) $errors['email'] = $msg('Please enter a valid email address.', '请输入有效的电子邮箱地址。');
if (len($d['Message']) < 2 && $d['Mark'] === '') $errors['message'] = $msg('Tell us a little about what you need.', '请简要说明您的需求。');
if ($errors) out(422, ['ok' => false, 'error' => $msg('Please check the highlighted fields.', '请检查标红的字段。'), 'fields' => $errors]);

// Rate limit: 5 enquiries per hour per IP (best effort, in the system temp folder).
$ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
$rl = sys_get_temp_dir() . '/tmsg-contact-' . hash('sha256', $ip . __FILE__);
$hits = array_filter(array_map('intval', @file($rl, FILE_IGNORE_NEW_LINES) ?: []), fn($t) => $t > time() - 3600);
if (count($hits) >= 5) out(429, ['ok' => false, 'error' => $msg('Too many messages from your network. Please try again later or call us.', '您的网络提交次数过多，请稍后再试或直接致电我们。')]);
$hits[] = time();
@file_put_contents($rl, implode("\n", $hits));

$created = gmdate('Y-m-d H:i:s') . ' UTC';
$lines = [];
foreach ($d as $k => $v) if ($v !== '') $lines[] = "$k: $v";
$lines[] = 'Language: ' . ($zh ? 'Chinese (reply in Chinese) / 中文' : 'English');
$lines[] = 'Page: ' . field($_SERVER['HTTP_REFERER'] ?? '', 300);
$lines[] = "Received: $created";
$body = implode("\n", $lines);

$subject = 'New website inquiry' . ($zh ? ' (中文)' : '') . ($d['Mark'] !== '' ? ' — mark "' . $d['Mark'] . '"' : '') . ' from ' . $d['Name'];
$subject = '=?UTF-8?B?' . base64_encode(str_replace(["\r", "\n"], ' ', $subject)) . '?=';
$replyTo = str_replace(["\r", "\n"], '', $d['Email']);
$headers = implode("\r\n", [
    'From: ' . $FROM,
    'Reply-To: ' . $replyTo,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    'X-Mailer: TMSG website',
]);
$sent = false;
if (function_exists('mail')) {
    try {
        $sent = @mail(implode(', ', $RECIPIENTS), $subject, chunk_split(base64_encode($body)), $headers, '-f no-reply@trademarkglobalsearch.com');
        if (!$sent) $sent = @mail(implode(', ', $RECIPIENTS), $subject, chunk_split(base64_encode($body)), $headers); // some hosts refuse -f
    } catch (Throwable $e) {
        error_log('TMSG contact.php mail(): ' . $e->getMessage());
        $sent = false;
    }
}

// Private backup copy (readable only on the server, e.g. via File Manager). Best effort: never blocks the reply.
$dir = __DIR__ . '/enquiries';
try {
if (!is_dir($dir)) @mkdir($dir, 0750, true);
@file_put_contents($dir . '/' . gmdate('Y-m') . '.php', (is_file($dir . '/' . gmdate('Y-m') . '.php') ? '' : "<?php exit; ?>\n")
    . json_encode(['created' => $created, 'ip' => $ip, 'mail' => $sent ? 'accepted' : 'failed'] + $d, JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND | LOCK_EX);
} catch (Throwable $e) {
    error_log('TMSG contact.php backup: ' . $e->getMessage());
}

if (!$sent) out(503, ['ok' => false, 'error' => 'mail() failed']); // the website then uses its Web3Forms backup
out(200, ['ok' => true]);
