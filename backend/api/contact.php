<?php
/**
 * POST /api/contact.php — store an inquiry / trademark search request and notify by email.
 * Body (JSON): name, email, phone?, company?, country?, service?, mark?, jurisdictions?, message, website (honeypot)
 */
require __DIR__ . '/_lib.php';
require_method('POST');

$in = input_json();

// Honeypot: bots fill hidden "website" field. Pretend success.
if (!empty($in['website'])) json_out(['ok' => true]);

$data = [
    'name' => str_field($in['name'] ?? '', 120),
    'email' => str_field($in['email'] ?? '', 160),
    'phone' => str_field($in['phone'] ?? '', 60),
    'company' => str_field($in['company'] ?? '', 160),
    'country' => str_field($in['country'] ?? '', 80),
    'service' => str_field($in['service'] ?? '', 160),
    'mark' => str_field($in['mark'] ?? '', 160),
    'jurisdictions' => str_field($in['jurisdictions'] ?? '', 300),
    'message' => str_field($in['message'] ?? '', 5000),
    // Language the visitor used, so the team knows whether to reply in English or Chinese.
    'lang' => ($in['lang'] ?? '') === 'zh' ? 'zh' : 'en',
];
$zh = $data['lang'] === 'zh';
$msg = fn(string $en, string $cn) => $zh ? $cn : $en;

$errors = [];
if (mb_strlen_safe($data['name']) < 2) $errors['name'] = $msg('Please enter your name.', '请输入您的姓名。');
if (!filter_var($data['email'], FILTER_VALIDATE_EMAIL)) $errors['email'] = $msg('Please enter a valid email address.', '请输入有效的电子邮箱地址。');
if (mb_strlen_safe($data['message']) < 5 && $data['mark'] === '') $errors['message'] = $msg('Tell us a little about what you need.', '请简要说明您的需求。');
if ($errors) json_error($msg('Please check the highlighted fields.', '请检查标红的字段。'), 422, ['fields' => $errors]);

if (!rate_limit('contact', 5, 3600)) json_error($msg('Too many messages from your network. Please try again later or call us.', '您的网络提交次数过多，请稍后再试或直接致电我们。'), 429);

$inquiry = $data + [
    'id' => bin2hex(random_bytes(6)),
    'created' => gmdate('c'),
    'ip' => client_ip(),
    'status' => 'new',
    'notes' => '',
];

update_private('inquiries', function (array $list) use ($inquiry) {
    array_unshift($list, $inquiry);
    return array_slice($list, 0, 5000);
});

// Email notification (best effort — the inquiry is already stored).
$cfg = config();
$mailStatus = 'not configured (notify_email empty)';
if (!empty($cfg['notify_email'])) {
    $subject = 'New website inquiry' . ($data['mark'] ? ' — mark "' . $data['mark'] . '"' : '') . ' from ' . $data['name'];
    $lines = [];
    foreach ($data as $k => $v) if ($v !== '') $lines[] = ucfirst($k) . ': ' . $v;
    $lines[] = '';
    $lines[] = 'Received: ' . $inquiry['created'] . ' (UTC)';
    $headers = [
        'From: ' . ($cfg['mail_from'] ?? 'no-reply@localhost'),
        'Reply-To: ' . $data['email'],
        'Content-Type: text/plain; charset=UTF-8',
    ];
    $subject = '=?UTF-8?B?' . base64_encode(str_replace(["\r", "\n"], ' ', $subject)) . '?=';
    // mail() only reports whether the server accepted the message for delivery, not final receipt.
    $mailStatus = @mail($cfg['notify_email'], $subject, implode("\n", $lines), implode("\r\n", $headers)) ? 'accepted by server mail' : 'failed: server mail() refused the message';
}
// Record the e-mail outcome on the inquiry so the admin can see whether delivery worked.
update_private('inquiries', function (array $list) use ($inquiry, $mailStatus) {
    foreach ($list as &$row) if (($row['id'] ?? '') === $inquiry['id']) $row['mail'] = $mailStatus;
    return $list;
});

json_out(['ok' => true, 'id' => $inquiry['id']]);

function mb_strlen_safe(string $s): int
{
    return function_exists('mb_strlen') ? mb_strlen($s) : strlen($s);
}
